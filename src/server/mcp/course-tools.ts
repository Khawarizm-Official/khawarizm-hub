import { ToolError, checkQuota, countWrite, propose } from '@/server/ai';
import type { AiToken } from '@/server/ai';
import * as content from '@/server/content/content-service';
import { FieldError, cleanLesson, cleanSections } from '@/server/content/validate';
import type { StoredItem } from '@/server/db/types';
import { parseVideoId } from '@/server/youtube';
import { fetchOembed } from '@/server/youtube/oembed';
import { importLessons } from '@/server/youtube/playlist';
import { syncLessons } from '@/shared/lib/lessons';
import type { CourseSection, Lesson } from '@/shared/types/domain';
import { denied, type ToolContext } from './collection-tools';
import { objectSchema, type McpTool } from './protocol';

/* Course structure tools: lessons (one by one or in bulk), sections and the YouTube playlist.
   Every write goes through the same `courses.update` permission, the approval queue and the
   versioned content service, so nothing here can bypass the owner's rules.
   Lessons are identified by their YouTube `videoId`, which no tool ever changes. */

type Args = Record<string, unknown>;

const MAX_BULK = 100;
const LESSON_KEYS = ['title', 'note', 'description', 'sectionId', 'resources'] as const;

const RESOURCE_SCHEMA = {
  type: 'array',
  maxItems: 10,
  items: {
    type: 'object',
    properties: {
      title: { type: 'string', maxLength: 120 },
      url: { type: 'string', description: 'https:// link (file hosting, Drive, GitHub...)' },
      kind: { type: 'string', enum: ['link', 'pdf', 'zip', 'image', 'file', 'code'] },
    },
    required: ['title', 'url'],
    additionalProperties: false,
  },
  description: 'Attachments as links. Files are not uploaded here: host them and pass the URL.',
};

/** The lesson fields a tool may set (shared with the course schema description). */
export const LESSON_PROPERTIES = {
  title: { type: 'string', maxLength: 200 },
  note: { type: 'string', maxLength: 500, description: 'Short line shown under the video.' },
  description: {
    type: 'string',
    maxLength: 6000,
    description:
      'Long explanation in Markdown (headings, lists, tables, links, **bold**, `code`, fenced code blocks). Empty string clears it.',
  },
  sectionId: {
    type: 'string',
    description: 'Id of a course section (see list_course_sections). Empty string = no section.',
  },
  resources: RESOURCE_SCHEMA,
};

const optimistic = {
  expectedVersion: {
    type: 'integer',
    description:
      'The course version you read. The write is rejected (version_conflict) if the course changed since.',
  },
  dryRun: {
    type: 'boolean',
    description: 'Validate and show what would change without saving anything.',
  },
};

/* ---------------------------------------------------------------- tool definitions */

