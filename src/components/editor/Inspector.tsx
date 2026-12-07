'use client';
import { isPreviewable } from '@/lib/assets';
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Field, Menu, Segmented, Switch } from '@/components/ui/primitives';
import { BLOCK_INFO, LAYOUT_INFO, SECTION_TYPE_INFO } from '@/lib/model/templates';
import { SECTION_LAYOUTS, type BlockKind, type GuideSection, type SectionLayout, type TypefaceRole } from '@/lib/model/types';
import { WEIGHT_NAMES } from '@/lib/fonts';
import { addBlock, moveBlock, removeBlock, setBlockFullWidth, updateSection, updateTheme } from '@/lib/store/actions';
import { choiceFor, colorChoices, type BrandBundle } from '@/lib/store/selectors';
import { contrastWarning, guideFonts, resolveTextColor, sectionBackground, type TextRole } from '@/components/guide/theme';
import { BlockEditor, blockSummary } from './BlockEditors';

/* ------------------------------ Layout icons ------------------------------ */

function LayoutIcon({ layout }: { layout: SectionLayout }) {
  const r = (x: number, y: number, w: number, h: number, dark = false) => (
    <rect x={x} y={y} width={w} height={h} rx={1.5} fill={dark ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.2} opacity={dark ? 0.35 : 0.8} />
  );
  const shapes: Record<SectionLayout, ReactNode> = {
    single: <>{r(11, 4, 16, 4)}{r(11, 11, 16, 13)}</>,
    full: <>{r(2, 4, 34, 4)}{r(2, 11, 34, 13)}</>,
    'two-column': <>{r(4, 3, 30, 4)}{r(4, 10, 14, 15)}{r(20, 10, 14, 15)}</>,
    'image-text': <>{r(3, 4, 15, 20, true)}{r(21, 7, 14, 4)}{r(21, 14, 14, 7)}</>,
    'text-image': <>{r(3, 7, 14, 4)}{r(3, 14, 14, 7)}{r(20, 4, 15, 20, true)}</>,
    grid: <>{r(3, 3, 9, 10)}{r(14.5, 3, 9, 10)}{r(26, 3, 9, 10)}{r(3, 15, 9, 10)}{r(14.5, 15, 9, 10)}{r(26, 15, 9, 10)}</>,
    gallery: <>{r(3, 3, 32, 4)}{r(3, 10, 15, 15, true)}{r(20, 10, 15, 15, true)}</>,
  };
  return (
    <svg viewBox="0 0 38 28" aria-hidden>
      {shapes[layout]}
    </svg>
  );
}

/* ------------------------------- Text colors ------------------------------- */

const TEXT_ROLES: Array<{ role: TextRole; label: string; field: 'headingColorId' | 'eyebrowColorId' | 'textColorId' }> = [
  { role: 'heading', label: 'Headings', field: 'headingColorId' },
  { role: 'eyebrow', label: 'Eyebrows', field: 'eyebrowColorId' },
  { role: 'text', label: 'Text', field: 'textColorId' },
];

/** One row: Auto + every brand color, with a readability warning. */
function TextColorPicker({
  label,
  value,
  colors,
  onChange,
  warning,
  autoTitle,
}: {
  label: string;
  value: string | null | undefined;
  colors: BrandBundle['colors'];
  onChange: (id: string | null) => void;
  warning?: string | null;
  autoTitle: string;
}) {
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="swatch-pick" role="group" aria-label={`${label} color`}>
        <button
          type="button"
          className="swatch-pick__btn swatch-pick__btn--auto"
          aria-pressed={!value}
          aria-label={`${label}: Auto`}
          title={autoTitle}
          onClick={() => onChange(null)}
        >
          A
        </button>
        {colors.map((c) => (
          <button
            key={c.id}
            type="button"
            className="swatch-pick__btn"
            style={{ background: c.hex }}
            aria-pressed={value === c.id}
            aria-label={`${label}: ${c.name}`}
            title={c.name}
            onClick={() => onChange(c.id)}
          />
        ))}
      </div>
      {warning ? <span className="field__error">{warning}</span> : null}
    </div>
  );
}

function SectionTextColors({ section, bundle }: { section: GuideSection; bundle: BrandBundle }) {
  const bg = sectionBackground(section, bundle);
  return (
    <div className="insp-group">
      <span className="field__label">Text colors</span>
      {TEXT_ROLES.map(({ role, label, field }) => {
        const resolved = resolveTextColor(section, bundle, role);
        return (
          <TextColorPicker
            key={role}
            label={label}
            value={choiceFor(bundle, section.style[field])?.id ?? section.style[field]}
            colors={colorChoices(bundle)}
            autoTitle={resolved.source === 'theme' ? 'Auto: guide default' : 'Auto: black or white for contrast'}
            warning={section.style[field] ? contrastWarning(resolved.hex, bg, role) : null}
            onChange={(id) => updateSection(section.id, { style: { ...section.style, [field]: id } })}
          />
        );
      })}
      <p className="field__hint">Auto uses the guide default when it’s readable here, otherwise black or white.</p>
    </div>
  );
}

