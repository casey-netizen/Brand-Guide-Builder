'use client';
/**
 * Phase 1 persistence: the whole database lives in this browser's localStorage.
 *
 * ⚠️ PROTOTYPE STORAGE — not production. Data stays on this computer, in this
 * browser only, and is lost if site data is cleared. Phase 2 replaces this file
 * with a Supabase-backed repository; the rest of the app talks to it through
 * `useDatabase()` and `mutate()` and shouldn't need to change much.
 */
import { useSyncExternalStore } from 'react';
import { createSeedDatabase } from '../model/seed';
import type { Database } from '../model/types';
import { validateDatabase } from './validate';

export const STORAGE_KEY = 'bss.brandGuideBuilder.db.v1';
const SAVE_DELAY_MS = 350;

export type SaveState =
  | { status: 'idle'; savedAt: string | null }
  | { status: 'pending'; savedAt: string | null }
  | { status: 'error'; savedAt: string | null; message: string };

let db: Database | null = null;
let saveState: SaveState = { status: 'idle', savedAt: null };
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let loadWarning: string | null = null;
const dbListeners = new Set<() => void>();
const saveListeners = new Set<() => void>();

function emitDb() {
  dbListeners.forEach((l) => l());
}
function emitSave() {
  saveListeners.forEach((l) => l());
}

function readFromStorage(): Database {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedDatabase();
    const parsed = validateDatabase(JSON.parse(raw));
    if (parsed.ok) {
      // Save upgraded data straight away, so one-time upgrades never run twice.
      const upgraded = JSON.stringify(parsed.db);
      if (upgraded !== raw) {
        try {
          window.localStorage.setItem(STORAGE_KEY, upgraded);
        } catch {
          /* storage full or blocked: the next save will retry */
        }
      }
      return parsed.db;
    }
    loadWarning = `Saved data couldn’t be read (${parsed.error}). Showing the sample data instead; your old data is untouched in storage until you make a change.`;
    return createSeedDatabase();
  } catch {
    loadWarning = 'This browser blocked local storage, so changes won’t be kept after a refresh.';
    return createSeedDatabase();
  }
}

function ensureLoaded(): Database {
  if (!db) {
    db = readFromStorage();
    const stored = safeGet(STORAGE_KEY);
    saveState = { status: 'idle', savedAt: stored ? new Date().toISOString() : null };
    window.addEventListener('storage', (e) => {
      // Another tab (e.g. the client preview) saved — pick up its changes.
      if (e.key === STORAGE_KEY && e.newValue) {
        const parsed = validateDatabase(JSON.parse(e.newValue));
        if (parsed.ok) {
          db = parsed.db;
          emitDb();
        }
      }
    });
    window.addEventListener('beforeunload', flushSave);
  }
  return db;
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function flushSave() {
  if (!db || saveState.status !== 'pending') return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    saveState = { status: 'idle', savedAt: new Date().toISOString() };
  } catch (err) {
    const quota = err instanceof DOMException && /quota/i.test(err.name + err.message);
    saveState = {
      status: 'error',
      savedAt: saveState.savedAt,
      message: quota
        ? 'Browser storage is full. Download a backup, then remove unused brands.'
        : 'Couldn’t save to this browser. Download a backup to keep your work.',
    };
  }
  emitSave();
}

function scheduleSave() {
  saveState = { status: 'pending', savedAt: saveState.savedAt };
  emitSave();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, SAVE_DELAY_MS);
}

/**
 * Apply a change. `recipe` receives a private copy it may modify freely.
 * Every mutation is saved automatically (debounced).
 */
export function mutate(recipe: (draft: Database) => void): void {
  const current = ensureLoaded();
  const draft = structuredClone(current);
  recipe(draft);
  db = draft;
  emitDb();
  scheduleSave();
}

/** Replace everything (restore from backup / reset sample data). */
export function replaceDatabase(next: Database): void {
  ensureLoaded();
  db = next;
  loadWarning = null;
  emitDb();
  scheduleSave();
  flushSave();
}

export function getDatabase(): Database {
  return ensureLoaded();
}

export function getLoadWarning(): string | null {
  return loadWarning;
}

/* ------------------------------ hooks ------------------------------ */

function subscribeDb(cb: () => void) {
  dbListeners.add(cb);
  return () => dbListeners.delete(cb);
}
function subscribeSave(cb: () => void) {
  saveListeners.add(cb);
  return () => saveListeners.delete(cb);
}

/** The whole database, or `null` during server render / before hydration. */
export function useDatabase(): Database | null {
  return useSyncExternalStore(
    subscribeDb,
    () => ensureLoaded(),
    () => null,
  );
}

const SERVER_SAVE: SaveState = { status: 'idle', savedAt: null };
export function useSaveState(): SaveState {
  return useSyncExternalStore(
    subscribeSave,
    () => {
      ensureLoaded();
      return saveState;
    },
    () => SERVER_SAVE,
  );
}
