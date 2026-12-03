'use client';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { assetUrl, isPreviewable } from '@/lib/assets';
import { useGoogleFonts, useUploadedFonts } from '@/lib/fonts';
import type { ContentBlock, GuideSection } from '@/lib/model/types';
import type { BrandBundle } from '@/lib/store/selectors';
import { cx, isDark } from '@/lib/utils';
import { Block, type RenderMode } from './blocks';
import { guideVars, sectionBackground, sectionVars } from './theme';
import { sectionLabel } from './section-label';
import { BITE_THEME, BRAND_BITE_TYPES, NOTE_LABELS, noteText } from '@/lib/model/studio-defaults';
import { guideNoteTopics } from './blocks';

/** Blocks that need the full width of a multi-column layout. */
const WIDE: ContentBlock['kind'][] = ['palette', 'typography', 'logos', 'gallery', 'assetLibrary', 'usage', 'icons', 'logoRules', 'colorPairings', 'typeScale'];
const besideAt = (blocks: ContentBlock[], i: number) => {
  const b = blocks[i];
  return !!b && b.kind === 'heading' && !!b.data.beside;
};
const isWide = (b: ContentBlock) =>
  b.fullWidth === true || WIDE.includes(b.kind) || (b.kind === 'strategy' && b.data.field === 'pillars');

export function sectionAnchor(section: GuideSection): string {
  return `section-${section.id}`;
}

/** Latest save across the brand data and the guide layout, e.g. "November 29, 2026". */
/** The studio's name, linked to its website when one is set in Settings. */
function StudioCredit({ bundle }: { bundle: BrandBundle }) {
  if (!bundle.studioWebsite) return <>{bundle.studioName}</>;
  return (
    <a className="g-credit" href={bundle.studioWebsite} target="_blank" rel="noopener">
      {bundle.studioName}
    </a>
  );
}

