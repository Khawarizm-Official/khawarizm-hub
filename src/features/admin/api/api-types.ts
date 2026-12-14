import type { CollectionName, Lesson, SiteSettings, YoutubeSettings } from '@/shared/types/domain';
import type { AuditEntry, Proposal, PublicAiToken, TokenPermissions } from '@/shared/types/ai';

/** An item as the admin list shows it (any collection). */
export type AdminItem = { id: string; [key: string]: unknown };

export type AdminOverview = {
  storage: string;
  thumbnailStorage: 'supabase' | 'local' | 'unconfigured';
  youtubeChannelInEnv: boolean;
  collections: Record<CollectionName, { total: number; published: number; fresh: number }>;
  /** month and year are null until the periods migration has counted a visit. */
  pulse: { visitors: number; today: number; month: number | null; year: number | null } | null;
  ai?: { enabled: boolean; tokens: number; pending: number };
};

export type AdminSettings = SiteSettings;

export type YoutubePreview = {
  id: string;
  title: string;
  publishedAt: string | null;
  channelTitle: string;
  isShort: boolean | null;
  mode: YoutubeSettings['mode'];
};

export type PlaylistImport = {
  lessons: Lesson[];
  source: 'api' | 'feed' | 'video';
  partial: boolean;
  warning?: string;
};

export type TokenList = { items: PublicAiToken[]; mcpUrl: string; enabled: boolean };
export type CreatedToken = { token: string; item: PublicAiToken };

export type TokenForm = {
  name: string;
  expiresAt: string;
  limits: { perMinute: string; writesPerDay: string };
  permissions: TokenPermissions;
};

export type SessionInfo = { authenticated: boolean; configured: boolean };

export type { AuditEntry, Proposal, PublicAiToken, TokenPermissions };
