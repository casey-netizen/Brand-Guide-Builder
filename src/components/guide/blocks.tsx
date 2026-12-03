'use client';
import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useCopy } from '@/components/ui/primitives';
import { AssetLibraryBlock, GalleryBlock, IconsBlock, ImageBlock, LogosBlock } from './asset-blocks';
import { fontStack, styleName } from '@/lib/fonts';
import {
  LIST_STRATEGY_FIELDS,
  STRATEGY_LABELS,
  type BlockOf,
  type BrandColor,
  type BrandTypeface,
  type ContentBlock,
} from '@/lib/model/types';
import type { BrandBundle } from '@/lib/store/selectors';
import { richTextToPlain } from '@/lib/richtext';
import { inkFor, rgbString, toLines } from '@/lib/utils';
import { RichText } from './RichText';
import { safeFileName, useZipDownload } from '@/lib/downloads';
import { storedFileUrl } from '@/lib/cloud/files';
import { ColorPairingsBlock, LogoRulesBlock, TypeScaleBlock } from './rule-blocks';
import { BiteCoverBlock, CardsBlock, ContentsBlock, PackagesBlock, StudioPageBlock, TableBlock } from './bite-blocks';
import { CollageBlock, CompareBlock } from './collage-blocks';
import { NOTE_LABELS, noteText } from '@/lib/model/studio-defaults';
import type { NoteTopic } from '@/lib/model/types';

export type RenderMode = 'client' | 'canvas';

interface BlockProps<K extends ContentBlock['kind']> {
  block: BlockOf<K>;
  bundle: BrandBundle;
  mode: RenderMode;
}

/** Shown only in the editor when a block has nothing to display yet. */
function Placeholder({ mode, children }: { mode: RenderMode; children: ReactNode }) {
  return mode === 'canvas' ? <div className="g-placeholder">{children}</div> : null;
}

/* ------------------------------------------------------------------------ */

export function Block({
  block,
  bundle,
  mode,
  headingLevel,
  eyebrow,
}: {
  block: ContentBlock;
  bundle: BrandBundle;
  mode: RenderMode;
  headingLevel: 1 | 2;
  /** The section title, when this block should show it as an eyebrow. */
  eyebrow?: string;
}) {
  const content = renderBlock(block, bundle, mode, headingLevel, eyebrow);
  const topic = noteTopicFor(block, bundle);
  if (!topic || bundle.guide.theme.showNotes === false) return content;
  return (
    <>
      {content}
      <WhyNote topic={topic} bundle={bundle} />
    </>
  );
}

function renderBlock(block: ContentBlock, bundle: BrandBundle, mode: RenderMode, headingLevel: 1 | 2, eyebrow?: string) {
  switch (block.kind) {
    case 'heading':
      return <HeadingBlock block={block} bundle={bundle} mode={mode} level={headingLevel} eyebrow={eyebrow} />;
    case 'text':
      return <TextBlock block={block} bundle={bundle} mode={mode} />;
    case 'strategy':
      return <StrategyBlock block={block} bundle={bundle} mode={mode} />;
    case 'image':
      return <ImageBlock block={block} bundle={bundle} mode={mode} />;
    case 'logos':
      return <LogosBlock block={block} bundle={bundle} mode={mode} />;
    case 'palette':
      return <PaletteBlock block={block} bundle={bundle} mode={mode} />;
    case 'typography':
      return <TypographyBlock block={block} bundle={bundle} mode={mode} />;
    case 'usage':
      return <UsageBlock block={block} bundle={bundle} mode={mode} />;
    case 'gallery':
      return <GalleryBlock block={block} bundle={bundle} mode={mode} />;
    case 'assetLibrary':
      return <AssetLibraryBlock block={block} bundle={bundle} mode={mode} eyebrow={eyebrow} />;
    case 'icons':
      return <IconsBlock block={block} bundle={bundle} mode={mode} />;
    case 'logoRules':
      return <LogoRulesBlock block={block} bundle={bundle} mode={mode} />;
    case 'colorPairings':
      return <ColorPairingsBlock block={block} bundle={bundle} mode={mode} />;
    case 'typeScale':
      return <TypeScaleBlock block={block} bundle={bundle} mode={mode} />;
    case 'cards':
      return <CardsBlock block={block} bundle={bundle} mode={mode} />;
    case 'table':
      return <TableBlock block={block} bundle={bundle} mode={mode} />;
    case 'biteCover':
      return <BiteCoverBlock block={block} bundle={bundle} mode={mode} />;
    case 'studioPage':
      return <StudioPageBlock block={block} bundle={bundle} mode={mode} />;
    case 'contents':
      return <ContentsBlock block={block} bundle={bundle} mode={mode} />;
    case 'packages':
      return <PackagesBlock block={block} bundle={bundle} mode={mode} />;
    case 'collage':
      return <CollageBlock block={block} bundle={bundle} mode={mode} />;
    case 'compare':
      return <CompareBlock block={block} bundle={bundle} mode={mode} />;
  }
}

