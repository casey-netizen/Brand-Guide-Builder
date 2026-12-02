'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Loading } from '@/components/ui/primitives';
import { assetUrl, isPreviewable } from '@/lib/assets';
import { useBrandBundle } from '@/lib/store/hooks';
import type { BrandBundle } from '@/lib/store/selectors';
import { IS_CLOUD, useSaveState } from '@/lib/store/store';
import { cx } from '@/lib/utils';

const BundleContext = createContext<BrandBundle | null>(null);

/** The brand currently open in the workspace. Only valid inside <BrandWorkspace>. */
export function useWorkspaceBundle(): BrandBundle {
  const b = useContext(BundleContext);
  if (!b) throw new Error('useWorkspaceBundle must be used inside BrandWorkspace');
  return b;
}

export function BrandWorkspace({ brandId, children }: { brandId: string; children: ReactNode }) {
  const state = useBrandBundle(brandId);
  const pathname = usePathname() ?? '';
  const headRef = useRef<HTMLElement>(null);
  const ready = state.status === 'ready';
  useEffect(() => {
    // Full-height screens (editor, preview) size themselves below this header.
    const el = headRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--ws-head-h', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ready]);

  if (state.status === 'loading') return <Loading label="Loading brand" />;
  if (state.status === 'missing') {
    return (
      <div className="page">
        <div className="empty">
          <h1 className="display display--lg">Brand not found</h1>
          <p>It may have been deleted, or it was created in a different browser.</p>
          <Link className="btn" href="/studio">
            <Icon name="left" /> Back to brands
          </Link>
        </div>
      </div>
    );
  }

  const { brand, assets } = state.bundle;
  const base = `/studio/brands/${brand.id}`;
  const thumb = assets.find((a) => a.id === brand.thumbnailAssetId && isPreviewable(a));
  const tabs = [
    { href: base, label: 'Overview' },
    { href: `${base}/brand`, label: 'Brand Data' },
    { href: `${base}/assets`, label: 'Assets' },
    { href: `${base}/bite`, label: 'Bite Guide' },
    { href: `${base}/editor`, label: 'Brand Guide' },
    { href: `${base}/preview`, label: 'Preview' },
  ];

  return (
    <BundleContext.Provider value={state.bundle}>
      <header className="ws-head" ref={headRef}>
        <div className="ws-head__top">
          <div className="ws-head__title">
            <Link href="/studio" className="ws-head__crumb">
              Brands /
            </Link>
            {thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="ws-head__thumb" src={assetUrl(thumb)} alt="" />
            ) : null}
            <h1 className="ws-head__name">{brand.name}</h1>
            <span className="badge badge--draft badge--dot">Draft</span>
            {brand.isDemo ? <span className="badge badge--demo">Demo content</span> : null}
          </div>
          <div className="ws-head__actions">
            <SaveIndicator />
            <Link className="btn btn--sm" href={`/b/${brand.slug}`} target="_blank" rel="noreferrer">
              Client view <Icon name="external" />
            </Link>
          </div>
        </div>
        <nav className="ws-tabs" aria-label="Brand workspace">
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="ws-tab"
              aria-current={pathname === t.href ? 'page' : undefined}
            >
              {t.label}
            </Link>
          ))}
          <span className="ws-tab ws-tab--disabled" aria-disabled="true" title="Coming in Phase 4">
            Publishing &amp; Sharing <span className="badge badge--soon">Phase 4</span>
          </span>
        </nav>
      </header>
      {children}
    </BundleContext.Provider>
  );
}

export function SaveIndicator() {
  const s = useSaveState();
  const label =
    s.status === 'pending' ? 'Saving…' : s.status === 'error' ? s.message : s.savedAt ? (IS_CLOUD ? 'Saved' : 'Saved in this browser') : 'Sample data';
  return (
    <span
      className={cx('save', s.status === 'pending' && 'save--pending', s.status === 'error' && 'save--error')}
      role="status"
      aria-live="polite"
      data-testid="save-indicator"
    >
      <span className="save__dot" />
      {label}
    </span>
  );
}
