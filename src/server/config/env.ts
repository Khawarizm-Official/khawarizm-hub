/* The ONLY place that reads process.env. Getters read lazily, so a test can set a variable
   before the first use. Defaults are the same as before the refactor. */

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '');
}

export const env = {
  /** Supabase project URL (the Vercel Marketplace integration may set the NEXT_PUBLIC_ name). */
  get supabaseUrl(): string {
    return stripTrailingSlashes(
      process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    );
  },
  /** Service-role (or `sb_secret_...`) key. Server only: never send it to the browser. */
  get supabaseKey(): string {
    return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  },
  get isVercel(): boolean {
    return !!process.env.VERCEL;
  },
  /** Overrides the JSON file used when Supabase is not configured. */
  get dataFile(): string | undefined {
    return process.env.HUB_DATA_FILE || undefined;
  },
  /** Local thumbnail folder used when Supabase Storage is not configured. */
  get thumbnailDir(): string | undefined {
    return process.env.HUB_THUMBNAIL_DIR || undefined;
  },
  get adminUsername(): string | undefined {
    return process.env.ADMIN_USERNAME;
  },
  get adminPassword(): string | undefined {
    return process.env.ADMIN_PASSWORD;
  },
  get sessionSecret(): string | undefined {
    return process.env.SESSION_SECRET;
  },
  /** Optional: lets the courses import read whole playlists (more than the 15 of the RSS feed). */
  get youtubeApiKey(): string | undefined {
    // A pasted value often carries quotes or spaces, which Google rejects as an invalid key.
    return process.env.YOUTUBE_API_KEY?.trim().replace(/^["']+|["']+$/g, '') || undefined;
  },
  get youtubeChannelId(): string | undefined {
    return process.env.YOUTUBE_CHANNEL_ID;
  },
  /** Comma-separated extra origins that may call the MCP endpoint from a browser. */
  get mcpAllowedOrigins(): string {
    return process.env.MCP_ALLOWED_ORIGINS || '';
  },
  /** Optional comma-separated host suffixes allowed for MCP file downloads. */
  get mcpFileHosts(): string {
    return process.env.MCP_FILE_HOSTS || '';
  },
  /** When `1`, the MCP token may be passed as `?token=` instead of a Bearer header. */
  get mcpAllowUrlToken(): boolean {
    return process.env.MCP_ALLOW_URL_TOKEN === '1';
  },
};
