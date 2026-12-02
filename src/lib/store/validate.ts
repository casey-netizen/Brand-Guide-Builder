import type { Database } from '../model/types';
import { migrateDatabase } from './migrate';

const COLLECTIONS = [
  'studios',
  'brands',
  'brandColorGroups',
  'brandColors',
  'brandTypefaces',
  'brandAssets',
  'guides',
  'guideSections',
  'contentBlocks',
  'guidePublications',
  'shareLinks',
] as const;

export type ValidationResult = { ok: true; db: Database } | { ok: false; error: string };

/**
 * Structural check for data loaded from storage or a backup file.
 * Rejects anything that isn't recognisably a Brand Guide Builder database.
 */
export function validateDatabase(input: unknown): ValidationResult {
  if (!input || typeof input !== 'object') return { ok: false, error: 'not a JSON object' };
  const obj = input as Record<string, unknown>;
  if (obj.schemaVersion !== 1) return { ok: false, error: 'unknown schema version' };
  // Added after the first prototype: older saves simply don't have it yet.
  if (obj.brandColorGroups === undefined) obj.brandColorGroups = [];
  for (const key of COLLECTIONS) {
    const list = obj[key];
    if (!Array.isArray(list)) return { ok: false, error: `missing “${key}”` };
    for (const item of list) {
      if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string') {
        return { ok: false, error: `a record in “${key}” has no id` };
      }
    }
  }
  const brands = obj.brands as Array<Record<string, unknown>>;
  for (const b of brands) {
    if (typeof b.name !== 'string' || typeof b.slug !== 'string') {
      return { ok: false, error: 'a brand is missing its name or slug' };
    }
  }
  return { ok: true, db: migrateDatabase(input as Database) };
}