function HeadingBlock({ block, level, mode, eyebrow }: BlockProps<'heading'> & { level: 1 | 2; eyebrow?: string }) {
  const { text, size } = block.data;
  if (!text.trim() && !eyebrow?.trim()) return <Placeholder mode={mode}>Empty heading</Placeholder>;
  const Tag = level === 1 ? 'h1' : 'h2';
  return (
    <div>
      {eyebrow?.trim() ? <p className="g-eyebrow">{eyebrow}</p> : null}
      {text.trim() ? (
        <Tag className="g-heading" data-size={size}>
          {text}
        </Tag>
      ) : null}
    </div>
  );
}

function TextBlock({ block, bundle, mode }: BlockProps<'text'>) {
  if (!richTextToPlain(block.data.text)) return <Placeholder mode={mode}>Empty text block</Placeholder>;
  return (
    <RichText
      value={block.data.text}
      colors={bundle.colors}
      columns={block.data.columns}
      className={block.data.emphasis === 'lead' ? 'g-text g-text--lead' : 'g-text'}
    />
  );
}

function StrategyBlock({ block, bundle, mode }: BlockProps<'strategy'>) {
  const { field, showLabel } = block.data;
  const label = block.data.label?.trim() || STRATEGY_LABELS[field];
  const missing = <Placeholder mode={mode}>Add “{STRATEGY_LABELS[field]}” in Brand Data</Placeholder>;

  if (field === 'pillars') {
    const pillars = (bundle.brand.pillars ?? []).filter((p) => p.title.trim() || p.description.trim());
    if (!pillars.length) return missing;
    return (
      <div className="g-statement g-statement--wide">
        {showLabel ? <span className="g-statement__label">{label}</span> : null}
        <div className="g-pillars">
          {pillars.map((p) => (
            <article key={p.id} className="g-pillar">
              <h3 className="g-pillar__title">{p.title}</h3>
              {p.description ? <p className="g-pillar__text">{p.description}</p> : null}
            </article>
          ))}
        </div>
      </div>
    );
  }

  const value = bundle.brand.strategy[field] ?? '';
  if (!richTextToPlain(value).trim()) return missing;
  if (field === 'signature') {
    // A featured pull-quote: one line that sums up how the brand sounds.
    const line = richTextToPlain(value).trim().replace(/^["“”']+|["“”']+$/g, '');
    return (
      <figure className="g-quote" data-testid="signature-line">
        {showLabel ? <figcaption className="g-statement__label">{label}</figcaption> : null}
        <blockquote>
          <p>“{line}”</p>
        </blockquote>
      </figure>
    );
  }
  const isList = LIST_STRATEGY_FIELDS.includes(field);
  return (
    <div className="g-statement" data-field={field}>
      {showLabel ? <span className="g-statement__label">{label}</span> : null}
      {isList && block.data.listStyle === 'words' ? (
        <ul className="g-statement__words">
          {toLines(value).map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      ) : isList ? (
        <ul className="g-statement__list">
          {toLines(value).map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      ) : (
        <RichText value={value} colors={bundle.colors} columns={block.data.columns} className="g-statement__text g-text" />
      )}
    </div>
  );
}

function Swatches({ colors, block, size = 'normal' }: { colors: BrandColor[]; block: BlockOf<'palette'>; size?: 'large' | 'normal' | 'compact' }) {
  const copy = useCopy();
  return (
    <div className="g-palette" data-style={block.data.swatchStyle} data-size={size}>
      {colors.map((c) => {
        const specs: Array<[string, string]> = [
          ['HEX', c.hex],
          ['RGB', rgbString(c.hex)],
        ];
        if (block.data.showPrintSpecs && c.cmyk.trim()) specs.push(['CMYK', c.cmyk.trim()]);
        if (block.data.showPrintSpecs && c.pantoneCoated.trim()) specs.push(['Pantone C', c.pantoneCoated.trim()]);
        if (block.data.showPrintSpecs && c.pantoneUncoated.trim()) specs.push(['Pantone U', c.pantoneUncoated.trim()]);
        return (
          <article key={c.id} className="g-swatch" data-testid="swatch">
            <div className="g-swatch__chip" style={{ background: c.hex, color: inkFor(c.hex) }}>
              <span className="g-swatch__role">{c.role}</span>
              <span className="g-swatch__name">{c.name}</span>
            </div>
            <div>
              <div className="g-swatch__specs">
                {specs.map(([label, value]) => (
                  <button
                    key={label}
                    type="button"
                    className="g-spec"
                    onClick={() => copy(value, `${c.name} ${label} ${value}`, c.hex)}
                    aria-label={`Copy ${c.name} ${label} ${value}`}
                  >
                    <span className="g-spec__label">{label}</span>
                    <span className="g-spec__value">
                      {value}
                      <Icon name="copy" />
                    </span>
                  </button>
                ))}
              </div>
              {c.usage ? <p className="g-swatch__usage">{c.usage}</p> : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function PaletteBlock({ block, bundle, mode }: BlockProps<'palette'>) {
  const ids = block.data.colorIds;
  if (ids !== null) {
    const picked = ids.map((id) => bundle.colors.find((c) => c.id === id)).filter((c): c is BrandColor => !!c);
    if (!picked.length) return <Placeholder mode={mode}>Pick colors in the inspector</Placeholder>;
    return <Swatches colors={picked} block={block} />;
  }
  const groupIds = block.data.groupIds ?? null;
  const groups = bundle.colorGroups
    .filter((g) => (groupIds === null ? !g.biteOnly : groupIds.includes(g.id)))
    .map((g) => ({ group: g, colors: bundle.colors.filter((c) => c.groupId === g.id) }))
    .filter((g) => g.colors.length);
  if (!groups.length) return <Placeholder mode={mode}>Add colors in Brand Data</Placeholder>;
  if (groups.length === 1) return <Swatches colors={groups[0].colors} block={block} size={groups[0].group.isMain ? 'large' : 'normal'} />;
  // The main palette leads, larger; other collections follow in a compact size.
  const main = groups.filter((g) => g.group.isMain);
  const rest = groups.filter((g) => !g.group.isMain);
  const hasMain = main.length > 0;
  const renderGroup = ({ group, colors }: (typeof groups)[number]) => (
        <section
          key={group.id}
          className="g-palette-group"
          data-main={group.isMain || undefined}
          aria-label={group.name}
          data-testid="palette-group"
        >
          <header className="g-palette-group__head">
            <h3>{group.name}</h3>
            {group.description ? <p>{group.description}</p> : null}
          </header>
          <Swatches colors={colors} block={block} size={group.isMain ? 'large' : hasMain ? 'compact' : 'normal'} />
        </section>
  );
  return (
    <div className="g-palette-groups">
      {main.map(renderGroup)}
      {/* Secondary collections sit side by side in two columns on desktop. */}
      {rest.length ? (
        <div className="g-palette-secondary" data-columns={hasMain && rest.length > 1 ? 2 : 1}>
          {rest.map(renderGroup)}
        </div>
      ) : null}
    </div>
  );
}

function TypographyBlock({ block, bundle, mode }: BlockProps<'typography'>) {
  const ids = block.data.typefaceIds;
  const faces = ids === null ? bundle.typefaces : ids.map((id) => bundle.typefaces.find((t) => t.id === id)).filter((t) => !!t);
  if (!faces.length) return <Placeholder mode={mode}>Add typefaces in Brand Data</Placeholder>;
  return (
    <div className="g-fonts">
      <div className="g-fonts__head">
        <h3>Fonts</h3>
        <FontDownloads faces={faces} brandName={bundle.brand.name} mode={mode} />
      </div>
    <div className="g-types">
      {faces.map((t) => {
        const family = fontStack(t);
        return (
          <article key={t.id} className="g-type">
            <div>
              <div className="g-type__aa" style={{ fontFamily: family, fontWeight: t.weights[t.weights.length - 1] }} aria-hidden>
                Aa
              </div>
              <div className="g-type__family">{t.family}</div>
              <div className="g-type__meta">
                {t.role.charAt(0).toUpperCase() + t.role.slice(1)} typeface ·{' '}
                {t.source === 'google' ? 'Google Fonts' : t.source === 'adobe' ? 'Adobe Fonts' : t.source === 'system' ? 'System font' : 'Commercial licence'}
              </div>
              {t.acquisitionUrl || downloadableFiles(t).length ? (
                <div className="g-type__actions">
                  {downloadableFiles(t).length ? <FontDownloads faces={[t]} brandName={bundle.brand.name} mode={mode} single /> : null}
                  {t.acquisitionUrl ? (
                    <a className="g-btn" href={t.acquisitionUrl} target="_blank" rel="noreferrer noopener">
                      Get the font <Icon name="external" />
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div>
              <div className="g-type__weights">
                {t.weights.map((w) => (
                  <div key={w} className="g-type__weight">
                    <span>
                      {styleName(w, false)} · {w}
                    </span>
                    <span style={{ fontFamily: family, fontWeight: w }}>{t.sampleText || 'The quick brown fox jumps over the lazy dog.'}</span>
                  </div>
                ))}
              </div>
              {t.usage ? <p className="g-type__usage">{t.usage}</p> : null}
            </div>
          </article>
        );
      })}
    </div>
    </div>
  );
}

function UsageBlock({ block, mode }: BlockProps<'usage'>) {
  const dos = block.data.dos.filter((d) => d.trim());
  const donts = block.data.donts.filter((d) => d.trim());
  if (!dos.length && !donts.length) return <Placeholder mode={mode}>Add do’s and don’ts in the inspector</Placeholder>;
  return (
    <div className="g-usage">
      {dos.length ? (
        <div className="g-usage__col g-usage__col--do">
          <h3>
            <span className="g-usage__mark" aria-hidden>
              <Icon name="check" size={14} />
            </span>
            Do
          </h3>
          <ul>
            {dos.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {donts.length ? (
        <div className="g-usage__col g-usage__col--dont">
          <h3>
            <span className="g-usage__mark" aria-hidden>
              <Icon name="close" size={14} />
            </span>
            Don’t
          </h3>
          <ul>
            {donts.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/* --------------------------- "Why this matters" --------------------------- */

/** Which explanation (if any) belongs under a block. */
export function noteTopicFor(block: ContentBlock, bundle: BrandBundle): NoteTopic | null {
  switch (block.kind) {
    case 'palette':
      return bundle.guide.kind === 'bite' ? null : 'colorCodes';
    case 'colorPairings':
      return 'pairings';
    case 'typography':
      return 'fonts';
    case 'typeScale':
      return 'typeScale';
    case 'logos':
      return 'logoFiles';
    case 'logoRules':
      return 'logoRules';
    case 'strategy':
      return block.data.field === 'voice' ? 'voice' : block.data.field === 'pillars' ? 'pillars' : null;
    case 'table': {
      const section = bundle.sections.find((s) => s.id === block.sectionId);
      return section?.type === 'journey' ? 'journey' : null;
    }
    default:
      return null;
  }
}

/** Tap to open on screen; on paper these are collected on "The Whys" page instead. */
function WhyNote({ topic, bundle }: { topic: NoteTopic; bundle: BrandBundle }) {
  return (
    <details className="g-why" data-testid="why-note">
      <summary>
        <span className="g-why__icon" aria-hidden>
          ?
        </span>
        {NOTE_LABELS[topic]}
      </summary>
      <p>{noteText(bundle.studio, topic)}</p>
    </details>
  );
}

/** Every topic used in the guide, in reading order (for the PDF's "The Whys" page). */
export function guideNoteTopics(bundle: BrandBundle): NoteTopic[] {
  if (bundle.guide.theme.showNotes === false) return [];
  const seen: NoteTopic[] = [];
  for (const s of bundle.sections) {
    if (s.hidden) continue;
    for (const b of bundle.blocksBySection.get(s.id) ?? []) {
      const t = noteTopicFor(b, bundle);
      if (t && !seen.includes(t)) seen.push(t);
    }
  }
  return seen;
}

/** Font files a client may have: only when the licence allows it (and the licence itself only if shared). */
function downloadableFiles(t: BrandTypeface) {
  if (!t.filesDownloadable) return [];
  const folder = `Fonts/${t.family}`;
  const files = (t.fontFiles ?? []).map((f) => ({ url: storedFileUrl(f), path: `${folder}/${f.fileName}`, fileName: f.fileName }));
  if (t.shareLicense && t.licenseFile) {
    files.push({ url: storedFileUrl(t.licenseFile), path: `${folder}/Licence/${t.licenseFile.fileName}`, fileName: t.licenseFile.fileName });
  }
  return files.filter((f) => f.url);
}

function FontDownloads({ faces, brandName, mode, single }: { faces: BrandTypeface[]; brandName: string; mode: string; single?: boolean }) {
  const zip = useZipDownload();
  const seen = new Set<string>();
  const files = faces.flatMap(downloadableFiles).filter((f) => (seen.has(f.path) ? false : (seen.add(f.path), true)));
  if (!files.length) {
    return !single && mode === 'canvas' ? (
      <span className="g-fonts__soon">“Download all” appears once font files are uploaded and their licence allows sharing (Brand Data → Typography)</span>
    ) : null;
  }
  const name = single ? `${brandName} ${faces[0].family} Font` : `${brandName} Fonts`;
  return (
    <button
      className="g-btn"
      type="button"
      disabled={!!zip.busy}
      data-testid={single ? 'font-download' : 'fonts-download-all'}
      onClick={() => zip.runFiles(single ? faces[0].id : 'fonts', files, safeFileName(`${name}.zip`), safeFileName(name))}
    >
      <Icon name="download" /> {zip.busy ? 'Preparing…' : single ? 'Download font files' : `Download all · ${files.length} ${files.length === 1 ? 'file' : 'files'}`}
    </button>
  );
}
