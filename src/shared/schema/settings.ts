import type {
  AiSettings,
  AnnouncementSettings,
  LinkSettings,
  SiteSettings,
  YoutubeSettings,
} from '@/shared/types/domain';
import {
  type SettingsGroupDefinition,
  boolField,
  defineSettingsGroup,
  selectField,
  textField,
  urlField,
} from './field-helpers';

export const settings = {
  links: defineSettingsGroup<LinkSettings>({
    label: 'الروابط والحسابات',
    fields: [
      urlField('youtube', 'قناة يوتيوب'),
      urlField('official', 'الموقع الرسمي'),
      urlField('officialAbout', 'صفحة "عن خوارزم" في الموقع الرسمي'),
      urlField('officialServices', 'صفحة "الخدمات" في الموقع الرسمي'),
      urlField('whatsapp', 'واتساب'),
      urlField('telegram', 'تيليجرام'),
      urlField('facebook', 'فيسبوك'),
      urlField('linkedin', 'لينكدإن'),
      urlField('instagram', 'إنستجرام'),
      urlField('tiktok', 'تيك توك'),
      urlField('x', 'إكس (تويتر)'),
      urlField('email', 'البريد (mailto:...)'),
    ],
  }),
  announcement: defineSettingsGroup<AnnouncementSettings>({
    label: 'شريط الإعلان (أعلى كل الصفحات)',
    fields: [
      boolField('enabled', 'إظهار الشريط', { default: false }),
      textField('text', 'نص الإعلان', { max: 160 }),
      textField('linkLabel', 'نص الزر', { max: 40 }),
      urlField('linkUrl', 'رابط الزر'),
      selectField('tone', 'اللون', {
        options: { info: 'عادي', success: 'خبر حلو', warning: 'تنبيه' },
        default: 'info',
      }),
    ],
  }),
  youtube: defineSettingsGroup<YoutubeSettings>({
    label: 'فيديو الصفحة الرئيسية',
    fields: [
      selectField('mode', 'الوضع', {
        options: { latest: 'دايمًا آخر فيديو نزل', pinned: 'فيديو أحدده بنفسي' },
        default: 'latest',
      }),
      textField('channel', 'القناة (رابط أو @handle أو ID)', {
        max: 200,
        hint: 'سيبه فاضي لو متحط في YOUTUBE_CHANNEL_ID.',
      }),
      textField('pinned', 'رابط الفيديو المثبّت أو الـ ID', { max: 200 }),
      boolField('hideShorts', 'تجاهل الشورتس', { default: true }),
    ],
  }),
  ai: defineSettingsGroup<AiSettings>({
    label: 'وصول الذكاء الاصطناعي (MCP)',
    fields: [
      boolField('enabled', 'تشغيل MCP', {
        default: false,
        hint: 'مفتاح الطوارئ: لو مقفول، أي AI بيتقفل في وشه حتى لو معاه توكن صالح.',
      }),
    ],
  }),
} satisfies Record<keyof SiteSettings, SettingsGroupDefinition>;
