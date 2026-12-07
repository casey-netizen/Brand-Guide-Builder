'use client';
/**
 * Rule blocks: logo usage rules, color pairings and the type hierarchy.
 * Everything is drawn from brand data (the real logo file, palette and typefaces),
 * so it stays correct when the brand changes.
 */
import { choiceFor, colorChoices } from '@/lib/store/selectors';
import { nearestWeight } from './theme';
import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { fileUrl, isPreviewable, previewFile } from '@/lib/assets';
import { fontStack, styleName } from '@/lib/fonts';
import type { BlockOf, BrandColor, BrandTypeface, ContentBlock, LogoMisuse, TypeLevel } from '@/lib/model/types';
import type { BrandBundle } from '@/lib/store/selectors';
import { contrastRatio, mixHex } from '@/lib/utils';

type RenderMode = 'client' | 'canvas';
interface BlockProps<K extends ContentBlock['kind']> {
  block: BlockOf<K>;
  bundle: BrandBundle;
  mode: RenderMode;
}
type Vars = CSSProperties & Record<`--${string}`, string | number>;

function Placeholder({ mode, children }: { mode: RenderMode; children: ReactNode }) {
  return mode === 'canvas' ? <div className="g-placeholder">{children}</div> : null;
}

/* ------------------------------- Logo rules ------------------------------- */

