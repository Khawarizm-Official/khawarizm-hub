import fs from 'node:fs';
import path from 'node:path';

/**
 * Reads `.env` from the repo root into `process.env` (never overwriting real env vars).
 * Scripts that use the data layer must call this BEFORE importing `@/server/db`,
 * because the database driver reads its settings when it loads.
 */
export function loadDotEnv(): void {
  try {
    const text = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !(match[1] in process.env)) {
        process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
      }
    }
  } catch {
    // No .env file: use the real environment.
  }
}
