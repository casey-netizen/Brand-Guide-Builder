'use client';
/**
 * Where the app's data is kept.
 *
 * Two modes, chosen by the hosting settings (see lib/cloud/config.ts):
 *   • Online (Phase 2): after you sign in, data loads from the Supabase
 *     database and every change is saved back to it automatically.
 *   • This browser only (Phase 1): data lives in localStorage. The tests and
 *     the hosted demo run this way.
 *
 * Screens never see the difference: they read with `useDatabase()` and write
 * through `mutate()` (via actions.ts).
 */
import { useSyncExternalStore } from 'react';
import { onAuthChange, getAuthState } from '../cloud/auth';
import { cloudEnabled } from '../cloud/config';
import { CloudError, createInCloud, joinDatabase, loadFromCloud, saveToCloud, type Synced } from '../cloud/sync';
import { createSeedDatabase } from '../model/seed';
import type { Database } from '../model/types';
import { validateDatabase } from './validate';

export const STORAGE_KEY = 'bss.brandGuideBuilder.db.v1';
const SAVE_DELAY_MS = 350;
const CLOUD_SAVE_DELAY_MS = 800;
const RETRY_MS = 8000;

/** True when data is saved online rather than only in this browser. */
export const IS_CLOUD = cloudEnabled();

export type SaveState =
  | { status: 'idle'; savedAt: string | null }
  | { status: 'pending'; savedAt: string | null }
  | { status: 'error'; savedAt: string | null; message: string };

/** Online mode only: where loading your studio has got to. */
export type CloudLoad = { status: 'waiting' } | { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

let db: Database | null = null;
let saveState: SaveState = { status: 'idle', savedAt: null };
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let loadWarning: string | null = null;
let started = false;
const dbListeners = new Set<() => void>();
const saveListeners = new Set<() => void>();

function emitDb() {
  dbListeners.forEach((l) => l());
}
function emitSave() {
  saveListeners.forEach((l) => l());
}

/* ===================================================== this browser only */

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

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function startLocal() {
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

function flushLocal() {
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

/* ================================================================= online */

let cloudLoad: CloudLoad = { status: 'waiting' };
let synced: Synced | null = null;
let saving = false;
let saveAgain = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const loadListeners = new Set<() => void>();
// Keeps other open windows of the app (e.g. the Preview) showing the latest edits.
let channel: BroadcastChannel | null = null;

function setCloudLoad(next: CloudLoad) {
  cloudLoad = next;
  loadListeners.forEach((l) => l());
}

function broadcast(msg: { db?: Database; synced?: Synced }) {
  try {
    channel?.postMessage(msg);
  } catch {
    /* the other windows will catch up on reload */
  }
}

/** Anything saved in this browser before signing in (Phase 1 work on this site). */
function readLocalLeftovers(): Database | null {
  const raw = safeGet(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = validateDatabase(JSON.parse(raw));
    return parsed.ok ? parsed.db : null;
  } catch {
    return null;
  }
}

async function loadCloud() {
  if (cloudLoad.status === 'loading') return;
  setCloudLoad({ status: 'loading' });
  try {
    const loaded = await loadFromCloud();
    if (loaded) {
      const parsed = validateDatabase(joinDatabase(loaded.studio, loaded.rows));
      if (!parsed.ok) {
        setCloudLoad({ status: 'error', message: `Your saved studio couldn’t be read (${parsed.error}). Nothing has been changed online.` });
        return;
      }
      db = parsed.db;
      synced = loaded.synced;
      saveState = { status: 'idle', savedAt: new Date().toISOString() };
      setCloudLoad({ status: 'ready' });
      emitDb();
      emitSave();
      // One-time upgrades may have changed something: save it if so.
      void cloudFlush();
    } else {
      // First sign-in: start from work saved in this browser, or the sample data.
      const start = readLocalLeftovers() ?? createSeedDatabase();
      db = start;
      synced = await createInCloud(start);
      saveState = { status: 'idle', savedAt: new Date().toISOString() };
      setCloudLoad({ status: 'ready' });
      emitDb();
      emitSave();
    }
  } catch (err) {
    db = null;
    setCloudLoad({
      status: 'error',
      message: err instanceof CloudError ? err.message : 'Your studio couldn’t be loaded. Check your connection and reload the page.',
    });
  }
}

function startCloud() {
  try {
    channel = new BroadcastChannel('bss.brandGuideBuilder');
    channel.onmessage = (e: MessageEvent<{ db?: Database; synced?: Synced }>) => {
      if (cloudLoad.status !== 'ready') return;
      if (e.data.db) {
        db = e.data.db;
        emitDb();
      }
      // Adopt the other window's save record only if this one has nothing of its own waiting.
      if (e.data.synced && saveState.status !== 'pending' && !saving) synced = e.data.synced;
    };
  } catch {
    channel = null;
  }
  window.addEventListener('beforeunload', (e) => {
    if (saveState.status === 'pending' || saving) {
      // Unsaved changes: ask the browser to confirm leaving.
      e.preventDefault();
      e.returnValue = '';
    }
  });
  const follow = () => {
    const auth = getAuthState();
    if (auth.status === 'signedIn' && cloudLoad.status === 'waiting') void loadCloud();
    if (auth.status === 'signedOut' && cloudLoad.status !== 'waiting') {
      db = null;
      synced = null;
      setCloudLoad({ status: 'waiting' });
      emitDb();
    }
  };
  onAuthChange(follow);
  follow();
}

async function cloudFlush() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (!db || !synced) return;
  if (saving) {
    saveAgain = true;
    return;
  }
  saving = true;
  const snapshot = db;
  try {
    synced = await saveToCloud(snapshot, synced, (s) => {
      synced = s;
    });
    broadcast({ synced });
    saveState = db === snapshot ? { status: 'idle', savedAt: new Date().toISOString() } : { status: 'pending', savedAt: new Date().toISOString() };
  } catch (err) {
    const e = err instanceof CloudError ? err : new CloudError('Couldn’t save. Try again in a moment.', 'server');
    saveState = { status: 'error', savedAt: saveState.savedAt, message: e.message };
    if (e.kind === 'offline' || e.kind === 'server') {
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        void cloudFlush();
      }, RETRY_MS);
    }
  } finally {
    saving = false;
    emitSave();
  }
  if (saveAgain || saveState.status === 'pending') {
    saveAgain = false;
    void cloudFlush();
  }
}

