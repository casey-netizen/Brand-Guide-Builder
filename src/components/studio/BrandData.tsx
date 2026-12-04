'use client';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog, Field, Switch } from '@/components/ui/primitives';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import { ALL_WEIGHTS, fontStack, googleSpecimenUrl, styleName, useGoogleFonts, useGoogleStyleAvailability, useUploadedFonts, WEIGHT_NAMES } from '@/lib/fonts';
import {
  LIST_STRATEGY_FIELDS,
  STRATEGY_GROUPS,
  STRATEGY_HINTS,
  STRATEGY_LABELS,
  type StrategyTextField,
  type BrandColor,
  type BrandColorGroup,
  type BrandTypeface,
  type ColorRole,
  type TypefaceRole,
  type TypefaceSource,
} from '@/lib/model/types';
import {
  addColor,
  addColorGroup,
  addPillar,
  deleteColorGroup,
  moveColorGroup,
  setColorGroup,
  setMainColorGroup,
  updateColorGroup,
  addTypeface,
  movePillar,
  removePillar,
  updatePillar,
  deleteColor,
  duplicateColor,
  deleteTypeface,
  duplicateTypeface,
  moveColor,
  swapColors,
  placeColor,
  updateColor,
  updateStrategy,
  updateTypeface,
} from '@/lib/store/actions';
import { sectionsUsingColor } from '@/lib/store/selectors';
import { contrastRatio, inkFor, normalizeHex, rgbString, wcagLabel } from '@/lib/utils';
import { useWorkspaceBundle } from './BrandWorkspace';
import { UploadButton } from '@/components/ui/UploadButton';
import { deleteStored, storedFileUrl, uploadRef } from '@/lib/cloud/files';
import { getDatabase } from '@/lib/store/store';
import { formatBytes } from '@/lib/utils';