export function courseToolDefinitions(
  canRead: boolean,
  canUpdate: boolean,
  updateNote: string,
): McpTool[] {
  const tools: McpTool[] = [];
  if (canRead) {
    tools.push(
      {
        name: 'list_course_lessons',
        description:
          'List the lessons of a course in their stored order, with the full lesson fields (videoId, title, note, description, sectionId, resources) and the course version. Use brief=true to leave out description and resources.',
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            sectionId: { type: 'string', description: 'Only lessons of this section.' },
            q: { type: 'string', description: 'Search in title, note and description.' },
            brief: { type: 'boolean' },
          },
          ['courseId'],
        ),
      },
      {
        name: 'get_course_lesson',
        description: 'Get one lesson of a course by its YouTube videoId (all fields).',
        inputSchema: objectSchema({ courseId: { type: 'string' }, videoId: { type: 'string' } }, [
          'courseId',
          'videoId',
        ]),
      },
      {
        name: 'list_course_sections',
        description:
          'List the optional sections of a course with the number of lessons in each. A course without sections is a flat list of lessons.',
        inputSchema: objectSchema({ courseId: { type: 'string' } }, ['courseId']),
      },
      {
        name: 'get_youtube_playlist',
        description:
          'Read the videos of a public YouTube playlist (or one video link) exactly as YouTube returns them, without saving anything. Without YOUTUBE_API_KEY on the server only the newest 15 are returned (partial=true).',
        inputSchema: objectSchema(
          {
            url: { type: 'string', description: 'Playlist or video link.' },
            order: { type: 'string', enum: ['reverse', 'playlist'] },
          },
          ['url'],
        ),
      },
      {
        name: 'preview_youtube_playlist',
        description:
          'Compare the course lessons with its YouTube playlist and show what a sync would add, what is no longer in the playlist, and whether the order differs. Saves nothing.',
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            url: { type: 'string', description: 'Defaults to the course playlistUrl.' },
          },
          ['courseId'],
        ),
      },
      {
        name: 'get_youtube_video',
        description:
          'Title, channel and thumbnail of one public YouTube video, plus the courses that already use it.',
        inputSchema: objectSchema({ video: { type: 'string', description: 'Video link or id.' } }, [
          'video',
        ]),
      },
    );
  }
  if (canUpdate) {
    const note = updateNote;
    tools.push(
      {
        name: 'create_course_lesson',
        description: `Add a lesson (a YouTube video) to a course. videoId may be an id or a link. Fails if the video is already in the course.${note}`,
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            videoId: { type: 'string', description: '11-character id or a YouTube link.' },
            ...LESSON_PROPERTIES,
            position: { type: 'integer', minimum: 0, description: 'Index to insert at; default end.' },
            ...optimistic,
          },
          ['courseId', 'videoId', 'title'],
        ),
      },
      {
        name: 'update_course_lesson',
        description: `Change fields of ONE lesson, found by videoId. Send only what changes: every other lesson and every other field stay exactly as they are, and videoId is never changed.${note}`,
        inputSchema: objectSchema(
          { courseId: { type: 'string' }, videoId: { type: 'string' }, ...LESSON_PROPERTIES, ...optimistic },
          ['courseId', 'videoId'],
        ),
      },
      {
        name: 'bulk_update_lessons',
        description: `Update many lessons of one course in a single save (up to ${MAX_BULK}). Each update is {videoId, ...fields to change}. Untouched lessons/fields are preserved. Returns a result per item. atomic=true applies nothing if any item fails.${note}`,
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            updates: {
              type: 'array',
              maxItems: MAX_BULK,
              items: {
                type: 'object',
                properties: { videoId: { type: 'string' }, ...LESSON_PROPERTIES },
                required: ['videoId'],
                additionalProperties: false,
              },
            },
            atomic: { type: 'boolean', description: 'All or nothing (default false).' },
            ...optimistic,
          },
          ['courseId', 'updates'],
        ),
      },
      {
        name: 'delete_course_lesson',
        description: `Remove a lesson from a course by videoId.${note}`,
        inputSchema: objectSchema(
          { courseId: { type: 'string' }, videoId: { type: 'string' }, ...optimistic },
          ['courseId', 'videoId'],
        ),
      },
      {
        name: 'reorder_course_lessons',
        description: `Set the lesson order. videoIds lists lessons in the new order; lessons you leave out keep their relative order after the listed ones.${note}`,
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            videoIds: { type: 'array', items: { type: 'string' } },
            ...optimistic,
          },
          ['courseId', 'videoIds'],
        ),
      },
      {
        name: 'create_course_section',
        description: `Add a section to a course (sections are optional groups of lessons). Returns the section id to use in lesson sectionId.${note}`,
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            title: { type: 'string', maxLength: 120 },
            note: { type: 'string', maxLength: 300 },
            id: { type: 'string', description: 'Optional stable id (letters, digits, - and _).' },
            position: { type: 'integer', minimum: 0 },
            ...optimistic,
          },
          ['courseId', 'title'],
        ),
      },
      {
        name: 'update_course_section',
        description: `Rename a section or change its note.${note}`,
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            sectionId: { type: 'string' },
            title: { type: 'string', maxLength: 120 },
            note: { type: 'string', maxLength: 300 },
            ...optimistic,
          },
          ['courseId', 'sectionId'],
        ),
      },
      {
        name: 'delete_course_section',
        description: `Delete a section. Its lessons are kept and become unsectioned.${note}`,
        inputSchema: objectSchema(
          { courseId: { type: 'string' }, sectionId: { type: 'string' }, ...optimistic },
          ['courseId', 'sectionId'],
        ),
      },
      {
        name: 'reorder_course_sections',
        description: `Set the section order (sectionIds in the new order; omitted ones follow).${note}`,
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            sectionIds: { type: 'array', items: { type: 'string' } },
            ...optimistic,
          },
          ['courseId', 'sectionIds'],
        ),
      },
      {
        name: 'sync_youtube_playlist',
        description: `Add the playlist videos that are not in the course yet. Existing lessons keep ALL their text (title, note, description, section, resources) and their position; new videos are appended. reorder="follow_playlist" also takes the playlist order (only when the whole playlist was read).${note}`,
        inputSchema: objectSchema(
          {
            courseId: { type: 'string' },
            url: { type: 'string', description: 'Defaults to the course playlistUrl.' },
            reorder: { type: 'string', enum: ['keep', 'follow_playlist'] },
            ...optimistic,
          },
          ['courseId'],
        ),
      },
    );
  }
  return tools;
}

