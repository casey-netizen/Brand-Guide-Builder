/**
 * Entry point for the live site and the browser tests: the same routes as
 * src/app, using the real page components, behind the sign-in screen.
 */
import { StrictMode, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ParamsContext, navigate, useLocationPath } from './router';
import { ToastProvider } from '../components/ui/primitives';
import { AuthGate } from '../components/auth/AuthGate';
import StudioLayout from '../app/studio/layout';
import StudioPage from '../app/studio/page';
import SettingsPage from '../app/studio/settings/page';
import BrandLayout from '../app/studio/brands/[brandId]/layout';
import OverviewPage from '../app/studio/brands/[brandId]/page';
import BrandDataPage from '../app/studio/brands/[brandId]/brand/page';
import AssetsPage from '../app/studio/brands/[brandId]/assets/page';
import EditorPage from '../app/studio/brands/[brandId]/editor/page';
import PreviewPage from '../app/studio/brands/[brandId]/preview/page';
import GuidePage from '../app/b/[slug]/page';
import BiteGuidePage from '../app/b/[slug]/bite/page';
import BiteEditorPage from '../app/studio/brands/[brandId]/bite/page';
import SharePage from '../app/studio/brands/[brandId]/share/page';
import { PublishedGuidePage } from '../components/guide/PublishedGuidePage';
import { RESERVED_LINK_NAMES } from '../lib/site';

const BRAND_PAGES: Record<string, () => ReactNode> = {
  '': () => <OverviewPage />,
  brand: () => <BrandDataPage />,
  assets: () => <AssetsPage />,
  editor: () => <EditorPage />,
  bite: () => <BiteEditorPage />,
  preview: () => <PreviewPage />,
  share: () => <SharePage />,
};

/** A published guide at the client's own link: /<brand-name> or /<brand-name>/bite. No sign-in. */
function publishedRoute(path: string): { slug: string; kind: 'brand' | 'bite' } | null {
  const m = path.match(/^\/([a-z0-9][a-z0-9-]*)(\/bite)?\/?$/);
  if (!m || RESERVED_LINK_NAMES.has(m[1])) return null;
  return { slug: m[1], kind: m[2] ? 'bite' : 'brand' };
}

function Router() {
  const path = useLocationPath();
  useEffect(() => {
    if (path === '/') navigate('/studio', true);
  }, [path]);

  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/b\/([^/]+)\/bite\/?$/))) {
    return (
      <ParamsContext.Provider value={{ slug: decodeURIComponent(m[1]) }}>
        <BiteGuidePage />
      </ParamsContext.Provider>
    );
  }
  if ((m = path.match(/^\/b\/([^/]+)\/?$/))) {
    return (
      <ParamsContext.Provider value={{ slug: decodeURIComponent(m[1]) }}>
        <GuidePage />
      </ParamsContext.Provider>
    );
  }
  if (path === '/studio' || path === '/studio/') return <StudioLayout><StudioPage /></StudioLayout>;
  if (path === '/studio/settings') return <StudioLayout><SettingsPage /></StudioLayout>;
  if ((m = path.match(/^\/studio\/brands\/([^/]+)(?:\/([^/]+))?\/?$/)) && BRAND_PAGES[m[2] ?? '']) {
    return (
      <ParamsContext.Provider value={{ brandId: m[1] }}>
        <StudioLayout>
          <BrandLayout>{BRAND_PAGES[m[2] ?? '']()}</BrandLayout>
        </StudioLayout>
      </ParamsContext.Provider>
    );
  }
  return <p>Not found: {path}</p>;
}

const published = publishedRoute(location.pathname);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      {published ? (
        <PublishedGuidePage slug={published.slug} kind={published.kind} />
      ) : (
        <AuthGate>
          <Router />
        </AuthGate>
      )}
    </ToastProvider>
  </StrictMode>,
);