export function BrandData() {
  const { brand, colors, colorGroups, typefaces } = useWorkspaceBundle();
  useGoogleFonts(typefaces);
  useUploadedFonts(typefaces);
  const biteGroups = colorGroups.filter((g) => g.biteOnly);
  const guideGroups = colorGroups.filter((g) => !g.biteOnly);
  const groupBlocks = (list: BrandColorGroup[]) =>
    list.map((g, i) => (
      <ColorGroupBlock
        key={g.id}
        group={g}
        upTo={i > 0 ? colorGroups.indexOf(list[i - 1]) : null}
        downTo={i < list.length - 1 ? colorGroups.indexOf(list[i + 1]) : null}
        total={colorGroups.length}
        colors={colors.filter((c) => c.groupId === g.id)}
      />
    ));
  return (
    <div className="page">
      <div className="data-layout">
        <nav className="data-nav" aria-label="Brand data sections">
          <p className="data-nav__group">Brand Bite</p>
          <a href="#story">Brand Story</a>
          <a href="#core">Brand Core</a>
          <a href="#direction-palettes">Direction palettes</a>
          <p className="data-nav__group">Brand Guide</p>
          <a href="#colors">Colors</a>
          <a href="#typography">Typography</a>
        </nav>
        <div>
          <p className="callout" style={{ marginBottom: 32 }}>
            <Icon name="link" />
            <span>
              This is the single source of truth. Guide sections reference these values, so editing a color or font here
              updates every section that uses it.
            </span>
          </p>

          <header className="data-part" id="brand-bite">
            <h2 className="display display--xl">Brand Bite</h2>
            <p className="muted">
              The strategy from the Bite Guide. Brand Core (with mission, vision and pillars) also appears in the Brand Guide;
              the Brand Guide’s Our Story is written separately in its editor. Marketing and sales pages are written in the
              Bite Guide editor.
            </p>
          </header>

          {STRATEGY_GROUPS.map((group) => (
            <section key={group.id} id={group.id} className="data-section">
              <div className="data-section__head">
                <div>
                  <p className="eyebrow">Brand strategy</p>
                  <h2 className="display display--lg">{group.label}</h2>
                  <p className="muted" style={{ marginTop: 6, fontSize: 13.5 }}>
                    {group.hint}
                  </p>
                </div>
              </div>
              <div className="panel panel__body">
                {group.fields.map((field) =>
                  field === 'pillars' ? (
                    <PillarsEditor key={field} />
                  ) : (
                    <Field
                      key={field}
                      label={STRATEGY_LABELS[field]}
                      hint={STRATEGY_HINTS[field] ?? (LIST_STRATEGY_FIELDS.includes(field) ? 'One per line.' : undefined)}
                    >
                      {(id) =>
                        LIST_STRATEGY_FIELDS.includes(field) ? (
                          <textarea
                            id={id}
                            className="textarea"
                            rows={6}
                            value={brand.strategy[field as StrategyTextField] ?? ''}
                            onChange={(e) => updateStrategy(brand.id, field as StrategyTextField, e.target.value)}
                            data-testid={`strategy-${field}`}
                          />
                        ) : (
                          <RichTextEditor
                            id={id}
                            value={brand.strategy[field as StrategyTextField] ?? ''}
                            onChange={(html) => updateStrategy(brand.id, field as StrategyTextField, html)}
                            minRows={field === 'story' || field === 'audience' ? 6 : 3}
                            testId={`strategy-${field}`}
                            colors={colors}
                          />
                        )
                      }
                    </Field>
                  ),
                )}
              </div>
            </section>
          ))}

          <section id="direction-palettes" className="data-section">
            <div className="data-section__head">
              <div>
                <p className="eyebrow">Creative direction</p>
                <h2 className="display display--lg">Direction palettes</h2>
              </div>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  const id = addColorGroup(brand.id);
                  updateColorGroup(id, { name: 'Direction palette', biteOnly: true });
                }}
              >
                <Icon name="plus" /> Add direction palette
              </button>
            </div>
            <p className="muted" style={{ fontSize: 13.5, margin: '-4px 0 20px' }}>
              Proposed palettes for the Bite Guide’s creative directions. They’re for reference only and never appear in the
              Brand Guide. Pick one for each direction’s collage color strip.
            </p>
            {biteGroups.length === 0 ? <div className="empty"><p>No direction palettes yet.</p></div> : groupBlocks(biteGroups)}
          </section>

          <header className="data-part" id="brand-guide">
            <h2 className="display display--xl">Brand Guide</h2>
            <p className="muted">The finished visual identity: the colors and fonts the Brand Guide is built from.</p>
          </header>

          <section id="colors" className="data-section">
            <div className="data-section__head">
              <div>
                <p className="eyebrow">Visual identity</p>
                <h2 className="display display--lg">Colors</h2>
              </div>
              <button className="btn" type="button" onClick={() => addColorGroup(brand.id)}>
                <Icon name="plus" /> Add collection
              </button>
            </div>
            <p className="muted" style={{ fontSize: 13.5, margin: '-4px 0 20px' }}>
              Group colors into collections, like a core palette plus one per product line or flavor. The guide can show
              them all with headings, or just the collections you choose.
            </p>
            {guideGroups.length === 0 ? (
              <div className="empty">
                <p>No colors yet. Add the brand’s palette to use it in the guide.</p>
                <button className="btn" type="button" onClick={() => addColor(brand.id)}>
                  <Icon name="plus" /> Add a color
                </button>
              </div>
            ) : (
              groupBlocks(guideGroups)
            )}
          </section>

          <section id="typography" className="data-section">
            <div className="data-section__head">
              <div>
                <p className="eyebrow">Visual identity</p>
                <h2 className="display display--lg">Typography</h2>
              </div>
              <button className="btn" type="button" onClick={() => addTypeface(brand.id)}>
                <Icon name="plus" /> Add typeface
              </button>
            </div>
            {typefaces.length === 0 ? (
              <div className="empty">
                <p>No typefaces yet. Google Fonts load automatically by name.</p>
              </div>
            ) : (
              typefaces.map((t) => <TypefaceCard key={t.id} typeface={t} />)
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------- Colors -------------------------------- */

function HexInput({ value, onCommit, id }: { value: string; onCommit: (hex: string) => void; id: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const valid = normalizeHex(draft) !== null;
  return (
    <input
      id={id}
      className="input input--mono"
      value={draft}
      maxLength={7}
      aria-invalid={!valid}
      spellCheck={false}
      onChange={(e) => {
        setDraft(e.target.value);
        const hex = normalizeHex(e.target.value);
        if (hex && e.target.value.replace('#', '').length === 6) onCommit(hex);
      }}
      onBlur={() => {
        const hex = normalizeHex(draft);
        if (hex) onCommit(hex);
        else setDraft(value);
      }}
    />
  );
}

/** The color being dragged, so a collection knows whether it came from elsewhere (drag data can't be read until the drop). */
let draggingColor: { id: string; groupId: string } | null = null;

function ColorGroupBlock({
  group,
  upTo,
  downTo,
  total,
  colors,
}: {
  group: BrandColorGroup;
  /** Where moving up or down lands in the brand's full list of collections (null at either end of this list). */
  upTo: number | null;
  downTo: number | null;
  total: number;
  colors: BrandColor[];
}) {
  const { brand } = useWorkspaceBundle();
  const [confirm, setConfirm] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [overGroup, setOverGroup] = useState(false);
  const open = colors.find((c) => c.id === openId) ?? null;
  // Is the color being dragged from another collection?
  const fromElsewhere = () => !!draggingColor && draggingColor.groupId !== group.id;
  const clearDrag = () => {
    setDragId(null);
    setOverId(null);
    setOverGroup(false);
  };
  return (
    <div
      className="color-group"
      data-testid="color-group"
      data-drop={overGroup ? 'true' : undefined}
      onDragOver={(e) => {
        // From another collection, anywhere in this one is a drop spot (added at the end).
        if (!fromElsewhere()) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (!overGroup) setOverGroup(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverGroup(false);
      }}
      onDrop={(e) => {
        if (!fromElsewhere()) return;
        e.preventDefault();
        placeColor(draggingColor!.id, group.id);
        draggingColor = null;
        clearDrag();
      }}
    >
      <div className="color-group__head">
        <div className="color-group__titles">
          <input
            className="color-group__name"
            value={group.name}
            aria-label="Collection name"
            placeholder="Collection name"
            onChange={(e) => updateColorGroup(group.id, { name: e.target.value })}
          />
          <input
            className="color-group__desc"
            value={group.description}
            aria-label={`${group.name} description`}
            placeholder="Optional description, e.g. what this collection is used for"
            onChange={(e) => updateColorGroup(group.id, { description: e.target.value })}
          />
        </div>
        <div className="row" style={{ gap: 2 }}>
          {group.biteOnly ? null : (
            <span style={{ marginRight: 12 }}>
              <Switch checked={!!group.isMain} onChange={(v) => setMainColorGroup(group.id, v)} label="Main palette" />
            </span>
          )}
          <span style={{ marginRight: 12 }} title="A proposed palette for a Bite Guide creative direction, for reference only. Left out of the Brand Guide.">
            <Switch checked={!!group.biteOnly} onChange={(biteOnly) => updateColorGroup(group.id, { biteOnly })} label="Reference only" />
          </span>
          <span className="subtle" style={{ fontSize: 12, marginRight: 8 }}>
            {colors.length} color{colors.length === 1 ? '' : 's'}
          </span>
          <button className="icon-btn" type="button" aria-label={`Move ${group.name} up`} disabled={upTo === null} onClick={() => upTo !== null && moveColorGroup(group.id, upTo)}>
            <Icon name="up" />
          </button>
          <button className="icon-btn" type="button" aria-label={`Move ${group.name} down`} disabled={downTo === null} onClick={() => downTo !== null && moveColorGroup(group.id, downTo)}>
            <Icon name="down" />
          </button>
          <button className="icon-btn icon-btn--danger" type="button" aria-label={`Delete ${group.name}`} onClick={() => setConfirm(true)}>
            <Icon name="trash" />
          </button>
        </div>
      </div>
      <div className="color-cards" role="list" aria-label={`${group.name || 'Collection'} colors`}>
        {colors.map((c) => (
          <div
            key={c.id}
            role="listitem"
            className="color-card-wrap"
            data-dragging={dragId === c.id ? 'true' : undefined}
            data-over={overId === c.id && dragId !== c.id ? 'true' : undefined}
            draggable
            data-insert={overId === c.id && fromElsewhere() ? 'true' : undefined}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/x-color', c.id);
              e.dataTransfer.effectAllowed = 'move';
              draggingColor = { id: c.id, groupId: group.id };
              setDragId(c.id);
            }}
            onDragEnd={() => {
              draggingColor = null;
              clearDrag();
            }}
            onDragOver={(e) => {
              if (!Array.from(e.dataTransfer.types).includes('text/x-color')) return;
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = 'move';
              setOverId(c.id);
              if (fromElsewhere() && !overGroup) setOverGroup(true);
            }}
            onDragLeave={() => setOverId((o) => (o === c.id ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const from = e.dataTransfer.getData('text/x-color');
              // Same collection: swap. From another collection: slide in here, nothing swaps.
              if (from && fromElsewhere()) placeColor(from, group.id, colors.indexOf(c));
              else if (from) swapColors(from, c.id);
              draggingColor = null;
              clearDrag();
            }}
          >
            <button
              type="button"
              className="color-card"
              aria-pressed={c.id === openId}
              aria-label={`${c.name}, ${c.hex}. Edit`}
              onClick={() => setOpenId(c.id === openId ? null : c.id)}
              data-testid="color-card"
            >
              <span className="color-card__swatch" style={{ background: c.hex, color: inkFor(c.hex) }}>
                {group.biteOnly ? null : <span className="color-card__role">{c.role}</span>}
                <Icon name="grip" className="color-card__grip" />
              </span>
              <span className="color-card__body">
                <span className="color-card__name">{c.name}</span>
                <span className="color-card__hex">{c.hex}</span>
              </span>
            </button>
          </div>
        ))}
        <button
          type="button"
          className="color-card color-card--add"
          onClick={() => setOpenId(addColor(brand.id, group.id))}
          aria-label={`Add color to ${group.name || 'this collection'}`}
        >
          <Icon name="plus" />
          <span>Add color</span>
        </button>
      </div>
      {colors.length > 1 || total > 1 ? (
        <p className="field__hint color-cards__hint">
          {colors.length > 1 ? 'Drag a card onto another to swap them. ' : ''}
          {total > 1 ? 'Drag a color into another collection to move it there. ' : ''}Click a card to edit it.
        </p>
      ) : null}
      {open ? (
        <div className="color-editor">
          <ColorRow key={open.id} color={open} index={colors.indexOf(open)} total={colors.length} onDone={() => setOpenId(null)} onDuplicated={setOpenId} />
        </div>
      ) : null}
      {confirm ? (
        <ConfirmDialog
          title={`Delete “${group.name}”?`}
          body={
            colors.length === 0
              ? 'This collection is empty.'
              : total > 1
                ? `Its ${colors.length} color${colors.length === 1 ? '' : 's'} will move to the first remaining collection.`
                : `This is the only collection, so its ${colors.length} color${colors.length === 1 ? '' : 's'} will be deleted too.`
          }
          confirmLabel="Delete collection"
          onClose={() => setConfirm(false)}
          onConfirm={() => deleteColorGroup(group.id, total <= 1)}
        />
      ) : null}
    </div>
  );
}

function ColorRow({
  color,
  index,
  total,
  onDone,
  onDuplicated,
}: {
  color: BrandColor;
  index: number;
  total: number;
  onDone?: () => void;
  onDuplicated?: (id: string) => void;
}) {
  const bundle = useWorkspaceBundle();
  const [confirm, setConfirm] = useState(false);
  const usedIn = sectionsUsingColor(bundle, color.id);
  const onWhite = contrastRatio(color.hex, '#FFFFFF');
  const onBlack = contrastRatio(color.hex, '#000000');
  return (
    <div className="color-row" data-testid="color-row">
      <div className="color-row__chip" style={{ background: color.hex, color: inkFor(color.hex) }}>
        <input
          type="color"
          value={color.hex.toLowerCase()}
          aria-label={`Pick ${color.name}`}
          onChange={(e) => updateColor(color.id, { hex: e.target.value })}
        />
        <span>Click to pick</span>
      </div>
      <div className="color-row__fields">
        <div className="wide">
          <Field label="Name">
            {(id) => (
              <input
                id={id}
                className="input"
                value={color.name}
                maxLength={60}
                onChange={(e) => updateColor(color.id, { name: e.target.value })}
              />
            )}
          </Field>
        </div>
        <Field label="Collection">
          {(id) => (
            <select id={id} className="select" value={color.groupId ?? ''} onChange={(e) => setColorGroup(color.id, e.target.value)}>
              {bundle.colorGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name || 'Untitled collection'}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Role">
          {(id) => (
            <select
              id={id}
              className="select"
              value={color.role}
              onChange={(e) => updateColor(color.id, { role: e.target.value as ColorRole })}
            >
              <option value="primary">Primary</option>
              <option value="secondary">Secondary</option>
              <option value="accent">Accent</option>
              <option value="neutral">Neutral</option>
            </select>
          )}
        </Field>
        <Field label="HEX">{(id) => <HexInput id={id} value={color.hex} onCommit={(hex) => updateColor(color.id, { hex })} />}</Field>
        <Field label="RGB" aside={<span className="subtle">auto</span>}>
          {(id) => <input id={id} className="input input--mono" value={rgbString(color.hex)} readOnly tabIndex={-1} />}
        </Field>
        <div className="wide">
        <Field label="CMYK" aside={<span className="subtle">optional</span>}>
          {(id) => (
            <input
              id={id}
              className="input input--mono"
              placeholder="0, 0, 0, 100"
              value={color.cmyk}
              onChange={(e) => updateColor(color.id, { cmyk: e.target.value })}
            />
          )}
        </Field>
        </div>
        <div className="wide">
        <Field label="Pantone C" aside={<span className="subtle">optional</span>}>
          {(id) => (
            <input
              id={id}
              className="input"
              placeholder="PMS 2766 C"
              value={color.pantoneCoated}
              onChange={(e) => updateColor(color.id, { pantoneCoated: e.target.value })}
            />
          )}
        </Field>
        </div>
        <div className="wide">
        <Field label="Pantone U" aside={<span className="subtle">optional</span>}>
          {(id) => (
            <input
              id={id}
              className="input"
              placeholder="PMS 2766 U"
              value={color.pantoneUncoated}
              onChange={(e) => updateColor(color.id, { pantoneUncoated: e.target.value })}
            />
          )}
        </Field>
        </div>
        <div className="full">
          <Field label="Usage notes">
            {(id) => (
              <input
                id={id}
                className="input"
                value={color.usage}
                onChange={(e) => updateColor(color.id, { usage: e.target.value })}
              />
            )}
          </Field>
        </div>
        <div className="full contrast">
          <span>
            On white {onWhite.toFixed(1)}:1 · <strong>{wcagLabel(onWhite)}</strong>
          </span>
          <span>
            On black {onBlack.toFixed(1)}:1 · <strong>{wcagLabel(onBlack)}</strong>
          </span>
          <span>{usedIn.length ? `Used in ${usedIn.map((s) => s.title).join(', ')}` : 'Not used in the guide yet'}</span>
        </div>
      </div>
      <div className="color-row__side">
        {onDone ? (
          <button className="icon-btn" type="button" aria-label="Close" onClick={onDone}>
            <Icon name="close" />
          </button>
        ) : null}
        <button className="icon-btn" type="button" aria-label={`Move ${color.name} earlier`} disabled={index === 0} onClick={() => moveColor(color.id, index - 1)}>
          <Icon name="left" />
        </button>
        <button className="icon-btn" type="button" aria-label={`Move ${color.name} later`} disabled={index === total - 1} onClick={() => moveColor(color.id, index + 1)}>
          <Icon name="right" />
        </button>
        <button
          className="icon-btn"
          type="button"
          aria-label={`Duplicate ${color.name}`}
          title="Duplicate"
          onClick={() => {
            const id = duplicateColor(color.id);
            if (id) onDuplicated?.(id);
          }}
          data-testid="color-duplicate"
        >
          <Icon name="duplicate" />
        </button>
        <button className="icon-btn icon-btn--danger" type="button" aria-label={`Delete ${color.name}`} onClick={() => setConfirm(true)}>
          <Icon name="trash" />
        </button>
      </div>
      {confirm ? (
        <ConfirmDialog
          title={`Delete ${color.name}?`}
          body={
            usedIn.length
              ? `It’s used in ${usedIn.length} section${usedIn.length === 1 ? '' : 's'}. Those sections will fall back to their defaults.`
              : 'It isn’t used anywhere in the guide.'
          }
          confirmLabel="Delete color"
          onClose={() => setConfirm(false)}
          onConfirm={() => deleteColor(color.id)}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------- Typefaces ------------------------------- */

function StylePicker({ typeface: t }: { typeface: BrandTypeface }) {
  const isGoogle = t.source === 'google';
  const avail = useGoogleStyleAvailability(t.family, isGoogle);
  const found = isGoogle && avail.status === 'done' && avail.weights.length > 0;
  const notFound = isGoogle && avail.status === 'done' && avail.weights.length === 0;

  // Import the family's styles the first time we learn which ones it has.
  useEffect(() => {
    if (!found || avail.family !== t.family.trim() || t.stylesImportedFor === avail.family) return;
    updateTypeface(t.id, { weights: avail.weights, stylesImportedFor: avail.family });
  }, [found, avail.family, avail.weights, t.family, t.id, t.stylesImportedFor]);

  const options: number[] = found ? avail.weights : [...ALL_WEIGHTS];
  const toggle = (w: number) => {
    const next = t.weights.includes(w) ? t.weights.filter((x) => x !== w) : [...t.weights, w].sort((a, b) => a - b);
    if (next.length) updateTypeface(t.id, { weights: next });
  };
  const status = !isGoogle
    ? 'Choose the styles this brand uses.'
    : avail.status === 'checking'
      ? 'Looking up styles on Google Fonts…'
      : avail.status === 'unreachable'
        ? 'Couldn’t reach Google Fonts, so all styles are listed.'
        : found
          ? `Imported ${avail.weights.length} style${avail.weights.length === 1 ? '' : 's'} from Google Fonts. Deselect any the brand doesn’t use.`
          : '';
  return (
    <div className="field">
      <div className="field__label">
        <span>Styles</span>
      </div>
      <div className="style-chips" role="group" aria-label={`${t.family} styles`}>
        {options.map((w) => (
          <button
            key={w}
            type="button"
            className="style-chip"
            aria-pressed={t.weights.includes(w)}
            title={`${WEIGHT_NAMES[w]} (${w})`}
            onClick={() => toggle(w)}
            style={{ fontFamily: fontStack(t), fontWeight: w }}
          >
            <span>{WEIGHT_NAMES[w]}</span>
            <small>{w}</small>
          </button>
        ))}
      </div>
      {notFound ? (
        <span className="field__error">“{t.family}” wasn’t found on Google Fonts. Check the spelling, or change Source.</span>
      ) : status ? (
        <span className="field__hint">{status}</span>
      ) : null}
    </div>
  );
}

function TypefaceCard({ typeface: t }: { typeface: BrandTypeface }) {
  const [confirm, setConfirm] = useState(false);
  const styles = t.weights.map((w) => styleName(w, false));
  return (
    <div className="type-card" data-testid="type-card">
      <div>
        <p className="eyebrow" style={{ marginBottom: 10 }}>
          {t.role} · {t.source === 'google' ? 'Google Fonts' : t.source}
        </p>
        <div className="type-card__preview" style={{ fontFamily: fontStack(t), fontWeight: t.weights[t.weights.length - 1] }}>
          {t.family || 'Untitled'}
        </div>
        <p style={{ fontFamily: fontStack(t), marginTop: 12, fontSize: 15 }}>{t.sampleText}</p>
        <p className="subtle" style={{ fontSize: 12.5, marginTop: 10 }}>
          {styles.join(' · ')}
        </p>
        {t.source !== 'google' ? (
          <p className="field__hint" style={{ marginTop: 10 }}>
            Commercial fonts show in the guide once their web font files are uploaded (Phase 2). Until then the fallback
            font is used.
          </p>
        ) : null}
      </div>
      <div>
        <div className="grid-2">
          <Field label="Family" hint={t.source === 'google' ? 'Type the name exactly as on Google Fonts.' : undefined}>
            {(id) => (
              <input
                id={id}
                className="input"
                value={t.family}
                onChange={(e) => {
                  const family = e.target.value;
                  updateTypeface(t.id, {
                    family,
                    ...(t.source === 'google' && (!t.acquisitionUrl || t.acquisitionUrl.startsWith('https://fonts.google.com/'))
                      ? { acquisitionUrl: family.trim() ? googleSpecimenUrl(family) : '' }
                      : {}),
                  });
                }}
              />
            )}
          </Field>
          <Field label="Role">
            {(id) => (
              <select id={id} className="select" value={t.role} onChange={(e) => updateTypeface(t.id, { role: e.target.value as TypefaceRole })}>
                <option value="heading">Heading</option>
                <option value="body">Body</option>
                <option value="accent">Accent</option>
              </select>
            )}
          </Field>
        </div>
        <div style={{ marginTop: 12 }}>
          <StylePicker typeface={t} />
        </div>
        <div className="grid-2" style={{ margin: '12px 0 16px' }}>
          <Field label="Source">
            {(id) => (
              <select id={id} className="select" value={t.source} onChange={(e) => updateTypeface(t.id, { source: e.target.value as TypefaceSource })}>
                <option value="google">Google Fonts</option>
                <option value="adobe">Adobe Fonts</option>
                <option value="commercial">Commercial foundry</option>
                <option value="system">System font</option>
              </select>
            )}
          </Field>
          <Field label="Where to get it">
            {(id) => (
              <input
                id={id}
                className="input"
                type="url"
                value={t.acquisitionUrl}
                placeholder="https://"
                onChange={(e) => updateTypeface(t.id, { acquisitionUrl: e.target.value })}
              />
            )}
          </Field>
        </div>
        <Field label="Sample text">
          {(id) => <input id={id} className="input" value={t.sampleText} onChange={(e) => updateTypeface(t.id, { sampleText: e.target.value })} />}
        </Field>
        <Field label="Usage notes">
          {(id) => <input id={id} className="input" value={t.usage} onChange={(e) => updateTypeface(t.id, { usage: e.target.value })} />}
        </Field>

        <div className="license-box">
          <div className="field__label" style={{ marginBottom: 6 }}>
            <span>
              <Icon name="lock" /> Licence
            </span>
            <span className="subtle">Studio only · never shown to clients</span>
          </div>
          <textarea
            className="textarea"
            rows={2}
            style={{ minHeight: 56 }}
            placeholder="e.g. Desktop + Web licence, 5 seats, bought from MyFonts 2026, order #12345"
            aria-label="Licence notes"
            value={t.licenseNotes}
            onChange={(e) => updateTypeface(t.id, { licenseNotes: e.target.value })}
          />
          <FontFiles t={t} />
        </div>
      </div>
      <div className="color-row__side" style={{ flexDirection: 'column' }}>
        <button className="icon-btn" type="button" aria-label={`Add another ${t.family}`} title="Add this family again (another role or styles)" onClick={() => duplicateTypeface(t.id)}>
          <Icon name="duplicate" />
        </button>
        <button className="icon-btn icon-btn--danger" type="button" aria-label={`Delete ${t.family}`} onClick={() => setConfirm(true)}>
          <Icon name="trash" />
        </button>
      </div>
      {confirm ? (
        <ConfirmDialog
          title={`Delete ${t.family}?`}
          body="Sections and the guide theme using it will fall back to the default font."
          confirmLabel="Delete typeface"
          onClose={() => setConfirm(false)}
          onConfirm={() => deleteTypeface(t.id)}
        />
      ) : null}
    </div>
  );
}

/* -------------------------------- Pillars -------------------------------- */

function PillarsEditor() {
  const { brand } = useWorkspaceBundle();
  const pillars = brand.pillars ?? [];
  return (
    <div className="field" style={{ marginTop: 16 }}>
      <div className="field__label">
        <span>{STRATEGY_LABELS.pillars}</span>
        <span className="subtle">{pillars.length ? `${pillars.length}` : ''}</span>
      </div>
      <span className="field__hint" style={{ marginTop: -2 }}>
        The few ideas everything the brand does should support.
      </span>
      <div className="pillar-list">
        {pillars.map((p, i) => (
          <div key={p.id} className="pillar-row" data-testid="pillar-row">
            <div className="pillar-row__fields">
              <input
                className="input"
                placeholder="Pillar name"
                aria-label={`Pillar ${i + 1} name`}
                value={p.title}
                maxLength={80}
                onChange={(e) => updatePillar(brand.id, p.id, { title: e.target.value })}
              />
              <textarea
                className="textarea"
                rows={2}
                style={{ minHeight: 60 }}
                placeholder="What it means in practice"
                aria-label={`Pillar ${i + 1} description`}
                value={p.description}
                onChange={(e) => updatePillar(brand.id, p.id, { description: e.target.value })}
              />
            </div>
            <div className="color-row__side">
              <button className="icon-btn" type="button" aria-label={`Move pillar ${i + 1} up`} disabled={i === 0} onClick={() => movePillar(brand.id, p.id, i - 1)}>
                <Icon name="up" />
              </button>
              <button className="icon-btn" type="button" aria-label={`Move pillar ${i + 1} down`} disabled={i === pillars.length - 1} onClick={() => movePillar(brand.id, p.id, i + 1)}>
                <Icon name="down" />
              </button>
              <button className="icon-btn icon-btn--danger" type="button" aria-label={`Remove pillar ${i + 1}`} onClick={() => removePillar(brand.id, p.id)}>
                <Icon name="trash" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div>
        <button className="btn btn--sm" type="button" onClick={() => addPillar(brand.id)}>
          <Icon name="plus" /> Add pillar
        </button>
      </div>
    </div>
  );
}

function FontFiles({ t }: { t: BrandTypeface }) {
  const files = t.fontFiles ?? [];
  const lic = t.licenseFile ?? null;
  return (
    <>
      {files.length ? (
        <ul className="file-list" style={{ marginTop: 10 }} data-testid="font-files">
          {files.map((f) => (
            <li key={f.id}>
              <span className="file-list__fmt">{(/\.([a-z0-9]+)$/i.exec(f.fileName)?.[1] ?? 'FILE').toUpperCase()}</span>
              <span className="file-list__path" title={f.fileName}>
                {f.fileName}
              </span>
              <span className="subtle">{formatBytes(f.bytes)}</span>
              <button
                className="icon-btn icon-btn--danger"
                type="button"
                aria-label={`Remove ${f.fileName}`}
                onClick={() => {
                  updateTypeface(t.id, { fontFiles: files.filter((x) => x.id !== f.id) });
                  void deleteStored(f.stored);
                }}
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {lic ? (
        <ul className="file-list" style={{ marginTop: 6 }} data-testid="license-file">
          <li>
            <span className="file-list__fmt">
              <Icon name="lock" />
            </span>
            <span className="file-list__path" title={lic.fileName}>
              {lic.fileName}
            </span>
            <a className="icon-btn" href={storedFileUrl(lic)} download={lic.fileName} aria-label={`Download ${lic.fileName}`}>
              <Icon name="download" />
            </a>
            <button
              className="icon-btn icon-btn--danger"
              type="button"
              aria-label={`Remove ${lic.fileName}`}
              onClick={() => {
                updateTypeface(t.id, { licenseFile: null, shareLicense: false });
                void deleteStored(lic.stored);
              }}
            >
              <Icon name="trash" />
            </button>
          </li>
        </ul>
      ) : null}
      <div className="row row--wrap" style={{ marginTop: 10 }}>
        <UploadButton
          small
          multiple
          accept=".otf,.ttf,.woff,.woff2,.zip,font/*"
          testId="upload-font-files"
          onFiles={async (picked, progress) => {
            const added = [];
            for (const f of picked) {
              added.push(await uploadRef(f));
              progress({ done: added.length, total: picked.length });
            }
            const latest = getDatabase().brandTypefaces.find((x) => x.id === t.id)?.fontFiles ?? [];
            updateTypeface(t.id, { fontFiles: [...latest, ...added] });
            return `Added ${added.length} font ${added.length === 1 ? 'file' : 'files'}.`;
          }}
        >
          Upload font files
        </UploadButton>
        <UploadButton
          small
          accept=".pdf,.txt,.md,.html,.doc,.docx,image/*"
          testId="upload-license"
          onFiles={async (picked) => {
            const ref = await uploadRef(picked[0], { private: true });
            if (lic) void deleteStored(lic.stored);
            updateTypeface(t.id, { licenseFile: ref });
            return 'Licence uploaded.';
          }}
        >
          {lic ? 'Replace licence' : 'Upload licence'}
        </UploadButton>
      </div>
      <div className="stack-sm" style={{ marginTop: 12 }}>
        {files.length ? (
          <>
            <Switch
              checked={t.showInGuides !== false}
              onChange={(v) => updateTypeface(t.id, { showInGuides: v })}
              label="Show the guide in this font"
            />
            <p className="field__hint">Uses the uploaded files on the guide pages and in the PDF. Check that the font’s licence covers web use.</p>
          </>
        ) : null}
        <Switch
          checked={t.filesDownloadable}
          onChange={(v) => updateTypeface(t.id, { filesDownloadable: v })}
          label="Licence allows clients to download the font files"
        />
        {lic ? (
          <Switch
            checked={!!t.shareLicense}
            onChange={(v) => updateTypeface(t.id, { shareLicense: v })}
            label="Include the licence document in the client’s download"
          />
        ) : null}
      </div>
    </>
  );
}
