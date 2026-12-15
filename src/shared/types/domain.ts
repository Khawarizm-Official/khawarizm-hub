/** Domain types for every entity the hub stores. `src/shared/schema` mirrors these shapes. */

export type OpportunityType =
  'grant' | 'competition' | 'course' | 'workshop' | 'internship' | 'job' | 'volunteering';
export type OpportunityStatus = 'open' | 'soon' | 'ended';
/** `date` = a confirmed deadline; the rest explain why there is no usable date. */
export type DeadlineStatus = 'date' | 'not_announced' | 'unknown' | 'rolling' | 'none';
export type Country = 'egypt' | 'arab' | 'europe' | 'online';
export type Funding = 'free' | 'partial' | 'paid';
export type CourseStatus = 'soon' | 'open';
export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';
export type ActivityStatus = 'active' | 'soon' | 'done';
export type SuggestionKind = 'idea' | 'problem' | 'opportunity';
export type SuggestionStatus = 'new' | 'read' | 'done';
export type AnnouncementTone = 'info' | 'success' | 'warning';
export type YoutubeMode = 'latest' | 'pinned';

/** Fields every stored item has once it was saved through the content service. */
type ItemBase = {
  id: string;
  createdAt?: string;
  updatedAt?: string;
  /** Counts saves (1 on creation). Items saved before versioning existed read as 1. */
  version?: number;
};

export type Opportunity = ItemBase & {
  type: OpportunityType;
  status: OpportunityStatus;
  country: Country;
  funding: Funding;
  title: string;
  org: string;
  /** `YYYY-MM-DD` only when `deadlineStatus` is `date`; empty for every other status. */
  deadline: string;
  /** Where the deadline stands; stored separately so a missing date never looks expired. */
  deadlineStatus: DeadlineStatus;
  summary: string;
  eligibility: string[];
  benefits: string[];
  steps: string[];
  /** Optional note shown to visitors when the source leaves something important unclear. */
  notes: string;
  applyUrl: string;
  sourceVideoUrl: string;
  /** Storage key of an optional card image; empty when the category fallback should be used. */
  thumbnail: string;
  /** Optional extra private image keys shown in the detail-page gallery. */
  gallery?: string[];
  /** ISO timestamp of the first publication; it is never replaced later. */
  publishedAt?: string;
  /** Whole days left until a confirmed deadline, derived for public site data. */
  daysLeft?: number;
  featured: boolean;
  published: boolean;
};

/** A link, file or image attached to a course or a lesson (always a URL; nothing is uploaded). */
export type ResourceKind = 'link' | 'pdf' | 'zip' | 'image' | 'file' | 'code';
export type Resource = { title: string; url: string; kind: ResourceKind };

/** A group of lessons inside a course (optional: a course may have no sections at all). */
export type CourseSection = { id: string; title: string; note?: string };

/**
 * One video of a course timeline. `videoId` is the stable key. `note` is the short line shown
 * under the video; `description` is the long Markdown explanation; `sectionId` points at one
 * of the course sections (empty = not in any section).
 */
export type Lesson = {
  videoId: string;
  title: string;
  note: string;
  description?: string;
  sectionId?: string;
  resources?: Resource[];
};

export type Course = ItemBase & {
  title: string;
  status: CourseStatus;
  level: CourseLevel;
  duration: string;
  description: string;
  url?: string;
  /** YouTube playlist the lessons were imported from. */
  playlistUrl?: string;
  /** Lesson order against the playlist; unset means reversed (newest-first playlists). */
  lessonOrder?: 'reverse' | 'playlist';
  /** Unset means new playlist videos appear by themselves. */
  autoSync?: 'auto' | 'manual';
  lessons?: Lesson[];
  sections?: CourseSection[];
  resources?: Resource[];
  order: number;
  published: boolean;
};

export type Group = ItemBase & {
  title: string;
  description: string;
  whatsappUrl: string;
  telegramUrl: string;
  members: string;
  order: number;
  published: boolean;
};

export type Activity = ItemBase & {
  title: string;
  status: ActivityStatus;
  /** Free text; an ISO date is formatted for display. */
  date: string;
  url?: string;
  published: boolean;
};

export type Suggestion = ItemBase & {
  name: string;
  kind: SuggestionKind;
  text: string;
  status: SuggestionStatus;
};

export type CollectionName = 'opportunities' | 'courses' | 'groups' | 'activities' | 'suggestions';

export type CollectionItemMap = {
  opportunities: Opportunity;
  courses: Course;
  groups: Group;
  activities: Activity;
  suggestions: Suggestion;
};

export type LinkKey =
  | 'youtube'
  | 'official'
  | 'officialAbout'
  | 'officialServices'
  | 'whatsapp'
  | 'telegram'
  | 'facebook'
  | 'linkedin'
  | 'instagram'
  | 'tiktok'
  | 'x'
  | 'email';

export type LinkSettings = Record<LinkKey, string>;

export type AnnouncementSettings = {
  enabled: boolean;
  text: string;
  linkLabel: string;
  linkUrl: string;
  tone: AnnouncementTone;
};

export type YoutubeSettings = {
  mode: YoutubeMode;
  channel: string;
  pinned: string;
  hideShorts: boolean;
};

export type AiSettings = { enabled: boolean };

export type SiteSettings = {
  links: LinkSettings;
  announcement: AnnouncementSettings;
  youtube: YoutubeSettings;
  ai: AiSettings;
};

export type SettingsGroupName = keyof SiteSettings;

/** The video shown on the home page (latest upload or a pinned video). */
export type YoutubeVideo = {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  publishedAt: string | null;
  channelTitle: string;
  isShort: boolean | null;
  mode: YoutubeMode;
};

/** What the public API (`GET /api/public`) returns, without `generatedAt`. */
export type PublicApiBundle = {
  settings: { links: Partial<LinkSettings>; announcement: AnnouncementSettings | null };
  opportunities: Opportunity[];
  courses: Course[];
  groups: Group[];
  activities: Activity[];
};

/** What the public pages read: the API bundle plus the YouTube settings and a "live" flag. */
export type PublicSiteData = Omit<PublicApiBundle, 'settings'> & {
  settings: PublicApiBundle['settings'] & { youtube: YoutubeSettings };
  /** `false` when the database was unreachable and placeholder content is shown. */
  live: boolean;
};