export const COURSE_TOOL_NAMES = new Set([
  'list_course_lessons',
  'get_course_lesson',
  'list_course_sections',
  'get_youtube_playlist',
  'preview_youtube_playlist',
  'get_youtube_video',
  'create_course_lesson',
  'update_course_lesson',
  'bulk_update_lessons',
  'delete_course_lesson',
  'reorder_course_lessons',
  'create_course_section',
  'update_course_section',
  'delete_course_section',
  'reorder_course_sections',
  'sync_youtube_playlist',
]);

/* ---------------------------------------------------------------- helpers */

const text = (value: unknown) => String(value ?? '').trim();
const lessonsOf = (course: StoredItem): Lesson[] =>
  Array.isArray(course.lessons) ? (course.lessons as Lesson[]) : [];
const sectionsOf = (course: StoredItem): CourseSection[] =>
  Array.isArray(course.sections) ? (course.sections as CourseSection[]) : [];

/** A stored lesson as the AI sees it: optional fields are always present. */
const present = (lesson: Lesson): Required<Lesson> => ({
  videoId: lesson.videoId,
  title: lesson.title,
  note: lesson.note || '',
  description: lesson.description || '',
  sectionId: lesson.sectionId || '',
  resources: lesson.resources || [],
});

/** Raised for a bad argument; shown to the AI as a validation message. */
const bad = (message: string) => new ToolError(message);

async function loadCourse(token: AiToken, courseId: unknown): Promise<StoredItem> {
  const access = token.permissions.collections.courses;
  if (access.read === 'none') throw denied('read', 'courses');
  const course = await content.get('courses', text(courseId));
  if (access.read === 'published' && !course.published) throw new ToolError('Not found');
  return course;
}

function findLesson(course: StoredItem, videoId: unknown): { lesson: Lesson; index: number } {
  const wanted = text(videoId);
  const index = lessonsOf(course).findIndex((lesson) => lesson.videoId === wanted);
  if (index < 0) {
    throw bad(`No lesson with videoId "${wanted}" in this course. Use list_course_lessons.`);
  }
  return { lesson: lessonsOf(course)[index], index };
}

function checkSection(course: StoredItem, sectionId: unknown, extra: CourseSection[] = []) {
  const id = text(sectionId);
  if (id && ![...sectionsOf(course), ...extra].some((section) => section.id === id)) {
    throw bad(`Unknown sectionId "${id}". Use list_course_sections or create_course_section.`);
  }
}

/** Validates the lesson fields of a patch; returns only the keys that were sent. */
function lessonPatch(args: Args): Partial<Lesson> {
  const given: Args = {};
  for (const key of LESSON_KEYS) if (args[key] !== undefined) given[key] = args[key];
  try {
    return cleanLesson(given, { partial: true }) as Partial<Lesson>;
  } catch (error) {
    if (error instanceof FieldError) throw bad(error.message);
    throw error;
  }
}

/** Playlist-driven order wins on the live site, so say so when it would hide a manual order. */
function orderNote(course: StoredItem): string[] {
  return course.playlistUrl && course.autoSync !== 'manual'
    ? [
        'This course follows its YouTube playlist (autoSync is on), so the public timeline may still use the playlist order. Set autoSync to "manual" to keep a hand-made order.',
      ]
    : [];
}

interface Edit {
  lessons?: Lesson[];
  sections?: CourseSection[];
  playlistUrl?: string;
}

