'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loading } from '@/components/ui/primitives';
import { GuideFrame } from '@/components/auth/AuthGate';
import { STUDIO_LOGO } from '@/lib/site';
import { loadPublished, unlockPublished, type PublishedResult } from '@/lib/cloud/publish';
import { setPublishedLink } from '@/lib/cloud/files';
import { GuideDocument } from './GuideView';
import { usePrintOnOpen } from './ClientGuidePage';
import type { GuideKind } from '@/lib/model/types';

/**
 * A published guide at the client's own link (/<brand-name> or /<brand-name>/bite).
 * No sign-in: it shows the version you last published, after a password if you set one.
 */
export function PublishedGuidePage({ slug, kind }: { slug: string; kind: GuideKind }) {
  const [result, setResult] = useState<PublishedResult | null>(null);
  const load = useCallback(async () => {
    const preview = new URLSearchParams(location.search).has('preview');
    setResult(await loadPublished(slug, kind, preview));
  }, [slug, kind]);

  useEffect(() => {
    setPublishedLink(`${slug}/${kind}`);
    void load();
    return () => setPublishedLink(null);
  }, [load, slug, kind]);

  useEffect(() => {
    if (result?.status === 'ok') document.title = `${result.bundle.brand.name} — ${kind === 'bite' ? 'Bite Guide' : 'Brand Guidelines'}`;
  }, [result, kind]);
  usePrintOnOpen(result?.status === 'ok');

  if (!result) return <Loading label="Loading guide" />;
  if (result.status === 'ok') return <GuideDocument bundle={result.bundle} pdfHref={`${location.pathname}?print=1`} />;
  if (result.status === 'password') return <Unlock slug={slug} kind={kind} title={result.title} onUnlocked={load} />;
  return (
    <GuideFrame byline={byline(kind)} title={result.status === 'not-found' ? 'This guide isn’t available' : 'Couldn’t open this guide'}>
      <p className="auth__text" data-testid="guide-unavailable">
        {result.status === 'not-found'
          ? 'Check the link, or ask your studio contact for the current one.'
          : 'Check your connection and try again in a moment.'}
      </p>
    </GuideFrame>
  );
}

const byline = (kind: GuideKind) => (kind === 'bite' ? 'Bite Guide By' : 'Brand Guide By');

function Unlock({ slug, kind, title, onUnlocked }: { slug: string; kind: GuideKind; title: string; onUnlocked: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <GuideFrame byline={byline(kind)} title={title || 'This guide is private'}>
      <p className="auth__text">Enter the password you were given. This device will remember it for 30 days.</p>
      <form
        className="auth__form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!password || busy) return;
          setBusy(true);
          setError(null);
          const res = await unlockPublished(slug, kind, password);
          if (res.ok) await onUnlocked();
          else setError(res.message);
          setBusy(false);
        }}
      >
        <label className="field">
          <span className="field__label">Password</span>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error ? true : undefined}
            data-testid="guide-password"
            autoFocus
          />
        </label>
        {error ? (
          <p className="field__error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn--primary auth__submit" type="submit" disabled={!password || busy} data-testid="guide-unlock">
          {busy ? 'Checking…' : 'Open the guide'}
        </button>
      </form>
      <p className="auth__small">
        Forgot the password?{' '}
        <a href={`mailto:${STUDIO_LOGO.email}?subject=${encodeURIComponent(`Password for ${title || 'my guide'}`)}`} data-testid="forgot-password">
          Email {STUDIO_LOGO.name}
        </a>
      </p>
    </GuideFrame>
  );
}