/** "1 in", "25 mm", "2.5cm" → CSS pixels (1in = 96px). */
function printWidthPx(value: string): number | null {
  const m = value.match(/([\d.]+)\s*(inches|inch|in|"|mm|cm)/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (!n) return null;
  const unit = m[2].toLowerCase();
  if (unit.startsWith('mm')) return (n / 25.4) * 96;
  if (unit.startsWith('cm')) return (n / 2.54) * 96;
  return n * 96;
}

export function LogoRulesBlock({ block, bundle, mode }: BlockProps<'logoRules'>) {
  const d = block.data;
  const asset = bundle.assets.find((a) => a.id === d.assetId && isPreviewable(a));
  if (!asset) return <Placeholder mode={mode}>Choose the logo these rules are drawn from</Placeholder>;
  const file = previewFile(asset, d.variant)!;
  const src = fileUrl(file);
  const aspect = file.width && file.height ? file.width / file.height : 3;
  const bg = file.background === 'dark' ? 'dark' : 'light';
  const printPx = printWidthPx(d.minPrint);
  const misuse = d.misuse.filter((m) => m.kind !== 'image' || m.assetId);

  return (
    <div className="g-rules" data-testid="logo-rules">
      {d.showClearSpace ? (
        <figure className="g-rule">
          <figcaption className="g-rule__head">
            <h3>Clear space</h3>
            {d.clearSpaceNote ? <p>{d.clearSpaceNote}</p> : null}
          </figcaption>
          <div className="g-clear" data-bg={bg} style={{ '--aspect': aspect, '--ratio': d.clearSpace } as Vars}>
            <div className="g-clear__zone" data-testid="clear-zone">
              {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                <span key={side} className="g-clear__x" data-side={side} aria-hidden>
                  x
                </span>
              ))}
              <div className="g-clear__logo">
                <img src={src} alt={`${asset.name}, with clear space marked around it`} />
              </div>
            </div>
          </div>
        </figure>
      ) : null}

      {d.showMinSize && (d.minDigital > 0 || d.minPrint.trim()) ? (
        <div className="g-rule">
          <div className="g-rule__head">
            <h3>Minimum size</h3>
            <p>Never use the logo smaller than this, or the details stop reading clearly.</p>
          </div>
          <div className="g-minsize">
            {d.minPrint.trim() ? (
              <div className="g-minsize__card">
                <div className="g-minsize__stage" data-bg={bg}>
                  {printPx ? <img src={src} alt="" style={{ width: printPx }} /> : null}
                </div>
                <div className="g-minsize__label">
                  <span>Print</span>
                  <strong>{d.minPrint}</strong>
                </div>
              </div>
            ) : null}
            {d.minDigital > 0 ? (
              <div className="g-minsize__card">
                <div className="g-minsize__stage" data-bg={bg}>
                  <img src={src} alt="" style={{ width: d.minDigital }} />
                </div>
                <div className="g-minsize__label">
                  <span>Screen</span>
                  <strong>{d.minDigital} px wide</strong>
                </div>
              </div>
            ) : null}
          </div>
          {mode === 'client' ? <p className="g-rule__note">Shown at actual size on screen.</p> : null}
        </div>
      ) : null}

      {d.showMisuse && misuse.length ? (
        <div className="g-rule">
          <div className="g-rule__head">
            <h3>What to avoid</h3>
          </div>
          <div className="g-misuse" data-testid="misuse-grid">
            {misuse.map((m) => (
              <figure key={m.id} className="g-misuse__item" data-kind={m.kind}>
                <MisuseStage misuse={m} src={src} aspect={aspect} bg={bg} bundle={bundle} />
                <figcaption>
                  <span className="g-misuse__mark" aria-hidden>
                    <Icon name="close" size={12} />
                  </span>
                  {m.caption}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MisuseStage({ misuse, src, aspect, bg, bundle }: { misuse: LogoMisuse; src: string; aspect: number; bg: string; bundle: BrandBundle }) {
  if (misuse.kind === 'image') {
    const asset = bundle.assets.find((a) => a.id === misuse.assetId);
    const file = asset ? previewFile(asset) : undefined;
    return (
      <div className="g-misuse__stage g-misuse__stage--photo">{file ? <img src={fileUrl(file)} alt={misuse.caption} /> : null}</div>
    );
  }
  // A silhouette of the real logo filled with any color (used for recolor and low contrast).
  const mask = (fill: string) => (
    <span
      className="g-misuse__mask"
      role="img"
      aria-label={misuse.caption}
      style={{ background: fill, aspectRatio: String(aspect), WebkitMaskImage: `url("${src}")`, maskImage: `url("${src}")` } as CSSProperties}
    />
  );
  const base = bundle.colors[0]?.hex ?? '#8A8A8A';
  switch (misuse.kind) {
    case 'recolor':
      return <div className="g-misuse__stage" data-bg={bg}>{mask('linear-gradient(90deg, #22C55E, #EAB308 55%, #EC4899)')}</div>;
    case 'lowContrast':
      return (
        <div className="g-misuse__stage" style={{ background: base }}>
          {mask(mixHex(base, '#FFFFFF', 0.12))}
        </div>
      );
    case 'busy':
      return (
        <div className="g-misuse__stage g-misuse__stage--busy">
          <img src={src} alt={misuse.caption} />
        </div>
      );
    case 'crowd':
      return (
        <div className="g-misuse__stage" data-bg={bg}>
          <div className="g-misuse__crowd">
            <span className="g-misuse__burst" aria-hidden>NEW!</span>
            <img src={src} alt={misuse.caption} />
            <span className="g-misuse__tag" aria-hidden>50% OFF TODAY</span>
          </div>
        </div>
      );
    default:
      return (
        <div className="g-misuse__stage" data-bg={bg}>
          <img src={src} alt={misuse.caption} />
        </div>
      );
  }
}

/* ----------------------------- Color pairings ----------------------------- */

interface Pair {
  key: string;
  bg: BrandColor;
  fg: BrandColor;
  ratio: number;
}

/**
 * How a pairing may be used, following the accessibility (ADA / WCAG AA) contrast rules:
 * 4.5:1 or more works for any text; 3:1 to 4.5:1 only for headlines and large text.
 * Anything lower isn't shown in the guide.
 */
export type PairUsage = 'anytime' | 'large' | 'none';
export function pairUsage(ratio: number): PairUsage {
  // Round as the ratio is displayed, so "4.5:1" never shows as large-text-only.
  const r = Math.round(ratio * 10) / 10;
  return r >= 4.5 ? 'anytime' : r >= 3 ? 'large' : 'none';
}
export const PAIR_USAGE: Record<Exclude<PairUsage, 'none'>, { label: string; note: string }> = {
  anytime: { label: 'Use anytime', note: '4.5:1 or higher. Readable at any size, including body copy.' },
  large: { label: 'Headlines & large text only', note: '3:1 to 4.5:1. Fine for big, bold type; too faint for small text.' },
};

/** Colors the automatic mode combines: chosen collections, else the main palette, else everything. */
export function pairingColors(block: BlockOf<'colorPairings'>, bundle: BrandBundle): BrandColor[] {
  const ids = block.data.groupIds;
  if (ids) return bundle.colors.filter((c) => !!c.groupId && ids.includes(c.groupId));
  const main = bundle.colorGroups.find((g) => g.isMain);
  return main ? bundle.colors.filter((c) => c.groupId === main.id) : colorChoices(bundle);
}

/** Pairings sorted into what the guide shows. Low-contrast pairs are never shown. */
export function colorPairs(block: BlockOf<'colorPairings'>, bundle: BrandBundle): { anytime: Pair[]; large: Pair[]; hidden: Pair[] } {
  // A pair that points at a copy of a color (same HEX in another collection) shows the brand's own color;
  // one that only exists in a reference palette isn't shown in a Brand Guide.
  const choices = colorChoices(bundle);
  const byId = (id: string) => choiceFor(bundle, id, choices);
  const make = (bg: BrandColor, fg: BrandColor, key = `${bg.id}-${fg.id}`): Pair => ({ key, bg, fg, ratio: contrastRatio(bg.hex, fg.hex) });
  let all: Pair[] = [];
  if (block.data.mode === 'pick') {
    all = block.data.pairs
      .map((p) => {
        const bg = byId(p.backgroundId);
        const fg = byId(p.textId);
        return bg && fg && bg.id !== fg.id ? make(bg, fg, p.id) : null;
      })
      .filter((p): p is Pair => !!p);
  } else {
    const colors = pairingColors(block, bundle);
    for (const bg of colors) for (const fg of colors) if (bg.id !== fg.id) all.push(make(bg, fg));
  }
  // Highest contrast first within each group (hand-picked pairs keep their order).
  const rank = (list: Pair[]) => (block.data.mode === 'pick' ? list : [...list].sort((x, y) => y.ratio - x.ratio));
  return {
    anytime: rank(all.filter((p) => pairUsage(p.ratio) === 'anytime')),
    large: rank(all.filter((p) => pairUsage(p.ratio) === 'large')),
    hidden: all.filter((p) => pairUsage(p.ratio) === 'none'),
  };
}

export function ColorPairingsBlock({ block, bundle, mode }: BlockProps<'colorPairings'>) {
  const { anytime, large } = colorPairs(block, bundle);
  if (!anytime.length && !large.length) {
    return (
      <Placeholder mode={mode}>
        {block.data.mode === 'pick' ? 'Add pairings in the inspector' : 'No two of these colors have enough contrast for text yet'}
      </Placeholder>
    );
  }
  const showRatio = block.data.showRatings;
  return (
    <div className="g-pairings" data-testid="color-pairings">
      <div className="g-rule__head">
        <h3>Color pairings</h3>
        <p>
          Text and background combinations that are easy to read.
          {showRatio
            ? ' The contrast ratio shows how much text stands out, from 1:1 (invisible) to 21:1 (black on white). Every pairing here meets accessibility (ADA) standards.'
            : ' Every pairing here meets accessibility (ADA) standards.'}
        </p>
      </div>
      {(['anytime', 'large'] as const).map((usage) => {
        const list = usage === 'anytime' ? anytime : large;
        if (!list.length) return null;
        return (
          <section key={usage} className="g-pairs-group" data-usage={usage} aria-label={PAIR_USAGE[usage].label}>
            <header className="g-pairs-group__head">
              <span className="g-usage-badge" data-usage={usage}>
                {PAIR_USAGE[usage].label}
              </span>
              {showRatio ? <span className="g-pairs-group__note">{PAIR_USAGE[usage].note}</span> : null}
            </header>
            <div className="g-pairs">
              {list.map((p) => (
                <PairTile key={p.key} pair={p} usage={usage} showRatio={showRatio} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function PairTile({ pair, usage, showRatio }: { pair: Pair; usage: 'anytime' | 'large'; showRatio: boolean }) {
  return (
    <figure className="g-pair" data-usage={usage} data-testid="color-pair">
      <div className="g-pair__stage" style={{ background: pair.bg.hex, color: pair.fg.hex }}>
        <span className="g-pair__aa">Aa</span>
        {usage === 'anytime' ? <span className="g-pair__body">Readable body copy</span> : null}
      </div>
      <figcaption className="g-pair__info">
        <span className="g-pair__names">
          {pair.fg.name} on {pair.bg.name}
        </span>
        <span className="g-pair__rating">
          <strong>{PAIR_USAGE[usage].label}</strong>
          {showRatio ? ` · ${pair.ratio.toFixed(1)}:1` : ''}
        </span>
      </figcaption>
    </figure>
  );
}

/* ----------------------------- Type hierarchy ----------------------------- */

export function resolveLevelFace(level: TypeLevel, bundle: BrandBundle): BrandTypeface | undefined {
  const theme = bundle.guide.theme;
  if (level.face === 'heading')
    return bundle.typefaces.find((t) => t.id === theme.headingTypefaceId) ?? bundle.typefaces.find((t) => t.role === 'heading') ?? bundle.typefaces[0];
  if (level.face === 'body')
    return bundle.typefaces.find((t) => t.id === theme.bodyTypefaceId) ?? bundle.typefaces.find((t) => t.role === 'body') ?? bundle.typefaces[0];
  return bundle.typefaces.find((t) => t.id === level.face);
}

/** The closest weight the typeface actually has (shared with the guide's theme). */
export { nearestWeight };

export function TypeScaleBlock({ block, bundle, mode }: BlockProps<'typeScale'>) {
  const levels = block.data.levels;
  if (!levels.length) return <Placeholder mode={mode}>Add type levels in the inspector</Placeholder>;
  return (
    <div className="g-scale" data-testid="type-scale">
      <div className="g-rule__head g-scale__head">
        <h3>Text styles</h3>
        <p>How headlines, subheads and body copy look together.</p>
      </div>
      {levels.map((l) => {
        const face = resolveLevelFace(l, bundle);
        const weight = nearestWeight(face, l.weight);
        const style: Vars = {
          fontFamily: fontStack(face),
          fontWeight: weight,
          // Full size on desktop; large sizes step down on narrow screens, small ones never shrink.
          fontSize: `max(min(${l.size}px, ${(l.size * 0.12).toFixed(2)}cqi), min(${l.size}px, 15px))`,
          lineHeight: (l.lineHeight / l.size).toFixed(3),
          letterSpacing: `${l.tracking / 1000}em`,
          textTransform: l.uppercase ? 'uppercase' : 'none',
        };
        return (
          <div key={l.id} className="g-scale__row">
            <div className="g-scale__meta">
              <span className="g-scale__label">{l.label}</span>
              {block.data.showSpecs ? (
                <span className="g-scale__specs">
                  {face?.family ?? 'No typeface'} {styleName(weight, false)}
                  <br />
                  {l.size} / {l.lineHeight} px{l.tracking ? ` · Tracking ${l.tracking}` : ''}
                  {l.uppercase ? ' · All caps' : ''}
                </span>
              ) : null}
            </div>
            <p className="g-scale__sample" style={style}>
              {l.sample || l.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}