/* ================================================================ shared */

function ensureStarted() {
  if (started) return;
  started = true;
  if (IS_CLOUD) startCloud();
  else startLocal();
}

function ensureLoaded(): Database | null {
  ensureStarted();
  return db;
}

function flushSave() {
  if (IS_CLOUD) void cloudFlush();
  else flushLocal();
}

function scheduleSave() {
  saveState = { status: 'pending', savedAt: saveState.savedAt };
  emitSave();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, IS_CLOUD ? CLOUD_SAVE_DELAY_MS : SAVE_DELAY_MS);
}

/**
 * Apply a change. `recipe` receives a private copy it may modify freely.
 * Every mutation is saved automatically (debounced).
 */
export function mutate(recipe: (draft: Database) => void): void {
  const current = ensureLoaded();
  if (!current) return; // Online mode before your studio has loaded: nothing to change yet.
  const draft = structuredClone(current);
  recipe(draft);
  db = draft;
  emitDb();
  if (IS_CLOUD) broadcast({ db });
  scheduleSave();
}

/** Replace everything (restore from backup / reset sample data). */
export function replaceDatabase(next: Database): void {
  if (!ensureLoaded()) return;
  db = next;
  loadWarning = null;
  emitDb();
  if (IS_CLOUD) broadcast({ db });
  scheduleSave();
  flushSave();
}

/** The current data. Only call this after a screen has data (useDatabase() isn't null). */
export function getDatabase(): Database {
  const current = ensureLoaded();
  if (!current) throw new Error('The studio hasn’t loaded yet.');
  return current;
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

/** The whole database, or `null` during server render, before hydration, or while loading online. */
export function useDatabase(): Database | null {
  return useSyncExternalStore(subscribeDb, ensureLoaded, () => null);
}

const SERVER_SAVE: SaveState = { status: 'idle', savedAt: null };
export function useSaveState(): SaveState {
  return useSyncExternalStore(
    subscribeSave,
    () => {
      ensureStarted();
      return saveState;
    },
    () => SERVER_SAVE,
  );
}

const SERVER_LOAD: CloudLoad = { status: 'waiting' };
export function useCloudLoad(): CloudLoad {
  return useSyncExternalStore(
    (cb) => {
      loadListeners.add(cb);
      return () => loadListeners.delete(cb);
    },
    () => {
      ensureStarted();
      return cloudLoad;
    },
    () => SERVER_LOAD,
  );
}

/** Online mode: try loading again after an error. */
export function retryCloudLoad() {
  setCloudLoad({ status: 'waiting' });
  if (getAuthState().status === 'signedIn') void loadCloud();
}

/** Online mode: the studio's database id (files are stored under it). Null until loaded. */
export function getStudioRowId(): string | null {
  return synced?.studioRowId ?? null;
}