/** Applies a validated edit to a course honoring dryRun, versions and the approval queue. */
async function saveEdit(
  token: AiToken,
  ctx: ToolContext,
  course: StoredItem,
  edit: Edit,
  args: Args,
  summary: string,
  result: Record<string, unknown>,
  notes: string[] = [],
) {
  const access = token.permissions.collections.courses;
  if (access.update === 'deny') throw denied('update', 'courses');
  for (const key of Object.keys(edit)) {
    if (access.denyFields.includes(key)) throw denied('set ' + key, 'courses');
  }
  const version = content.versionOf(course);
  const expectedVersion = args.expectedVersion === undefined ? undefined : Number(args.expectedVersion);
  ctx.collection = 'courses';
  ctx.id = course.id;
  if (args.dryRun === true) {
    return { status: 'dry_run', courseId: course.id, version, ...result, notes };
  }
  checkQuota(token);
  ctx.write = true;
  if (access.update === 'approval') {
    const proposal = await propose(token, {
      kind: 'update',
      collection: 'courses',
      targetId: course.id,
      payload: edit as Record<string, unknown>,
      baseVersion: expectedVersion ?? version,
      summary: summary + ': ' + String(course.title || '').slice(0, 60),
    });
    await countWrite(token);
    ctx.status = 'pending';
    return { status: 'pending_approval', proposalId: proposal.id, courseId: course.id, notes };
  }
  const saved = await content.update('courses', course.id, edit, {
    by: token.name,
    expectedVersion,
  });
  await countWrite(token);
  return { status: 'updated', courseId: course.id, version: content.versionOf(saved), ...result, notes };
}

/* ---------------------------------------------------------------- reads */

function listLessons(course: StoredItem, args: Args) {
  const sectionId = text(args.sectionId);
  const query = text(args.q).toLowerCase();
  let lessons = lessonsOf(course).map((lesson, index) => ({ ...present(lesson), index }));
  if (sectionId) lessons = lessons.filter((lesson) => lesson.sectionId === sectionId);
  if (query) {
    lessons = lessons.filter((lesson) =>
      (lesson.title + ' ' + lesson.note + ' ' + lesson.description).toLowerCase().includes(query),
    );
  }
  const brief = args.brief === true;
  return {
    courseId: course.id,
    title: course.title,
    version: content.versionOf(course),
    published: !!course.published,
    playlistUrl: course.playlistUrl || '',
    autoSync: course.autoSync || 'auto',
    lessonOrder: course.lessonOrder || 'reverse',
    total: lessons.length,
    lessons: brief
      ? lessons.map(({ description, resources, ...rest }) => ({
          ...rest,
          hasDescription: !!description,
          resourceCount: resources.length,
        }))
      : lessons,
  };
}

function listSections(course: StoredItem) {
  const lessons = lessonsOf(course);
  const sections = sectionsOf(course).map((section) => ({
    ...section,
    lessonCount: lessons.filter((lesson) => lesson.sectionId === section.id).length,
  }));
  return {
    courseId: course.id,
    version: content.versionOf(course),
    sections,
    unsectionedLessons: lessons.filter(
      (lesson) => !lesson.sectionId || !sectionsOf(course).some((s) => s.id === lesson.sectionId),
    ).length,
  };
}

const compactVideo = (lesson: Lesson, position: number) => ({
  position,
  videoId: lesson.videoId,
  title: lesson.title,
  note: lesson.note,
});

async function readPlaylist(url: unknown, order: unknown) {
  const imported = await importLessons(url, {
    order: order === 'playlist' ? 'playlist' : 'reverse',
    cacheSeconds: 60,
  });
  return imported;
}

function playlistPlan(course: StoredItem, incoming: Lesson[]) {
  const saved = lessonsOf(course);
  const savedIds = new Set(saved.map((lesson) => lesson.videoId));
  const listed = new Set(incoming.map((lesson) => lesson.videoId));
  const fresh = incoming.filter((lesson) => !savedIds.has(lesson.videoId));
  const missing = saved.filter((lesson) => !listed.has(lesson.videoId));
  const common = saved.filter((lesson) => listed.has(lesson.videoId)).map((l) => l.videoId);
  const theirs = incoming.filter((lesson) => savedIds.has(lesson.videoId)).map((l) => l.videoId);
  return {
    fresh,
    missing,
    unchanged: common.length,
    orderDiffers: common.some((id, index) => id !== theirs[index]),
  };
}

