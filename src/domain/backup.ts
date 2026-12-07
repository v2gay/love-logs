import { sanitizeEntry } from './sanitize';
import { dayKey } from './dates';
import { sortEntries } from './stats';
import type { Entry } from './types';

export const BACKUP_APP = 'love-logs';
export const BACKUP_VERSION = 1;

/**
 * What an exported file contains. Entries only: the passcode and preferences
 * stay on the device, so restoring a backup never changes the lock.
 */
export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  entries: Entry[];
}

export function createBackup(entries: readonly Entry[], now: Date): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    entries: sortEntries(entries),
  };
}

export function serializeBackup(entries: readonly Entry[], now: Date): string {
  return `${JSON.stringify(createBackup(entries, now), null, 2)}\n`;
}

export type BackupParseResult =
  | { ok: true; entries: Entry[]; skipped: number }
  | { ok: false; reason: 'invalid-json' | 'not-a-backup' | 'newer-version' };

/** Reads a backup file's text. Unreadable entries are skipped and counted, never fatal. */
export function parseBackup(source: string): BackupParseResult {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }
  if (typeof data !== 'object' || data === null) return { ok: false, reason: 'not-a-backup' };
  const file = data as Record<string, unknown>;
  if (file.app !== BACKUP_APP || !Array.isArray(file.entries)) return { ok: false, reason: 'not-a-backup' };
  if (typeof file.version === 'number' && file.version > BACKUP_VERSION) {
    return { ok: false, reason: 'newer-version' };
  }

  const entries: Entry[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const raw of file.entries) {
    const entry = sanitizeEntry(raw);
    if (!entry || seen.has(entry.id)) {
      skipped += 1;
      continue;
    }
    seen.add(entry.id);
    entries.push(entry);
  }
  return { ok: true, entries, skipped };
}

export interface MergeResult {
  entries: Entry[];
  added: number;
  updated: number;
  unchanged: number;
}

/**
 * Merges incoming entries into the existing ones by id. A known id is replaced
 * only when the incoming copy was edited more recently.
 */
export function mergeEntries(existing: readonly Entry[], incoming: readonly Entry[]): MergeResult {
  const byId = new Map(existing.map((entry) => [entry.id, entry]));
  let added = 0;
  let updated = 0;
  let unchanged = 0;
  for (const entry of incoming) {
    const current = byId.get(entry.id);
    if (!current) {
      byId.set(entry.id, entry);
      added += 1;
    } else if (Date.parse(entry.updatedAt) > Date.parse(current.updatedAt)) {
      byId.set(entry.id, entry);
      updated += 1;
    } else {
      unchanged += 1;
    }
  }
  return { entries: sortEntries([...byId.values()]), added, updated, unchanged };
}

export function exportFileName(now: Date, extension: 'json' | 'csv'): string {
  return `love-logs-${dayKey(now)}.${extension}`;
}
