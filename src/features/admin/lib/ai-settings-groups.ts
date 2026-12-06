import type { AiSettingsGroup } from '@/shared/types/ai';

/** The settings groups an AI token can be given access to (same list the server enforces). */
export const AI_SETTINGS_GROUPS: AiSettingsGroup[] = ['links', 'announcement', 'youtube'];
