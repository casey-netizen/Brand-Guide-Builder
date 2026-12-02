'use client';
/**
 * Sign-in by email link (Supabase Auth), using plain web requests so the app
 * needs no extra packages.
 *
 * How it works:
 *   1. You type your email. Supabase emails you a one-time link.
 *   2. The link brings you back here with a session in the address bar.
 *   3. The session is kept in this browser and quietly renewed, so you stay
 *      signed in until you sign out.
 *
 * Only people who already have a login can get a link (`create_user: false`),
 * and public sign-ups are switched off in Supabase, so nobody else can make one.
 * The real protection is the database's row-level security: without a valid
 * session for the studio's owner, the database returns nothing.
 */
import { useSyncExternalStore } from 'react';
import { cloud } from './config';

const SESSION_KEY = 'bss.brandGuideBuilder.session.v1';
const RENEW_EARLY_S = 90;

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Seconds since 1970. */
  expiresAt: number;
  email: string;
  userId: string;
}

type AuthState =
  | { status: 'signedOut'; message?: string }
  | { status: 'signedIn'; session: Session };

let state: AuthState | null = null;
const listeners = new Set<() => void>();
let renewing: Promise<Session | null> | null = null;

function emit() {
  listeners.forEach((l) => l());
}

function readStored(): Session | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    return s && s.accessToken && s.refreshToken ? s : null;
  } catch {
    return null;
  }
}

function store(s: Session | null) {
  try {
    if (s) window.localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* blocked storage: the session lasts until the tab closes */
  }
}

function setState(next: AuthState) {
  state = next;
  store(next.status === 'signedIn' ? next.session : null);
  emit();
}

/** Decode the user id and email from an access token (no secrets involved). */
function claims(token: string): { sub: string; email: string; exp: number } {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (ch) => ch.charCodeAt(0))));
    return { sub: String(json.sub ?? ''), email: String(json.email ?? ''), exp: Number(json.exp ?? 0) };
  } catch {
    return { sub: '', email: '', exp: 0 };
  }
}

function sessionFrom(t: { access_token: string; refresh_token: string; expires_at?: number; expires_in?: number }): Session {
  const c = claims(t.access_token);
  const expiresAt = Number(t.expires_at) || c.exp || Math.floor(Date.now() / 1000) + Number(t.expires_in ?? 3600);
  return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt, email: c.email, userId: c.sub };
}

/**
 * Picks up a session (or an error) from an email link's return address, then
 * tidies the address bar so the tokens don't linger in history.
 */
function readReturnFromEmail(): AuthState | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return null;
  const p = new URLSearchParams(hash);
  if (p.get('access_token') && p.get('refresh_token')) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return {
      status: 'signedIn',
      session: sessionFrom({
        access_token: p.get('access_token')!,
        refresh_token: p.get('refresh_token')!,
        expires_at: Number(p.get('expires_at')) || undefined,
        expires_in: Number(p.get('expires_in')) || undefined,
      }),
    };
  }
  if (p.get('error') || p.get('error_code')) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    const expired = /expired/i.test(`${p.get('error_code')} ${p.get('error_description')}`);
    return {
      status: 'signedOut',
      message: expired
        ? 'That sign-in link has expired or was already used. Send yourself a new one.'
        : 'That sign-in link didn’t work. Send yourself a new one.',
    };
  }
  return null;
}

function ensure(): AuthState {
  if (!state) {
    state = readReturnFromEmail() ?? (readStored() ? { status: 'signedIn', session: readStored()! } : { status: 'signedOut' });
    store(state.status === 'signedIn' ? state.session : null);
    // A sign-in link opened in a tab that already has the app open.
    window.addEventListener('hashchange', () => {
      const back = readReturnFromEmail();
      if (back) setState(back);
    });
    window.addEventListener('storage', (e) => {
      // Signed in, renewed or signed out in another tab.
      if (e.key !== SESSION_KEY) return;
      const s = readStored();
      state = s ? { status: 'signedIn', session: s } : { status: 'signedOut' };
      emit();
    });
  }
  return state;
}

export function getAuthState(): AuthState {
  return ensure();
}

export function useAuth(): AuthState | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => ensure(),
    () => null,
  );
}

export function onAuthChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

async function authRequest(path: string, init: { method: string; body?: unknown; token?: string }): Promise<Response> {
  return fetch(`${cloud.url}/auth/v1/${path}`, {
    method: init.method,
    headers: {
      apikey: cloud.key,
      'content-type': 'application/json',
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

async function errorText(res: Response): Promise<string> {
  try {
    const j = await res.json();
    return String(j.msg ?? j.message ?? j.error_description ?? j.error ?? res.statusText);
  } catch {
    return res.statusText;
  }
}

/** Email a sign-in link. Resolves with a message to show if it didn't send. */
export async function sendSignInLink(email: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const back = window.location.origin + (window.location.pathname === '/' ? '/studio' : window.location.pathname);
  let res: Response;
  try {
    res = await authRequest(`otp?redirect_to=${encodeURIComponent(back)}`, {
      method: 'POST',
      body: { email: email.trim(), create_user: false },
    });
  } catch {
    return { ok: false, message: 'Couldn’t reach the sign-in service. Check your internet connection and try again.' };
  }
  if (res.ok) return { ok: true };
  const text = await errorText(res);
  if (res.status === 429 || /rate limit|security purposes/i.test(text)) {
    return { ok: false, message: 'Too many sign-in emails in a short time. Wait a few minutes, then try again.' };
  }
  if (/signups? not allowed|user not found/i.test(text) || res.status === 422) {
    return { ok: false, message: 'That email doesn’t have a login for this studio.' };
  }
  return { ok: false, message: `The link couldn’t be sent (${text}).` };
}

async function renew(old: Session): Promise<Session | null> {
  // Another tab may have renewed already.
  const stored = readStored();
  if (stored && stored.refreshToken !== old.refreshToken && stored.expiresAt - RENEW_EARLY_S > Date.now() / 1000) {
    setState({ status: 'signedIn', session: stored });
    return stored;
  }
  let res: Response;
  try {
    res = await authRequest('token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: old.refreshToken } });
  } catch {
    return null; // Offline: keep the old session and try again later.
  }
  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      setState({ status: 'signedOut', message: 'You’ve been signed out. Send yourself a new sign-in link.' });
    }
    return null;
  }
  const next = sessionFrom(await res.json());
  setState({ status: 'signedIn', session: next });
  return next;
}

/** A current access token, renewed if it's about to expire. Null when signed out. */
export async function getAccessToken(): Promise<string | null> {
  const s = ensure();
  if (s.status !== 'signedIn') return null;
  if (s.session.expiresAt - RENEW_EARLY_S > Date.now() / 1000) return s.session.accessToken;
  renewing ??= renew(s.session).finally(() => {
    renewing = null;
  });
  const next = await renewing;
  return next?.accessToken ?? null;
}

/** Called when the database rejects the token: try one renewal. */
export async function renewAfterRejection(): Promise<string | null> {
  const s = ensure();
  if (s.status !== 'signedIn') return null;
  renewing ??= renew(s.session).finally(() => {
    renewing = null;
  });
  return (await renewing)?.accessToken ?? null;
}

export async function signOut(): Promise<void> {
  const s = ensure();
  if (s.status === 'signedIn') {
    try {
      await authRequest('logout', { method: 'POST', token: s.session.accessToken });
    } catch {
      /* signed out locally either way */
    }
  }
  setState({ status: 'signedOut' });
}