export function lastSavedDate(bundle: BrandBundle): string {
  const latest = [bundle.brand.updatedAt, bundle.guide.updatedAt].filter(Boolean).sort().pop();
  const d = latest ? new Date(latest) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function LastUpdated({ bundle }: { bundle: BrandBundle }) {
  const date = lastSavedDate(bundle);
  if (!date) return null;
  return (
    <p className="g-updated" data-testid="last-updated">
      Last updated on <time dateTime={bundle.brand.updatedAt}>{date}</time>
    </p>
  );
}

export function SectionView({
  section,
  bundle,
  mode,
  isFirst,
}: {
  section: GuideSection;
  bundle: BrandBundle;
  mode: RenderMode;
  isFirst: boolean;
}) {
  const blocks = bundle.blocksBySection.get(section.id) ?? [];
  const level: 1 | 2 = isFirst && section.type === 'cover' ? 1 : 2;
  // The section's first heading (or library title) carries the section title as its eyebrow.
  const lead = blocks.find((b) => b.kind === 'heading' || b.kind === 'assetLibrary');
  const leadShows = lead ? (lead.kind === 'heading' ? lead.data.showEyebrow !== false : lead.kind === 'assetLibrary' && lead.data.showEyebrow !== false) : false;
  const render = (b: ContentBlock) => (
    <Block key={b.id} block={b} bundle={bundle} mode={mode} headingLevel={level} eyebrow={b === lead && leadShows ? section.title : undefined} />
  );
  const bg = section.style.background;
  const bgAsset = bg.kind === 'image' ? bundle.assets.find((a) => a.id === bg.assetId) : undefined;

  let body: ReactNode;
  const layout = section.layout;
  const isBite = bundle.guide.kind === 'bite';
  // A section with a collage puts its text on the left and the collage on the right half, edge to edge.
  // On the Bite Guide's Contents page, the photo fills the right half the same way.
  const collage =
    blocks.find((b) => b.kind === 'collage') ??
    (isBite && section.type === 'contents' ? blocks.find((b) => b.kind === 'image' && !!b.data.assetId) : undefined);
  if (collage) {
    body = (
      <div className="g-collage-layout">
        <div className="g-stack g-collage-layout__text">{blocks.filter((b) => b !== collage).map(render)}</div>
        <div className="g-collage-layout__media">{render(collage)}</div>
      </div>
    );
  } else if (layout === 'two-column' || layout === 'grid') {
    body = (
      <div className="g-cols" style={{ '--cols': layout === 'grid' ? 3 : 2 } as CSSProperties}>
        {blocks.map((b, i) => (
          <div
            key={b.id}
            className={cx(
              // A heading set "beside" shares its row with the next block, which takes the remaining columns.
              // Bite Guides always stack the heading, with its description underneath, so every page lines up.
              isBite && besideAt(blocks, i - 1)
                ? 'g-span-all'
                : besideAt(blocks, i - 1)
                  ? 'g-span-rest'
                  : (i === 0 && b.kind === 'heading' && (isBite || !b.data.beside)) || isWide(b)
                    ? 'g-span-all'
                    : undefined,
            )}
          >
            {render(b)}
          </div>
        ))}
      </div>
    );
  } else if ((layout === 'image-text' || layout === 'text-image') && blocks.some((b) => b.kind === 'image')) {
    const media = blocks.find((b) => b.kind === 'image')!;
    body = (
      <div className="g-split" data-media={layout === 'image-text' ? 'left' : 'right'}>
        <div className="g-split__media">{render(media)}</div>
        <div className="g-stack">{blocks.filter((b) => b !== media).map(render)}</div>
      </div>
    );
  } else {
    body = <div className="g-stack">{blocks.map(render)}</div>;
  }

  // The welcome section opens with an automatic "Last updated" line (the last saved date).
  if (section.type === 'cover') {
    body = (
      <>
        <LastUpdated bundle={bundle} />
        {body}
      </>
    );
  }

  if (!blocks.length && mode === 'canvas') {
    body = <div className="g-placeholder">This section is empty — add a block in the inspector.</div>;
  }

  return (
    <section
      id={sectionAnchor(section)}
      className="g-section"
      data-type={section.type}
      data-collage={collage ? 'true' : undefined}
      data-layout={section.layout}
      data-spacing={section.style.spacing}
      data-align={section.style.align}
      data-has-bg={bg.kind !== 'none'}
      data-print-with-previous={section.printWithPrevious && section.type !== 'cover' && section.type !== 'biteCover' ? (section.printWithPrevious === 'beside' ? 'beside' : 'true') : undefined}
      aria-label={section.title}
      style={sectionVars(section, bundle)}
    >
      {bgAsset ? (
        <div
          className="g-section__bgimg"
          style={{ backgroundImage: `url("${assetUrl(bgAsset)}")`, '--overlay': bg.kind === 'image' ? bg.overlay : 0.4 } as CSSProperties}
          aria-hidden
        />
      ) : null}
      <div className="g-section__inner">{body}</div>
    </section>
  );
}

/** The themed container. Everything inside follows the brand's colors and fonts. */
export function GuideTheme({
  bundle,
  mode,
  children,
  className,
}: {
  bundle: BrandBundle;
  mode: RenderMode;
  children: ReactNode;
  className?: string;
}) {
  useGoogleFonts(bundle.typefaces);
  useUploadedFonts(bundle.typefaces);
  const kind = bundle.guide.kind ?? 'brand';
  useEffect(() => {
    // Images load as they scroll into view. A moment after the guide opens, load the rest in the
    // background too, so printing straight from the browser (⌘P) never leaves empty frames.
    const t = window.setTimeout(() => {
      document.querySelectorAll<HTMLImageElement>('.guide img[loading="lazy"]').forEach((img) => (img.loading = 'eager'));
    }, 2500);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    // Bite Guides use the studio's look; load its (stand-in) fonts once.
    if (kind !== 'bite' || document.querySelector('link[data-bite-fonts]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = BITE_THEME.googleFonts;
    link.dataset.biteFonts = '';
    document.head.appendChild(link);
  }, [kind]);
  return (
    <div className={cx('guide', className)} data-mode={mode} data-kind={kind} data-orient={printOrientation(bundle)} style={guideVars(bundle)}>
      {children}
    </div>
  );
}

/* ------------------------------ Client guide ------------------------------ */

/**
 * Which section the reader is on.
 * - While scrolling: the last section whose top has passed a line near the top of the screen.
 * - After clicking a nav link: that link stays active until the reader scrolls on their own
 *   (sections near the end may never reach the top, so we don't second-guess the click).
 */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0] ?? '');
  const pinned = useRef<string | null>(null);
  const key = ids.join('|');

  useEffect(() => {
    if (!ids.length) return;
    let frame = 0;
    const compute = () => {
      if (pinned.current) return;
      const line = Math.min(window.innerHeight * 0.3, 220);
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= line) current = id;
        else break;
      }
      // At the very bottom, the last section is the one being read.
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2 && window.scrollY > 0) current = ids[ids.length - 1];
      setActive(current);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(compute);
    };
    // Any scrolling the reader does themselves releases a clicked link.
    const release = () => {
      if (pinned.current) {
        pinned.current = null;
        onScroll();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('wheel', release, { passive: true });
    window.addEventListener('touchmove', release, { passive: true });
    window.addEventListener('keydown', release);
    compute();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('wheel', release);
      window.removeEventListener('touchmove', release);
      window.removeEventListener('keydown', release);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const pin = (id: string) => {
    pinned.current = id;
    setActive(id);
  };
  return [active, pin] as const;
}

/**
 * "The Whys": every explanation used in the guide, on one page.
 * Only printed (the PDF); on screen each note opens in place instead.
 */
/**
 * PDF pages: each section prints on its own landscape letter pages, with the brand and
 * section name bottom-left and the page number bottom-right (repeated if a section runs long).
 * Uses CSS named pages, which Chrome and Edge support when saving as PDF.
 */
function PrintPages({ bundle, sections }: { bundle: BrandBundle; sections: GuideSection[] }) {
  const font = bundle.guide.kind === 'bite' ? BITE_THEME.bodyFont : String(guideVars(bundle)['--g-body-font'] ?? 'sans-serif');
  const size = printOrientation(bundle) === 'portrait' ? '8.5in 11in' : '11in 8.5in';
  const css = (text: string) => JSON.stringify(text).replace(/</g, '\\3C ');
  const isCover = (s: GuideSection) => s.type === 'cover' || s.type === 'biteCover';

  // Sections set to "keep on the previous page" share that page (and its footer label).
  const groups: GuideSection[][] = [];
  sections.forEach((s, i) => {
    const prev = sections[i - 1];
    if (i > 0 && s.printWithPrevious && !isCover(s) && prev && !isCover(prev)) groups[groups.length - 1].push(s);
    else groups.push([s]);
  });

  const rules = groups.flatMap((group, i) => {
    const first = group[0];
    const name = `p${i}`;
    const bg = sectionBackground(first, bundle);
    const ink = isDark(bg) ? 'rgba(255,255,255,0.72)' : 'rgba(22,19,61,0.6)';
    // Pages whose artwork runs to the top edge keep only the footer margin. Every other page gets a
    // top margin too, so content continued onto a second page doesn't touch the edge.
    const topEdge = ['competitors', 'direction', 'contents', 'intro', 'closing'].includes(first.type);
    const margin = topEdge ? '0 0 0.45in 0' : '0.4in 0 0.45in 0';
    const box = (text: string) => `content: ${text}; font-family: ${font}; font-size: 8pt; color: ${ink}; padding: 0 0.5in;`;
    const label = group.map((s) => sectionLabel(s, bundle)).join(' & ');
    return [
      ...group.map((s) => `#${sectionAnchor(s)} { page: ${name}; }`),
      // Covers, the Bite intro and the closing (back) page run edge to edge, with no footer.
      isCover(first) || first.type === 'closing' || first.type === 'intro'
        ? `@page ${name} { size: ${size}; margin: 0; background: ${bg}; }`
        : `@page ${name} { size: ${size}; margin: ${margin}; background: ${bg}; @bottom-left { ${box(css(`${bundle.brand.name}  ·  ${label}`))} } @bottom-right { ${box('counter(page)')} } }`,
    ];
  });
  rules.unshift(`@page { size: ${size}; }`);
  rules.push(
    `.g-whys { page: whys; }`,
    `@page whys { size: ${size}; margin: 0.4in 0 0.45in 0; @bottom-left { content: ${css(`${bundle.brand.name}  ·  The Whys`)}; font-family: ${font}; font-size: 8pt; color: rgba(22,19,61,0.6); padding: 0 0.5in; } @bottom-right { content: counter(page); font-family: ${font}; font-size: 8pt; color: rgba(22,19,61,0.6); padding: 0 0.5in; } }`,
  );
  return <style media="print">{rules.join('\n')}</style>;
}

/** Sections set to sit "beside previous" are paired with the section before them (never a cover). */
function printPairs(sections: GuideSection[]): GuideSection[][] {
  const out: GuideSection[][] = [];
  const cover = (s: GuideSection) => s.type === 'cover' || s.type === 'biteCover';
  sections.forEach((s, i) => {
    const prev = out[out.length - 1];
    if (i > 0 && s.printWithPrevious === 'beside' && !cover(s) && prev?.length === 1 && !cover(prev[0])) prev.push(s);
    else out.push([s]);
  });
  return out;
}

/** PDF orientation: the guide's setting, landscape unless set to portrait. */
export function printOrientation(bundle: BrandBundle): 'landscape' | 'portrait' {
  return bundle.guide.theme.printOrientation === 'portrait' ? 'portrait' : 'landscape';
}

function WhysPage({ bundle }: { bundle: BrandBundle }) {
  const topics = guideNoteTopics(bundle);
  if (!topics.length) return null;
  return (
    <section className="g-section g-whys" data-print-only data-layout="single" data-spacing="comfortable" data-align="left" aria-label="The Whys">
      <div className="g-section__inner">
        <p className="g-eyebrow">The Whys</p>
        <h2 className="g-heading" data-size="large">
          Why your guide works the way it does
        </h2>
        <dl className="g-whys__list">
          {topics.map((t) => (
            <div key={t}>
              <dt>{NOTE_LABELS[t]}</dt>
              <dd>{noteText(bundle.studio, t)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/**
 * The guide as clients see it. `pdfHref` adds a "Download PDF" button to the menu
 * (the published guide's own address with ?print=1).
 */
export function GuideDocument({ bundle, pdfHref }: { bundle: BrandBundle; pdfHref?: string }) {
  const { brand, guide, sections, assets } = bundle;
  // The Bite Guide's Contents page is for the PDF; on screen the menu does its job (see guide.css).
  const menuSections = sections.filter((s) => !(guide.kind === 'bite' && s.type === 'contents'));
  const ids = sections.map(sectionAnchor);
  const [active, pinActive] = useActiveSection(ids);
  const [menuOpen, setMenuOpen] = useState(false);
  const logo = assets.find((a) => a.id === brand.thumbnailAssetId && isPreviewable(a));
  const sidebar = guide.theme.nav === 'sidebar';
  const rootRef = useRef<HTMLDivElement>(null);

  // Content renders in the browser, so jump to a #section link once it exists.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, []);

  const go = (id: string) => (e: MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    pinActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
  };

  // Sections that belong to a "Your Brand Bite" chapter: the foundation pieces right after it.
  const inChapter = new Set<string>();
  sections.forEach((s, i) => {
    if (s.type !== 'chapter') return;
    for (let j = i + 1; j < sections.length && BRAND_BITE_TYPES.has(sections[j].type); j++) inChapter.add(sections[j].id);
  });
  const links = (
    <ul className="g-nav__list">
      {menuSections.map((s) => {
        const id = sectionAnchor(s);
        return (
          <li key={s.id} data-chapter={s.type === 'chapter' || undefined} data-sub={inChapter.has(s.id) || undefined}>
            <a className="g-nav__link" href={`#${id}`} aria-current={active === id} onClick={go(id)}>
              {sectionLabel(s, bundle)}
            </a>
          </li>
        );
      })}
    </ul>
  );
  const download = pdfHref ? (
    <a className="g-nav__download" href={pdfHref} target="_blank" rel="noopener" data-testid="guide-download-pdf">
      <Icon name="download" /> Download PDF
    </a>
  ) : null;
  const brandLockup = (
    <a className="g-nav__brand" href={`#${ids[0] ?? ''}`} onClick={ids[0] ? go(ids[0]) : undefined}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="g-nav__logo" src={assetUrl(logo)} alt="" />
      ) : null}
      <span className="g-nav__title">
        {brand.name}
        <small>{guide.kind === 'bite' ? 'Bite Guide' : 'Brand guidelines'}</small>
      </span>
    </a>
  );

  return (
    <GuideTheme bundle={bundle} mode="client">
      <div className={cx('g-frame', sidebar && 'g-frame--sidebar')} ref={rootRef}>
        {sidebar ? (
          <nav className="g-nav" aria-label="Guide sections">
            {brandLockup}
            {links}
            <div className="g-nav__foot">
              {download}
              <p>
                Prepared by <StudioCredit bundle={bundle} />
              </p>
            </div>
          </nav>
        ) : null}
        <header className="g-topbar">
          {brandLockup}
          <nav className="g-topbar__links" aria-label="Guide sections">
            {menuSections.map((s) => {
              const id = sectionAnchor(s);
              return (
                <a key={s.id} className="g-nav__link" href={`#${id}`} aria-current={active === id} onClick={go(id)}>
                  {sectionLabel(s, bundle)}
                </a>
              );
            })}
          </nav>
          <button
            type="button"
            className="g-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="guide-mobile-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} /> Sections
          </button>
          <div id="guide-mobile-menu" className="g-mobile-menu" data-open={menuOpen}>
            <nav aria-label="Guide sections (menu)">{links}</nav>
            {download}
          </div>
        </header>
        <main style={{ minWidth: 0 }}>
          {sections.length === 0 ? (
            <section className="g-section" data-spacing="spacious" data-layout="single" data-align="center">
              <div className="g-section__inner">
                <p className="g-text">This guide doesn’t have any sections yet.</p>
              </div>
            </section>
          ) : (
            printPairs(sections).map((pair) =>
              pair.length === 2 ? (
                // Two sections side by side on one PDF page. On screen the wrapper disappears (display: contents).
                <div key={pair[1].id} className="g-print-pair">
                  {pair.map((s) => (
                    <SectionView key={s.id} section={s} bundle={bundle} mode="client" isFirst={s === sections[0]} />
                  ))}
                </div>
              ) : (
                <SectionView key={pair[0].id} section={pair[0]} bundle={bundle} mode="client" isFirst={pair[0] === sections[0]} />
              ),
            )
          )}
          <WhysPage bundle={bundle} />
          <PrintPages bundle={bundle} sections={sections} />
          <footer className="g-footer">
            <span>
              © {new Date().getFullYear()} {brand.name}. For approved use only.
            </span>
            <span>
              Brand guide by <StudioCredit bundle={bundle} />
            </span>
          </footer>
        </main>
      </div>
    </GuideTheme>
  );
}