/* ---------------------------- Section inspector --------------------------- */

export function SectionInspector({ section, bundle }: { section: GuideSection; bundle: BrandBundle }) {
  const blocks = bundle.blocksBySection.get(section.id) ?? [];
  const [openId, setOpenId] = useState<string | null>(blocks[0]?.id ?? null);
  const bg = section.style.background;
  const imageAssets = bundle.assets.filter((a) => isPreviewable(a));

  return (
    <div className="insp" key={section.id}>
      <div className="insp-group">
        <div className="insp-group__head">
          <span className="pane-head__title">{SECTION_TYPE_INFO[section.type].label}</span>
          <Switch checked={!section.hidden} onChange={(v) => updateSection(section.id, { hidden: !v })} label={section.hidden ? 'Hidden' : 'Visible'} />
        </div>
        <Field label="Navigation label" hint="How this section appears in the guide’s menu.">
          {(id) => (
            <input
              id={id}
              className="input"
              value={section.title}
              maxLength={40}
              onChange={(e) => updateSection(section.id, { title: e.target.value })}
              data-testid="section-title-input"
            />
          )}
        </Field>
      </div>

      <div className="insp-group">
        <span className="field__label">Layout</span>
        <div className="layout-picker" role="group" aria-label="Section layout">
          {SECTION_LAYOUTS.map((l) => (
            <button
              key={l}
              type="button"
              className="layout-opt"
              aria-pressed={section.layout === l}
              title={LAYOUT_INFO[l].hint}
              onClick={() => updateSection(section.id, { layout: l })}
            >
              <LayoutIcon layout={l} />
              {LAYOUT_INFO[l].label}
            </button>
          ))}
        </div>
        <p className="field__hint">{LAYOUT_INFO[section.layout].hint}.</p>
      </div>

      <div className="insp-group">
        <span className="field__label">Background</span>
        <Segmented
          label="Background type"
          block
          value={bg.kind}
          onChange={(kind) => {
            if (kind === 'none') updateSection(section.id, { style: { ...section.style, background: { kind: 'none' } } });
            if (kind === 'color' && colorChoices(bundle)[0])
              updateSection(section.id, { style: { ...section.style, background: { kind: 'color', colorId: colorChoices(bundle)[0].id } } });
            if (kind === 'image' && imageAssets[0])
              updateSection(section.id, {
                style: { ...section.style, background: { kind: 'image', assetId: imageAssets[0].id, overlay: 0.45 } },
              });
          }}
          options={[
            { value: 'none', label: 'Page' },
            { value: 'color', label: 'Color' },
            { value: 'image', label: 'Image' },
          ]}
        />
        {bg.kind === 'color' ? (
          <div className="swatch-pick" role="group" aria-label="Background color">
            {colorChoices(bundle).map((c) => (
              <button
                key={c.id}
                type="button"
                className="swatch-pick__btn"
                style={{ background: c.hex }}
                aria-pressed={choiceFor(bundle, bg.colorId)?.id === c.id}
                aria-label={c.name}
                title={c.name}
                onClick={() => updateSection(section.id, { style: { ...section.style, background: { kind: 'color', colorId: c.id } } })}
              />
            ))}
          </div>
        ) : null}
        {bg.kind === 'image' ? (
          <>
            <Field label="Image">
              {(id) => (
                <select
                  id={id}
                  className="select"
                  value={bg.assetId}
                  onChange={(e) => updateSection(section.id, { style: { ...section.style, background: { ...bg, assetId: e.target.value } } })}
                >
                  {imageAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Darken" aside={<span className="subtle">{Math.round(bg.overlay * 100)}%</span>}>
              {(id) => (
                <input
                  id={id}
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={bg.overlay}
                  onChange={(e) =>
                    updateSection(section.id, { style: { ...section.style, background: { ...bg, overlay: Number(e.target.value) } } })
                  }
                />
              )}
            </Field>
          </>
        ) : null}
        {bundle.colors.length === 0 && bg.kind === 'none' ? <p className="field__hint">Add brand colors to use color backgrounds.</p> : null}
      </div>

      <SectionTextColors section={section} bundle={bundle} />

      <div className="insp-group">
        <div className="grid-2">
          <div className="field">
            <span className="field__label">Spacing</span>
            <Segmented
              label="Spacing"
              block
              value={section.style.spacing}
              onChange={(spacing) => updateSection(section.id, { style: { ...section.style, spacing } })}
              options={[
                { value: 'compact', label: 'S', title: 'Compact' },
                { value: 'comfortable', label: 'M', title: 'Comfortable' },
                { value: 'spacious', label: 'L', title: 'Spacious' },
              ]}
            />
          </div>
          <div className="field">
            <span className="field__label">Align</span>
            <Segmented
              label="Alignment"
              block
              value={section.style.align}
              onChange={(align) => updateSection(section.id, { style: { ...section.style, align } })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'center', label: 'Center' },
              ]}
            />
          </div>
        </div>
      </div>

      {section.type !== 'cover' && section.type !== 'biteCover' ? (
        <div className="insp-group">
          <div className="field">
            <span className="field__label">PDF page</span>
            <Segmented
              label="PDF page"
              block
              value={section.printWithPrevious === 'beside' ? 'beside' : section.printWithPrevious ? 'below' : 'own'}
              onChange={(v) => updateSection(section.id, { printWithPrevious: v === 'beside' ? 'beside' : v === 'below' })}
              options={[
                { value: 'own', label: 'Own page' },
                { value: 'below', label: 'Below previous' },
                { value: 'beside', label: 'Beside previous' },
              ]}
            />
          </div>
          <p className="field__hint">Short sections can share a page with the section before it: underneath it, or side by side (landscape PDFs).</p>
        </div>
      ) : null}

      <div className="insp-group">
        <div className="insp-group__head">
          <span className="field__label">Blocks</span>
          <Menu
            align="right"
            trigger={(p) => (
              <button className="btn btn--sm" type="button" {...p}>
                <Icon name="plus" /> Block
              </button>
            )}
          >
            {(close) =>
              (Object.keys(BLOCK_INFO) as BlockKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="menuitem"
                  className="menu__item"
                  onClick={() => {
                    setOpenId(addBlock(section.id, k));
                    close();
                  }}
                >
                  <span>
                    <strong>{BLOCK_INFO[k].label}</strong>
                    <span>{BLOCK_INFO[k].description}</span>
                  </span>
                </button>
              ))
            }
          </Menu>
        </div>
        {blocks.length === 0 ? <p className="field__hint">No blocks yet.</p> : null}
        {blocks.map((b, i) => {
          const open = openId === b.id;
          return (
            <div key={b.id} className="block-card" data-open={open} data-testid="block-card">
              <div className="block-card__head">
                <button type="button" className="block-card__toggle" aria-expanded={open} onClick={() => setOpenId(open ? null : b.id)}>
                  <Icon name="right" className="block-card__chev" />
                  <span className="block-card__kind">{BLOCK_INFO[b.kind].label}</span>
                  <span className="block-card__summary">{blockSummary(b, bundle)}</span>
                </button>
                <button className="icon-btn" type="button" aria-label="Move block up" disabled={i === 0} onClick={() => moveBlock(b.id, i - 1)}>
                  <Icon name="up" />
                </button>
                <button className="icon-btn" type="button" aria-label="Move block down" disabled={i === blocks.length - 1} onClick={() => moveBlock(b.id, i + 1)}>
                  <Icon name="down" />
                </button>
                <button className="icon-btn icon-btn--danger" type="button" aria-label={`Remove ${BLOCK_INFO[b.kind].label} block`} onClick={() => removeBlock(b.id)}>
                  <Icon name="trash" />
                </button>
              </div>
              {open ? (
                <div className="block-card__body">
                  {section.layout === 'two-column' || section.layout === 'grid' ? (
                    <Switch checked={!!b.fullWidth} onChange={(v) => setBlockFullWidth(b.id, v)} label="Full width" />
                  ) : null}
                  <BlockEditor block={b} bundle={bundle} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------- Theme inspector ---------------------------- */

export function ThemeInspector({ bundle }: { bundle: BrandBundle }) {
  const { guide, typefaces } = bundle;
  const colors = colorChoices(bundle);
  const t = guide.theme;
  const fonts = guideFonts(bundle);
  const brandFont = (role: TypefaceRole) => typefaces.find((f) => f.role === role)?.family;
  const roleLabel: Record<TypefaceRole, string> = { heading: 'heading', body: 'body', accent: 'accent' };
  const fontSelect = (label: string, value: string | null, key: 'headingTypefaceId' | 'bodyTypefaceId') => (
    <Field label={label}>
      {(id) => (
        <select id={id} className="select" value={value ?? ''} onChange={(e) => updateTheme(guide.id, { [key]: e.target.value || null })}>
          <option value="">
            {key === 'headingTypefaceId'
              ? brandFont('heading') ? `Brand heading font (${brandFont('heading')})` : 'Default (serif)'
              : brandFont('body') ? `Brand body font (${brandFont('body')})` : 'Default (system sans)'}
          </option>
          {typefaces.map((f) => (
            <option key={f.id} value={f.id}>
              {f.family} ({roleLabel[f.role]})
            </option>
          ))}
        </select>
      )}
    </Field>
  );
  const colorPick = (label: string, value: string | null, key: 'backgroundColorId' | 'accentColorId', noneLabel: string) => (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="swatch-pick" role="group" aria-label={label}>
        <button
          type="button"
          className="swatch-pick__btn swatch-pick__btn--none"
          aria-pressed={value === null}
          aria-label={noneLabel}
          title={noneLabel}
          onClick={() => updateTheme(guide.id, { [key]: null })}
        />
        {colors.map((c) => (
          <button
            key={c.id}
            type="button"
            className="swatch-pick__btn"
            style={{ background: c.hex }}
            aria-pressed={choiceFor(bundle, value)?.id === c.id}
            aria-label={c.name}
            title={c.name}
            onClick={() => updateTheme(guide.id, { [key]: c.id })}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="insp">
      <div className="insp-group">
        <span className="pane-head__title">Typography</span>
        {fontSelect('Headings', t.headingTypefaceId, 'headingTypefaceId')}
        {fontSelect('Body text', t.bodyTypefaceId, 'bodyTypefaceId')}
        {guide.kind !== 'bite' && fonts.sub ? (
          <p className="field__hint" data-testid="theme-sub-font">
            Subheadings: {fonts.sub.family} {WEIGHT_NAMES[fonts.subWeight] ?? fonts.subWeight}. Set by the Subhead text style, or the brand’s accent font.
          </p>
        ) : null}
        <div className="field">
          <span className="field__label">Heading scale</span>
          <Segmented
            label="Heading scale"
            block
            value={t.headingScale}
            onChange={(headingScale) => updateTheme(guide.id, { headingScale })}
            options={[
              { value: 'restrained', label: 'Restrained' },
              { value: 'balanced', label: 'Balanced' },
              { value: 'expressive', label: 'Expressive' },
            ]}
          />
        </div>
      </div>
      <div className="insp-group">
        <span className="pane-head__title">Color</span>
        {colorPick('Page background', t.backgroundColorId, 'backgroundColorId', 'White')}
        {colorPick('Accent', t.accentColorId, 'accentColorId', 'Same as text')}
        <p className="field__hint">Text color is chosen automatically for readable contrast.</p>
      </div>
      <div className="insp-group">
        <span className="pane-head__title">Text colors</span>
        {TEXT_ROLES.map(({ role, label, field }) => (
          <TextColorPicker
            key={role}
            label={label}
            value={choiceFor(bundle, t[field])?.id ?? t[field]}
            colors={colors}
            autoTitle="Auto: black or white for contrast"
            onChange={(id) => updateTheme(guide.id, { [field]: id })}
          />
        ))}
        <p className="field__hint">
          Defaults for every section. Auto picks black or white for contrast. A color that’s hard to read on a section’s
          background falls back to Auto there; sections can still set their own.
        </p>
      </div>
      <div className="insp-group">
        <span className="pane-head__title">PDF</span>
        <div className="field">
          <span className="field__label">Page orientation</span>
          <Segmented
            label="Page orientation"
            block
            value={t.printOrientation ?? 'landscape'}
            onChange={(printOrientation) => updateTheme(guide.id, { printOrientation })}
            options={[
              { value: 'landscape', label: 'Landscape' },
              { value: 'portrait', label: 'Portrait' },
            ]}
          />
        </div>
        <p className="field__hint">Letter size. To fit more on a page, switch on “PDF: keep on the previous page” in a short section’s settings.</p>
      </div>
      <div className="insp-group">
        <span className="pane-head__title">Explanations</span>
        <Switch
          checked={t.showNotes !== false}
          onChange={(showNotes) => updateTheme(guide.id, { showNotes })}
          label="Show “Why this matters” notes"
        />
        <p className="field__hint">Tap-to-open notes under colors, fonts, logo rules and more. In the PDF they’re gathered on a final “The Whys” page. Edit the wording in Settings.</p>
      </div>
      <div className="insp-group">
        <span className="pane-head__title">Shape & navigation</span>
        <div className="field">
          <span className="field__label">Corners</span>
          <Segmented
            label="Corners"
            block
            value={t.corners}
            onChange={(corners) => updateTheme(guide.id, { corners })}
            options={[
              { value: 'sharp', label: 'Sharp' },
              { value: 'soft', label: 'Soft' },
              { value: 'round', label: 'Round' },
            ]}
          />
        </div>
        <div className="field">
          <span className="field__label">Navigation</span>
          <Segmented
            label="Navigation style"
            block
            value={t.nav}
            onChange={(nav) => updateTheme(guide.id, { nav })}
            options={[
              { value: 'sidebar', label: 'Sidebar' },
              { value: 'top', label: 'Top bar' },
            ]}
          />
          <p className="field__hint">See navigation in the Preview tab. Phones always use a menu button.</p>
        </div>
      </div>
    </div>
  );
}
