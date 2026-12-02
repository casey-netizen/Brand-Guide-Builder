/** Test harness entry: mirrors src/app routing using the real page modules. */
import { StrictMode, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
// Bare specifier so the build can swap in a different router (harness vs hosted demo).
import { ParamsContext, navigate, useLocationPath } from 'next/navigation';
import { ToastProvider } from '../../src/components/ui/primitives';
import StudioLayout from '../../src/app/studio/layout';
import StudioPage from '../../src/app/studio/page';
import SettingsPage from '../../src/app/studio/settings/page';
import BrandLayout from '../../src/app/studio/brands/[brandId]/layout';
import OverviewPage from '../../src/app/studio/brands/[brandId]/page';
import BrandDataPage from '../../src/app/studio/brands/[brandId]/brand/page';
import AssetsPage from '../../src/app/studio/brands/[brandId]/assets/page';
import EditorPage from '../../src/app/studio/brands/[brandId]/editor/page';
import PreviewPage from '../../src/app/studio/brands/[brandId]/preview/page';
import GuidePage from '../../src/app/b/[slug]/page';
import BiteGuidePage from '../../src/app/b/[slug]/bite/page';
import BiteEditorPage from '../../src/app/studio/brands/[brandId]/bite/page';

const BRAND_PAGES: Record<string, () => ReactNode> = {
  '': () => <OverviewPage />,
  brand: () => <BrandDataPage />,
  assets: () => <AssetsPage />,
  editor: () => <EditorPage />,
  bite: () => <BiteEditorPage />,
  preview: () => <PreviewPage />,
};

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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <Router />
    </ToastProvider>
  </StrictMode>,
);