async function previewPlaylist(course: StoredItem, args: Args) {
  const url = text(args.url) || text(course.playlistUrl);
  if (!url) throw bad('The course has no playlistUrl; pass url.');
  const imported = await readPlaylist(url, course.lessonOrder === 'playlist' ? 'playlist' : 'reverse');
  const plan = playlistPlan(course, imported.lessons);
  return {
    courseId: course.id,
    version: content.versionOf(course),
    source: imported.source,
    partial: imported.partial,
    warning: imported.warning,
    playlistVideos: imported.lessons.length,
    courseLessons: lessonsOf(course).length,
    toAdd: plan.fresh.map((lesson, index) => compactVideo(lesson, index)),
    notInPlaylistAnymore: plan.missing.map((lesson) => ({
      videoId: lesson.videoId,
      title: lesson.title,
    })),
    unchanged: plan.unchanged,
    orderDiffers: plan.orderDiffers,
    note: 'A sync never changes the text of existing lessons; lessons missing from the playlist are kept.',
  };
}

async function youtubeVideo(token: AiToken, args: Args) {
  const videoId = parseVideoId(args.video);
  if (!videoId) throw bad('Pass a YouTube video link or the 11-character id.');
  const info = await fetchOembed(videoId, 60);
  if (!info) throw new ToolError('Video not found or not public.');
  const access = token.permissions.collections.courses;
  const courses = (await content.list('courses')).filter(
    (course) => access.read === 'all' || course.published,
  );
  return {
    videoId,
    url: 'https://www.youtube.com/watch?v=' + videoId,
    title: info.title,
    channelTitle: info.channelTitle,
    isShort: info.isShort,
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    usedInCourses: courses
      .filter((course) => lessonsOf(course).some((lesson) => lesson.videoId === videoId))
      .map((course) => ({ id: course.id, title: course.title })),
  };
}

/* ---------------------------------------------------------------- lesson writes */

function newSectionId() {
  return 's-' + Math.random().toString(36).slice(2, 8);
}

function createLesson(course: StoredItem, args: Args) {
  const videoId = parseVideoId(args.videoId);
  if (!videoId) throw bad('videoId must be a YouTube video link or an 11-character id.');
  const lessons = lessonsOf(course);
  if (lessons.some((lesson) => lesson.videoId === videoId)) {
    throw bad(`The video ${videoId} is already a lesson of this course. Use update_course_lesson.`);
  }
  const patch = lessonPatch({ ...args, note: args.note ?? '' });
  if (!text(patch.title)) throw bad('title is required.');
  checkSection(course, patch.sectionId);
  let created: Lesson;
  try {
    created = cleanLesson({ videoId, ...patch });
  } catch (error) {
    if (error instanceof FieldError) throw bad(error.message);
    throw error;
  }
  const position =
    args.position === undefined
      ? lessons.length
      : Math.max(0, Math.min(lessons.length, parseInt(String(args.position), 10) || 0));
  const next = lessons.slice();
  next.splice(position, 0, created);
  return { next, created, position };
}

/** Applies one patch to the lesson list; returns the new list or throws a readable error. */
function patchLessons(course: StoredItem, lessons: Lesson[], videoId: string, args: Args) {
  const index = lessons.findIndex((lesson) => lesson.videoId === videoId);
  if (index < 0) throw bad(`No lesson with videoId "${videoId}" in this course.`);
  const patch = lessonPatch(args);
  if (!Object.keys(patch).length) throw bad('Nothing to change: send at least one field.');
  checkSection(course, patch.sectionId);
  const next = lessons.slice();
  // The saved lesson is the base: only the keys that were sent are replaced.
  next[index] = { ...lessons[index], ...patch };
  return { next, changed: Object.keys(patch) };
}

function bulkUpdate(course: StoredItem, args: Args) {
  const updates = Array.isArray(args.updates) ? (args.updates as Args[]) : [];
  if (!updates.length) throw bad('updates must be a non-empty list.');
  if (updates.length > MAX_BULK) throw bad(`At most ${MAX_BULK} updates per call.`);
  let working = lessonsOf(course);
  const results = updates.map((update, position) => {
    const videoId = text(update?.videoId);
    try {
      const { next, changed } = patchLessons(course, working, videoId, update || {});
      working = next;
      return { position, videoId, ok: true, changed };
    } catch (error) {
      if (!(error instanceof ToolError)) throw error;
      return { position, videoId, ok: false, error: error.message };
    }
  });
  const failed = results.filter((result) => !result.ok).length;
  return { results, failed, applied: results.length - failed, working, atomicBlocked: args.atomic === true && failed > 0 };
}

