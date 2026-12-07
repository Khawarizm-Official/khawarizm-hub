/* The permission presets live in `shared` because the OAuth server uses the same ones. */
export {
  OAUTH_PRESETS,
  PRESETS,
  PRESET_BUTTONS,
  isOAuthPreset,
  type OAuthPresetName,
  type PresetName,
} from '@/shared/ai/permission-presets';
