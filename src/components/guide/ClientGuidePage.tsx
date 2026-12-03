'use client';
import { useEffect, useMemo, useState } from 'react';
import { Loading } from '@/components/ui/primitives';
import { findBrandBySlug, getBrandBundle, toClientBundle } from '@/lib/store/selectors';
import { isFramed, wantsPrint } from '@/lib/platform';
import { IS_CLOUD, useDatabase } from '@/lib/store/store';
import { GuideDocument } from './GuideView';
import type { GuideKind } from '@/lib/model/types';

/**
 * PDF export: opening a guide with ?print=1 lays it out for paper and opens the
 * browser's print dialog, where "Save as PDF" produces the file. Waits for fonts
 * and images first so nothing prints blank.
 */
export function usePrintOnOpen(ready: boolean) {
  useEffect(() => {
    if (!ready || !wantsPrint()) return;
    document.documentElement.dataset.print = 'true';
    let cancelled = false;
    (async () => {
      // Lazy images won't load off-screen on their own; load everything before printing.
      document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => (img.loading = 'eager'));
      await document.fonts?.ready;
      await Promise.all(
        Array.from(document.images)
          .filter((img) => !img.complete)
          .map(
            (img) =>
              new Promise((done) => {
                img.addEventListener('load', done, { once: true });
                img.addEventListener('error', done, { once: true });
              }),
          ),
      );
      await new Promise((r) => setTimeout(r, 400));
      if (!cancelled) window.print();
    })();
    return () => {
      cancelled = true;
    };
  }, [ready]);
}

/**
 * Client-facing guide at /b/[slug].
 *
 * Phase 1 renders the draft saved in *this* browser, so it is a preview, not a
 * shareable page. Phase 4 swaps this for a server-rendered published snapshot
 * behind an unguessable token and optional password.
 */
export function ClientGuidePage({ slug, kind = 'brand' }: { slug: string; kind?: GuideKind }) {
  const db = useDatabase();
  const [framed, setFramed] = useState(false);
  useEffect(() => setFramed(isFramed()), []);

  const bundle = useMemo(() => {
    if (!db) return null;
    const brand = findBrandBySlug(db, slug);
    const full = brand ? getBrandBundle(db, brand.id, kind) : null;
    return full ? toClientBundle(full) : null;
  }, [db, slug, kind]);

  useEffect(() => {
    if (bundle) document.title = `${bundle.brand.name} — ${kind === 'bite' ? 'Bite Guide' : 'Brand Guidelines'}`;
  }, [bundle, kind]);
  usePrintOnOpen(!!bundle);

  if (!db) return <Loading label="Loading guide" />;
  if (!bundle) {
    return (
      <div className="loading" style={{ textAlign: 'center' }}>
        <div>
          <h1 className="display display--lg">Guide not found</h1>
          <p className="muted" style={{ marginTop: 12 }}>
            Check the link, or ask your {db.studios[0]?.name || 'studio'} contact for a new one.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {framed ? null : (
        <div className="g-notice" role="note">
          <strong>Studio preview</strong>
          <span>{IS_CLOUD ? 'Showing your saved draft, not the published guide. Share guides from Publishing & Sharing.' : 'Showing the draft saved in this browser.'}</span>
          <button type="button" className="g-notice__btn" onClick={() => window.print()}>
            Save as PDF
          </button>
          {bundle.brand.isDemo ? <span>Demo content — not approved brand guidelines.</span> : null}
        </div>
      )}
      <GuideDocument bundle={bundle} />
    </>
  );
}