/** Moves the listed ids first (in order); everything else follows in its old order. */
function reorder<T>(items: T[], idOf: (item: T) => string, ids: string[], label: string): T[] {
  const wanted = ids.map(text);
  const known = new Set(items.map(idOf));
  const unknown = wanted.filter((id) => !known.has(id));
  if (unknown.length) throw bad(`Unknown ${label}: ${unknown.join(', ')}`);
  if (new Set(wanted).size !== wanted.length) throw bad(`Duplicate ${label} in the list.`);
  const first = wanted.map((id) => items.find((item) => idOf(item) === id) as T);
  return [...first, ...items.filter((item) => !wanted.includes(idOf(item)))];
}

/* ---------------------------------------------------------------- section writes */

function sectionEdit(course: StoredItem, name: string, args: Args) {
  const sections = sectionsOf(course);
  const find = () => {
    const id = text(args.sectionId);
    const index = sections.findIndex((section) => section.id === id);
    if (index < 0) throw bad(`No section "${id}". Use list_course_sections.`);
    return index;
  };
  const clean = (list: CourseSection[]) => {
    try {
      return cleanSections(list);
    } catch (error) {
      if (error instanceof FieldError) throw bad(error.message);
      throw error;
    }
  };
  if (name === 'create_course_section') {
    const created: CourseSection = { id: text(args.id) || newSectionId(), title: text(args.title) };
    if (text(args.note)) created.note = text(args.note);
    const position =
      args.position === undefined
        ? sections.length
        : Math.max(0, Math.min(sections.length, parseInt(String(args.position), 10) || 0));
    const next = sections.slice();
    next.splice(position, 0, created);
    return { edit: { sections: clean(next) }, result: { section: created }, summary: 'قسم جديد' };
  }
  if (name === 'update_course_section') {
    const index = find();
    const next = sections.slice();
    const merged = { ...next[index] } as CourseSection;
    if (args.title !== undefined) merged.title = text(args.title);
    if (args.note !== undefined) merged.note = text(args.note);
    if (!merged.note) delete merged.note;
    next[index] = merged;
    return { edit: { sections: clean(next) }, result: { section: merged }, summary: 'تعديل قسم' };
  }
  if (name === 'delete_course_section') {
    const index = find();
    const removed = sections[index];
    const lessons = lessonsOf(course).map((lesson) =>
      lesson.sectionId === removed.id ? { ...lesson, sectionId: '' } : lesson,
    );
    const unassigned = lessons.filter((l, i) => l.sectionId !== lessonsOf(course)[i].sectionId).length;
    return {
      edit: { sections: clean(sections.filter((_, i) => i !== index)), lessons },
      result: { removedSection: removed, lessonsUnassigned: unassigned },
      summary: 'حذف قسم',
    };
  }
  const ids = Array.isArray(args.sectionIds) ? (args.sectionIds as unknown[]).map(text) : [];
  const next = reorder(sections, (section) => section.id, ids, 'sectionIds');
  return { edit: { sections: clean(next) }, result: { sections: next }, summary: 'ترتيب الأقسام' };
}

/* ---------------------------------------------------------------- dispatch */

