import type { CollectionName } from './domain';

export type PermissionMode = 'deny' | 'approval' | 'allow';
export type ReadLevel = 'none' | 'published' | 'all';
export type SettingsMode = 'none' | 'read' | 'approval' | 'write';
/** Settings groups an AI token may touch (the `ai` group itself is never reachable). */
export type AiSettingsGroup = 'links' | 'announcement' | 'youtube';

export interface CollectionPermissions {
  read: ReadLevel;
  create: PermissionMode;
  update: PermissionMode;
  delete: PermissionMode;
  publish: PermissionMode;
  /** Fields the AI may never set. */
  denyFields: string[];
}

export interface TokenPermissions {
  collections: Record<CollectionName, CollectionPermissions>;
  settings: Record<AiSettingsGroup, SettingsMode>;
  youtubePreview: boolean;
}

export interface TokenLimits {
  perMinute: number;
  writesPerDay: number;
}

export interface TokenUsage {
  day: string;
  writes: number;
}

export interface AiToken {
  id: string;
  /** First characters of the secret, shown so the owner can recognize the token. */
  prefix: string;
  /** SHA-256 of the secret; the secret itself is shown once and never stored. */
  hash: string;
  active: boolean;
  createdAt: string;
  lastUsedAt: string;
  usage: TokenUsage;
  name: string;
  /** `YYYY-MM-DD` or empty. */
  expiresAt: string;
  limits: TokenLimits;
  permissions: TokenPermissions;
}

/** A token as the admin sees it (never includes the hash). */
export type PublicAiToken = Omit<AiToken, 'hash'>;

export type ProposalKind = 'create' | 'update' | 'delete' | 'settings';
export type ProposalStatus = 'pending' | 'approved' | 'rejected' | 'failed';

export interface Proposal {
  id: string;
  status: ProposalStatus;
  createdAt: string;
  tokenId: string;
  tokenName: string;
  kind: ProposalKind;
  collection?: CollectionName;
  targetId?: string;
  group?: AiSettingsGroup;
  payload?: Record<string, unknown>;
  /** Item version the proposal was made against; approving fails if the item moved on. */
  baseVersion?: number;
  summary: string;
  decidedAt?: string;
  result?: string;
  error?: string;
}

/** What `propose()` needs; the rest is filled in. */
export type ProposalInput = Pick<Proposal, 'kind' | 'summary'> &
  Partial<Pick<Proposal, 'collection' | 'targetId' | 'group' | 'payload' | 'baseVersion'>>;

export type AuditStatus = 'ok' | 'denied' | 'pending' | 'error';

export interface AuditEntry {
  t: string;
  token: string;
  tokenId: string;
  tool: string;
  collection?: string;
  id?: string;
  status: AuditStatus | string;
  detail?: string;
}