/** Runs one course tool. Returns `undefined` when `name` is not a course tool. */
export async function runCourseTool(token: AiToken, name: string, args: Args, ctx: ToolContext) {
  if (!COURSE_TOOL_NAMES.has(name)) return undefined;
  if (name === 'get_youtube_playlist') {
    if (token.permissions.collections.courses.read === 'none') throw denied('read', 'courses');
    const imported = await readPlaylist(args.url, args.order);
    return {
      source: imported.source,
      partial: imported.partial,
      warning: imported.warning,
      count: imported.lessons.length,
      videos: imported.lessons.map(compactVideo),
    };
  }
  if (name === 'get_youtube_video') {
    if (token.permissions.collections.courses.read === 'none') throw denied('read', 'courses');
    return youtubeVideo(token, args);
  }
  const course = await loadCourse(token, args.courseId);
  switch (name) {
    case 'list_course_lessons':
      return listLessons(course, args);
    case 'get_course_lesson': {
      const { lesson, index } = findLesson(course, args.videoId);
      return { courseId: course.id, version: content.versionOf(course), index, lesson: present(lesson) };
    }
    case 'list_course_sections':
      return listSections(course);
    case 'preview_youtube_playlist':
      return previewPlaylist(course, args);
    case 'create_course_lesson': {
      const { next, created, position } = createLesson(course, args);
      return saveEdit(token, ctx, course, { lessons: next }, args, 'درس جديد', {
        lesson: present(created),
        position,
      }, orderNote(course));
    }
    case 'update_course_lesson': {
      const videoId = text(args.videoId);
      const { next, changed } = patchLessons(course, lessonsOf(course), videoId, args);
      const lesson = next.find((item) => item.videoId === videoId) as Lesson;
      return saveEdit(token, ctx, course, { lessons: next }, args, 'تعديل درس', {
        changed,
        lesson: present(lesson),
      });
    }
    case 'bulk_update_lessons': {
      const outcome = bulkUpdate(course, args);
      const { working, results, failed, applied } = outcome;
      if (outcome.atomicBlocked || !applied) {
        return {
          status: 'nothing_applied',
          courseId: course.id,
          version: content.versionOf(course),
          applied: 0,
          failed,
          results,
          notes: [outcome.atomicBlocked ? 'atomic=true and some items failed.' : 'No valid updates.'],
        };
      }
      return saveEdit(token, ctx, course, { lessons: working }, args, `تعديل ${applied} درس`, {
        applied,
        failed,
        results,
      });
    }
    case 'delete_course_lesson': {
      const { lesson, index } = findLesson(course, args.videoId);
      const next = lessonsOf(course).filter((_, i) => i !== index);
      const notes =
        course.playlistUrl && course.autoSync !== 'manual'
          ? [
              'The course follows its playlist: if the video is still in the playlist it comes back on the next sync. Set autoSync to "manual" to keep it removed.',
            ]
          : [];
      return saveEdit(token, ctx, course, { lessons: next }, args, 'حذف درس', {
        removed: { videoId: lesson.videoId, title: lesson.title },
      }, notes);
    }
    case 'reorder_course_lessons': {
      const ids = Array.isArray(args.videoIds) ? (args.videoIds as unknown[]).map(text) : [];
      const next = reorder(lessonsOf(course), (lesson) => lesson.videoId, ids, 'videoIds');
      return saveEdit(token, ctx, course, { lessons: next }, args, 'ترتيب الدروس', {
        order: next.map((lesson) => lesson.videoId),
      }, orderNote(course));
    }
    case 'create_course_section':
    case 'update_course_section':
    case 'delete_course_section':
    case 'reorder_course_sections': {
      const { edit, result, summary } = sectionEdit(course, name, args);
      return saveEdit(token, ctx, course, edit, args, summary, result);
    }
    case 'sync_youtube_playlist': {
      const url = text(args.url) || text(course.playlistUrl);
      if (!url) throw bad('The course has no playlistUrl; pass url.');
      const imported = await readPlaylist(url, course.lessonOrder === 'playlist' ? 'playlist' : 'reverse');
      const plan = playlistPlan(course, imported.lessons);
      const follow = args.reorder === 'follow_playlist' && !imported.partial;
      const merged = syncLessons(lessonsOf(course), imported.lessons, follow);
      const notes: string[] = [];
      if (imported.partial) {
        notes.push('Only part of the playlist could be read (set YOUTUBE_API_KEY on the server for all videos).');
      }
      if (args.reorder === 'follow_playlist' && imported.partial) {
        notes.push('Order was kept: reorder needs the whole playlist.');
      }
      if (!plan.fresh.length && !follow) {
        return {
          status: 'unchanged',
          courseId: course.id,
          version: content.versionOf(course),
          added: 0,
          notes: [...notes, 'The course already has every playlist video.'],
        };
      }
      const edit: Edit = { lessons: merged };
      if (!course.playlistUrl && text(args.url)) edit.playlistUrl = text(args.url);
      return saveEdit(token, ctx, course, edit, args, 'مزامنة قائمة التشغيل', {
        added: plan.fresh.map((lesson) => ({ videoId: lesson.videoId, title: lesson.title })),
        keptNotInPlaylist: plan.missing.length,
      }, notes);
    }
    default:
      return undefined;
  }
}
