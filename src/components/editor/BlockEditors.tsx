'use client';
import { defaultVariant, isPreviewable, variantsOf } from '@/lib/assets';
import Link from 'next/link';
import { AssetThumb } from '@/components/ui/AssetThumb';
import { Icon } from '@/components/ui/Icon';
import { Field, Segmented, Switch } from '@/components/ui/primitives';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import { BLOCK_INFO } from '@/lib/model/templates';
import { richTextToPlain } from '@/lib/richtext';
import {
  ASSET_CATEGORIES,
  ASSET_CATEGORY_LABELS,
  LIST_STRATEGY_FIELDS,
  STRATEGY_GROUPS,
  STRATEGY_LABELS,
  type BlockDataMap,
  type BlockKind,
  type BlockOf,
  type BrandAsset,
  type ContentBlock,
  type StrategyField,
  LOGO_MISUSE_KINDS,
  LOGO_MISUSE_LABELS,
  type LogoMisuseKind,
  type TypeLevel,
} from '@/lib/model/types';
import { DEFAULT_TYPE_LEVELS } from '@/lib/model/templates';
import { colorPairs, nearestWeight, pairingColors, resolveLevelFace } from '@/components/guide/rule-blocks';
import { createId } from '@/lib/utils';
import { WEIGHT_NAMES } from '@/lib/fonts';
import { CollageEditor, CompareEditor } from './CollageEditors';
import { BiteCoverEditor, CardsEditor, ContentsEditor, PackagesEditor, StudioPageEditor, TableEditor } from './BiteEditors';
import { updateBlock } from '@/lib/store/actions';
import { choiceFor, colorChoices, type BrandBundle } from '@/lib/store/selectors';

type EditorProps<K extends BlockKind> = { block: BlockOf<K>; bundle: BrandBundle };

function set<K extends BlockKind>(block: BlockOf<K>, patch: Partial<BlockDataMap[K]>) {
  updateBlock(block.id, block.kind as K, patch);
}

/** One-line description of a block for its collapsed card. */
export function blockSummary(block: ContentBlock, bundle: BrandBundle): string {
  switch (block.kind) {
    case 'heading':
      return block.data.text || 'Empty';
    case 'text':
      return richTextToPlain(block.data.text).slice(0, 80) || 'Empty';
    case 'strategy':
      return STRATEGY_LABELS[block.data.field];
    case 'image':
      return bundle.assets.find((a) => a.id === block.data.assetId)?.name ?? 'No image chosen';
    case 'logos':
    case 'gallery':
      return `${block.data.assetIds.length} file${block.data.assetIds.length === 1 ? '' : 's'}`;
    case 'palette':
      return block.data.colorIds !== null
        ? `${block.data.colorIds.length} colors`
        : block.data.groupIds
          ? `${block.data.groupIds.length} collection${block.data.groupIds.length === 1 ? '' : 's'}`
          : 'All collections';
    case 'typography':
      return block.data.typefaceIds === null ? 'All typefaces' : `${block.data.typefaceIds.length} typefaces`;
    case 'usage':
      return `${block.data.dos.filter(Boolean).length} do · ${block.data.donts.filter(Boolean).length} don’t`;
    case 'assetLibrary':
      return block.data.categories === null ? 'All files' : `${block.data.categories.length} categories`;
    case 'icons':
      return block.data.assetIds === null ? 'All icons' : `${block.data.assetIds.length} icons`;
    case 'logoRules':
      return [block.data.showClearSpace && 'Clear space', block.data.showMinSize && 'Minimum size', block.data.showMisuse && `${block.data.misuse.length} misuse examples`]
        .filter(Boolean)
        .join(' · ') || 'Nothing shown';
    case 'colorPairings':
      return block.data.mode === 'auto' ? 'Every accessible combination' : `${block.data.pairs.length} pairings`;
    case 'typeScale':
      return `${block.data.levels.length} levels`;
    case 'cards':
      return block.data.items.map((i) => i.title).filter(Boolean).slice(0, 3).join(' · ') || 'No items';
    case 'table':
      return `${block.data.rows.length} rows · ${block.data.columns.length} columns`;
    case 'biteCover':
      return block.data.preparedFor || 'Cover';
    case 'studioPage':
      return block.data.page === 'intro' ? 'Brand with bite (from Settings)' : 'Closing (from Settings)';
    case 'contents':
      return 'Lists the pages that follow';
    case 'packages':
      return block.data.packages.map((p) => p.name).join(' · ') || 'No packages';
    case 'collage':
      return `${block.data.tiles.length} image${block.data.tiles.length === 1 ? '' : 's'} · ${block.data.notes.length} note${block.data.notes.length === 1 ? '' : 's'}`;
    case 'compare':
      return 'Lines up the creative directions';
  }
}

export function BlockEditor({ block, bundle }: { block: ContentBlock; bundle: BrandBundle }) {
  switch (block.kind) {
    case 'heading':
      return <HeadingEditor block={block} bundle={bundle} />;
    case 'text':
      return <TextEditor block={block} bundle={bundle} />;
    case 'strategy':
      return <StrategyEditor block={block} bundle={bundle} />;
    case 'image':
      return <ImageEditor block={block} bundle={bundle} />;
    case 'logos':
      return <LogosEditor block={block} bundle={bundle} />;
    case 'palette':
      return <PaletteEditor block={block} bundle={bundle} />;
    case 'typography':
      return <TypographyEditor block={block} bundle={bundle} />;
    case 'usage':
      return <UsageEditor block={block} bundle={bundle} />;
    case 'gallery':
      return <GalleryEditor block={block} bundle={bundle} />;
    case 'assetLibrary':
      return <LibraryEditor block={block} bundle={bundle} />;
    case 'icons':
      return <IconsEditor block={block} bundle={bundle} />;
    case 'logoRules':
      return <LogoRulesEditor block={block} bundle={bundle} />;
    case 'colorPairings':
      return <ColorPairingsEditor block={block} bundle={bundle} />;
    case 'typeScale':
      return <TypeScaleEditor block={block} bundle={bundle} />;
    case 'cards':
      return <CardsEditor block={block} bundle={bundle} />;
    case 'table':
      return <TableEditor block={block} bundle={bundle} />;
    case 'biteCover':
      return <BiteCoverEditor block={block} bundle={bundle} />;
    case 'studioPage':
      return <StudioPageEditor block={block} bundle={bundle} />;
    case 'contents':
      return <ContentsEditor block={block} bundle={bundle} />;
    case 'packages':
      return <PackagesEditor block={block} bundle={bundle} />;
    case 'collage':
      return <CollageEditor block={block} bundle={bundle} />;
    case 'compare':
      return <CompareEditor block={block} bundle={bundle} />;
  }
}

export { BLOCK_INFO };

/* ----------------------------------------------------------------------- */

function HeadingEditor({ block }: EditorProps<'heading'>) {
  return (
    <>
      <Switch
        checked={block.data.showEyebrow !== false}
        onChange={(showEyebrow) => set(block, { showEyebrow })}
        label="Show the section title above (eyebrow)"
      />
      <Switch
        checked={!!block.data.beside}
        onChange={(beside) => set(block, { beside })}
        label="Put the next block beside this heading (multi-column layouts)"
      />
      <Field label="Heading">
        {(id) => (
          <textarea
            id={id}
            className="textarea"
            rows={2}
            style={{ minHeight: 60 }}
            value={block.data.text}
            onChange={(e) => set(block, { text: e.target.value })}
            data-testid="heading-input"
          />
        )}
      </Field>
      <div className="field">
        <span className="field__label">Size</span>
        <Segmented
          label="Heading size"
          block
          value={block.data.size}
          onChange={(size) => set(block, { size })}
          options={[
            { value: 'display', label: 'Display' },
            { value: 'large', label: 'Large' },
            { value: 'medium', label: 'Medium' },
          ]}
        />
      </div>
    </>
  );
}

function TextEditor({ block, bundle }: EditorProps<'text'>) {
  return (
    <>
      <Field label="Text">
        {(id) => (
          <RichTextEditor id={id} value={block.data.text} onChange={(text) => set(block, { text })} testId="text-input" minRows={5} colors={bundle.colors} choices={colorChoices(bundle)} />
        )}
      </Field>
      <Switch
        checked={!!block.data.columns}
        onChange={(columns) => set(block, { columns })}
        label="Put each subheading in its own column"
      />
      <div className="field">
        <span className="field__label">Style</span>
        <Segmented
          label="Text style"
          block
          value={block.data.emphasis}
          onChange={(emphasis) => set(block, { emphasis })}
          options={[
            { value: 'body', label: 'Body' },
            { value: 'lead', label: 'Lead' },
          ]}
        />
      </div>
    </>
  );
}

function StrategyEditor({ block, bundle }: EditorProps<'strategy'>) {
  const isList = LIST_STRATEGY_FIELDS.includes(block.data.field);
  return (
    <>
      <Field label="Show">
        {(id) => (
          <select id={id} className="select" value={block.data.field} onChange={(e) => set(block, { field: e.target.value as StrategyField })}>
            {STRATEGY_GROUPS.map((g) => (
              <optgroup key={g.id} label={g.label}>
                {g.fields.map((f) => (
                  <option key={f} value={f}>
                    {STRATEGY_LABELS[f]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        )}
      </Field>
      {isList ? (
        <div className="field">
          <span className="field__label">List style</span>
          <Segmented
            label="List style"
            block
            value={block.data.listStyle ?? 'chips'}
            onChange={(listStyle) => set(block, { listStyle })}
            options={[
              { value: 'chips', label: 'Tags' },
              { value: 'words', label: 'Large words' },
            ]}
          />
        </div>
      ) : null}
      <Switch checked={block.data.showLabel} onChange={(showLabel) => set(block, { showLabel })} label="Show heading" />
      {block.data.showLabel ? (
        <Field label="Heading">
          {(id) => (
            <input
              id={id}
              className="input"
              value={block.data.label ?? ''}
              placeholder={STRATEGY_LABELS[block.data.field]}
              onChange={(e) => set(block, { label: e.target.value })}
              data-testid="strategy-label"
            />
          )}
        </Field>
      ) : null}
      {!isList && block.data.field !== 'pillars' ? (
        <Switch
          checked={!!block.data.columns}
          onChange={(columns) => set(block, { columns })}
          label="Put each subheading in its own column"
        />
      ) : null}
      <p className="field__hint">
        Text comes from brand data, so it stays in sync everywhere.{' '}
        <Link href={`/studio/brands/${bundle.brand.id}/brand#${STRATEGY_GROUPS.find((g) => g.fields.includes(block.data.field))?.id ?? 'story'}`}>
          Edit in Brand Data →
        </Link>
      </p>
    </>
  );
}

function AssetPicker({
  assets,
  selected,
  onToggle,
  multiple,
}: {
  assets: BrandAsset[];
  selected: string[];
  onToggle: (id: string) => void;
  multiple: boolean;
}) {
  if (!assets.length) return <p className="field__hint">No previewable assets in the library yet.</p>;
  return (
    <div className="asset-pick" role="group" aria-label={multiple ? 'Choose files' : 'Choose a file'}>
      {assets.map((a) => {
        const idx = selected.indexOf(a.id);
        return (
          <button
            key={a.id}
            type="button"
            className="asset-pick__btn"
            aria-pressed={idx >= 0}
            title={a.published ? a.name : `${a.name} (hidden from clients)`}
            aria-label={a.name}
            onClick={() => onToggle(a.id)}
          >
            <AssetThumb asset={a} />
            {idx >= 0 && multiple ? <span className="asset-pick__order">{idx + 1}</span> : null}
            {idx >= 0 ? (
              <span className="asset-pick__check">
                <Icon name="check" />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

const previewable = (bundle: BrandBundle) => bundle.assets.filter((a) => isPreviewable(a));
const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function ImageEditor({ block, bundle }: EditorProps<'image'>) {
  return (
    <>
      <div className="field">
        <span className="field__label">Image</span>
        <AssetPicker
          assets={previewable(bundle)}
          selected={block.data.assetId ? [block.data.assetId] : []}
          multiple={false}
          onToggle={(id) => set(block, { assetId: block.data.assetId === id ? null : id, variant: undefined })}
        />
      </div>
      {(() => {
        const asset = bundle.assets.find((a) => a.id === block.data.assetId);
        const variants = asset ? variantsOf(asset) : [];
        return variants.length > 1 ? (
          <Field label="Color version">
            {(id) => (
              <select id={id} className="select" value={block.data.variant ?? defaultVariant(asset!)} onChange={(e) => set(block, { variant: e.target.value })}>
                {variants.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null;
      })()}
      <Field label="Caption">
        {(id) => <input id={id} className="input" value={block.data.caption} onChange={(e) => set(block, { caption: e.target.value })} />}
      </Field>
      <div className="field">
        <span className="field__label">Fit</span>
        <Segmented
          label="Image fit"
          block
          value={block.data.fit}
          onChange={(fit) => set(block, { fit })}
          options={[
            { value: 'contain', label: 'Show whole' },
            { value: 'cover', label: 'Fill frame' },
          ]}
        />
      </div>
    </>
  );
}

function LogosEditor({ block, bundle }: EditorProps<'logos'>) {
  return (
    <>
      <div className="field">
        <span className="field__label">Logos, in order</span>
        <AssetPicker
          assets={previewable(bundle)}
          selected={block.data.assetIds}
          multiple
          onToggle={(id) => set(block, { assetIds: toggle(block.data.assetIds, id) })}
        />
      </div>
      <Switch checked={block.data.showDownloads} onChange={(showDownloads) => set(block, { showDownloads })} label="Show download buttons" />
    </>
  );
}

function GalleryEditor({ block, bundle }: EditorProps<'gallery'>) {
  return (
    <>
      <div className="field">
        <span className="field__label">Images, in order</span>
        <AssetPicker
          assets={previewable(bundle)}
          selected={block.data.assetIds}
          multiple
          onToggle={(id) => set(block, { assetIds: toggle(block.data.assetIds, id) })}
        />
      </div>
      <div className="field">
        <span className="field__label">Columns</span>
        <Segmented
          label="Gallery columns"
          block
          value={String(block.data.columns) as '2' | '3' | '4'}
          onChange={(v) => set(block, { columns: Number(v) as 2 | 3 | 4 })}
          options={[
            { value: '2', label: '2' },
            { value: '3', label: '3' },
            { value: '4', label: '4' },
          ]}
        />
      </div>
    </>
  );
}

function PaletteEditor({ block, bundle }: EditorProps<'palette'>) {
  const mode = block.data.colorIds !== null ? 'pick' : block.data.groupIds ? 'collections' : 'all';
  return (
    <>
      <div className="field">
        <span className="field__label">Show</span>
        <Segmented
          label="Which colors"
          block
          value={mode}
          onChange={(m) => {
            if (m === 'all') set(block, { colorIds: null, groupIds: null });
            if (m === 'collections') set(block, { colorIds: null, groupIds: bundle.colorGroups.slice(0, 1).map((g) => g.id) });
            if (m === 'pick') set(block, { colorIds: colorChoices(bundle).map((c) => c.id), groupIds: null });
          }}
          options={[
            { value: 'all', label: 'All collections' },
            { value: 'collections', label: 'Some' },
            { value: 'pick', label: 'Pick colors' },
          ]}
        />
      </div>
      {mode === 'collections' ? (
        <div className="toggle-list">
          {bundle.colorGroups.map((g) => (
            <label key={g.id} className="check">
              <input
                type="checkbox"
                checked={block.data.groupIds!.includes(g.id)}
                onChange={() => set(block, { groupIds: toggle(block.data.groupIds!, g.id) })}
              />
              <span className="toggle-row">
                <span className="dots">
                  {bundle.colors
                    .filter((c) => c.groupId === g.id)
                    .slice(0, 5)
                    .map((c) => (
                      <span key={c.id} className="dot" style={{ background: c.hex }} />
                    ))}
                </span>
                {g.name}
              </span>
            </label>
          ))}
        </div>
      ) : null}
      {mode === 'pick' ? (
        <div className="toggle-list">
          {colorChoices(bundle).map((c) => {
            // Stored ids may point at a copy of this color in another collection.
            const same = block.data.colorIds!.filter((id) => choiceFor(bundle, id)?.id === c.id);
            return (
            <label key={c.id} className="check">
              <input
                type="checkbox"
                checked={same.length > 0}
                onChange={() =>
                  set(block, { colorIds: same.length ? block.data.colorIds!.filter((id) => !same.includes(id)) : [...block.data.colorIds!, c.id] })
                }
              />
              <span className="toggle-row">
                <span className="dot" style={{ background: c.hex }} />
                {c.name}
              </span>
            </label>
            );
          })}
        </div>
      ) : null}
      <p className="field__hint">With more than one collection showing, each gets its own heading.</p>
      <Switch checked={block.data.showPrintSpecs} onChange={(showPrintSpecs) => set(block, { showPrintSpecs })} label="Show CMYK & Pantone (when set)" />
      <div className="field">
        <span className="field__label">Swatch style</span>
        <Segmented
          label="Swatch style"
          block
          value={block.data.swatchStyle}
          onChange={(swatchStyle) => set(block, { swatchStyle })}
          options={[
            { value: 'tiles', label: 'Tiles' },
            { value: 'bars', label: 'Bars' },
          ]}
        />
      </div>
      <p className="field__hint">
        Values come from brand data. <Link href={`/studio/brands/${bundle.brand.id}/brand#colors`}>Edit colors →</Link>
      </p>
    </>
  );
}

function TypographyEditor({ block, bundle }: EditorProps<'typography'>) {
  const all = block.data.typefaceIds === null;
  return (
    <>
      <Switch
        checked={all}
        onChange={(v) => set(block, { typefaceIds: v ? null : bundle.typefaces.map((t) => t.id) })}
        label="Show every typeface"
      />
      {!all ? (
        <div className="toggle-list">
          {bundle.typefaces.map((t) => (
            <label key={t.id} className="check">
              <input
                type="checkbox"
                checked={block.data.typefaceIds!.includes(t.id)}
                onChange={() => set(block, { typefaceIds: toggle(block.data.typefaceIds!, t.id) })}
              />
              {t.family} <span className="subtle">· {t.role}</span>
            </label>
          ))}
        </div>
      ) : null}
      <p className="field__hint">
        <Link href={`/studio/brands/${bundle.brand.id}/brand#typography`}>Edit typefaces →</Link>
      </p>
    </>
  );
}

function UsageEditor({ block }: EditorProps<'usage'>) {
  return (
    <>
      <Field label="Do" hint="One rule per line.">
        {(id) => <textarea id={id} className="textarea" rows={4} value={block.data.dos.join('\n')} onChange={(e) => set(block, { dos: e.target.value.split('\n') })} />}
      </Field>
      <Field label="Don’t" hint="One rule per line.">
        {(id) => (
          <textarea id={id} className="textarea" rows={4} value={block.data.donts.join('\n')} onChange={(e) => set(block, { donts: e.target.value.split('\n') })} />
        )}
      </Field>
    </>
  );
}

function LibraryEditor({ block, bundle }: EditorProps<'assetLibrary'>) {
  const all = block.data.categories === null;
  const present = ASSET_CATEGORIES.filter((c) => bundle.assets.some((a) => a.category === c));
  return (
    <>
      <Switch
        checked={block.data.showEyebrow !== false}
        onChange={(showEyebrow) => set(block, { showEyebrow })}
        label="Show the section title above (eyebrow)"
      />
      <Field label="Title" hint="Shown beside the Download all button.">
        {(id) => <input id={id} className="input" value={block.data.title} onChange={(e) => set(block, { title: e.target.value })} />}
      </Field>
      <Field label="Intro">
        {(id) => <textarea id={id} className="textarea" rows={2} value={block.data.intro} onChange={(e) => set(block, { intro: e.target.value })} />}
      </Field>
      <Switch checked={all} onChange={(v) => set(block, { categories: v ? null : present })} label="Include every category" />
      {!all ? (
        <div className="toggle-list">
          {ASSET_CATEGORIES.map((c) => (
            <label key={c} className="check">
              <input type="checkbox" checked={block.data.categories!.includes(c)} onChange={() => set(block, { categories: toggle(block.data.categories!, c) as typeof block.data.categories })} />
              {ASSET_CATEGORY_LABELS[c]}
              <span className="subtle">· {bundle.assets.filter((a) => a.category === c).length}</span>
            </label>
          ))}
        </div>
      ) : null}
      <p className="field__hint">Folders come from each asset’s folder in the Assets tab. Hidden assets never appear for clients.</p>
    </>
  );
}

function IconsEditor({ block, bundle }: EditorProps<'icons'>) {
  const all = block.data.assetIds === null;
  const icons = bundle.assets.filter((a) => a.category === 'icons');
  return (
    <>
      <Switch
        checked={all}
        onChange={(v) => set(block, { assetIds: v ? null : icons.map((a) => a.id) })}
        label="Show every icon (Icons category)"
      />
      {!all ? (
        <div className="field">
          <span className="field__label">Icons, in order</span>
          <AssetPicker
            assets={previewable(bundle)}
            selected={block.data.assetIds!}
            multiple
            onToggle={(id) => set(block, { assetIds: toggle(block.data.assetIds!, id) })}
          />
        </div>
      ) : null}
      <Switch checked={block.data.showDownloads} onChange={(showDownloads) => set(block, { showDownloads })} label="Show downloads" />
    </>
  );
}

/* ------------------------------ Rule blocks ------------------------------ */

/** Move item i of a list by `dir` (−1 up, +1 down). */
function moved<T>(list: T[], i: number, dir: number): T[] {
  const next = [...list];
  const j = i + dir;
  if (j < 0 || j >= next.length) return next;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function RowTools({ label, index, total, onMove, onRemove }: { label: string; index: number; total: number; onMove: (dir: number) => void; onRemove: () => void }) {
  return (
    // preventDefault keeps a click here from also opening/closing a surrounding <details>.
    <span className="row" style={{ gap: 2 }} onClick={(e) => e.preventDefault()}>
      <button className="icon-btn" type="button" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(-1)}>
        <Icon name="up" />
      </button>
      <button className="icon-btn" type="button" aria-label={`Move ${label} down`} disabled={index === total - 1} onClick={() => onMove(1)}>
        <Icon name="down" />
      </button>
      <button className="icon-btn icon-btn--danger" type="button" aria-label={`Remove ${label}`} onClick={onRemove}>
        <Icon name="trash" />
      </button>
    </span>
  );
}

function LogoRulesEditor({ block, bundle }: EditorProps<'logoRules'>) {
  const d = block.data;
  const asset = bundle.assets.find((a) => a.id === d.assetId);
  const variants = asset ? variantsOf(asset) : [];
  const setMisuse = (misuse: typeof d.misuse) => set(block, { misuse });
  return (
    <>
      <div className="field">
        <span className="field__label">Logo to draw the rules from</span>
        <AssetPicker
          assets={previewable(bundle)}
          selected={d.assetId ? [d.assetId] : []}
          multiple={false}
          onToggle={(id) => set(block, { assetId: d.assetId === id ? null : id, variant: undefined })}
        />
      </div>
      {variants.length > 1 ? (
        <Field label="Color version">
          {(id) => (
            <select id={id} className="select" value={d.variant ?? (asset ? defaultVariant(asset) : '')} onChange={(e) => set(block, { variant: e.target.value })}>
              {variants.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}

      <div className="inspector-sub">
        <Switch checked={d.showClearSpace} onChange={(showClearSpace) => set(block, { showClearSpace })} label="Clear space" />
        {d.showClearSpace ? (
          <>
            <Field label={`Clear space: x = ${Math.round(d.clearSpace * 100)}% of the logo’s height`}>
              {(id) => (
                <input
                  id={id}
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={d.clearSpace}
                  onChange={(e) => set(block, { clearSpace: Number(e.target.value) })}
                />
              )}
            </Field>
            <Field label="Explanation">
              {(id) => <textarea id={id} className="textarea" rows={2} value={d.clearSpaceNote} onChange={(e) => set(block, { clearSpaceNote: e.target.value })} />}
            </Field>
          </>
        ) : null}
      </div>

      <div className="inspector-sub">
        <Switch checked={d.showMinSize} onChange={(showMinSize) => set(block, { showMinSize })} label="Minimum size" />
        {d.showMinSize ? (
          <div className="grid-2">
            <Field label="Print" hint="e.g. 1 in / 25 mm">
              {(id) => <input id={id} className="input" value={d.minPrint} onChange={(e) => set(block, { minPrint: e.target.value })} />}
            </Field>
            <Field label="Screen (px wide)" hint="0 hides it">
              {(id) => (
                <input
                  id={id}
                  className="input"
                  type="number"
                  min={0}
                  value={d.minDigital}
                  onChange={(e) => set(block, { minDigital: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                />
              )}
            </Field>
          </div>
        ) : null}
      </div>

      <div className="inspector-sub">
        <Switch checked={d.showMisuse} onChange={(showMisuse) => set(block, { showMisuse })} label="What to avoid (misuse examples)" />
        {d.showMisuse ? (
          <>
            <p className="field__hint">Each example is drawn from the real logo, so it updates when the logo does.</p>
            <div className="stack-sm" data-testid="misuse-list">
              {d.misuse.map((m, i) => (
                <div key={m.id} className="list-card">
                  <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                    <select
                      className="select"
                      style={{ flex: 1 }}
                      aria-label="Example type"
                      value={m.kind}
                      onChange={(e) => setMisuse(d.misuse.map((x) => (x.id === m.id ? { ...x, kind: e.target.value as LogoMisuseKind } : x)))}
                    >
                      {LOGO_MISUSE_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {LOGO_MISUSE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <RowTools
                      label={LOGO_MISUSE_LABELS[m.kind]}
                      index={i}
                      total={d.misuse.length}
                      onMove={(dir) => setMisuse(moved(d.misuse, i, dir))}
                      onRemove={() => setMisuse(d.misuse.filter((x) => x.id !== m.id))}
                    />
                  </div>
                  <input
                    className="input"
                    aria-label="Caption"
                    value={m.caption}
                    onChange={(e) => setMisuse(d.misuse.map((x) => (x.id === m.id ? { ...x, caption: e.target.value } : x)))}
                  />
                  {m.kind === 'image' ? (
                    <AssetPicker
                      assets={previewable(bundle)}
                      selected={m.assetId ? [m.assetId] : []}
                      multiple={false}
                      onToggle={(id) => setMisuse(d.misuse.map((x) => (x.id === m.id ? { ...x, assetId: x.assetId === id ? null : id } : x)))}
                    />
                  ) : null}
                </div>
              ))}
            </div>
            <button
              className="btn btn--sm"
              type="button"
              onClick={() => {
                const used = new Set(d.misuse.map((m) => m.kind));
                const kind = LOGO_MISUSE_KINDS.find((k) => !used.has(k) && k !== 'image') ?? 'image';
                setMisuse([...d.misuse, { id: createId('mis'), kind, caption: `Don’t ${LOGO_MISUSE_LABELS[kind].toLowerCase()}.` }]);
              }}
            >
              <Icon name="plus" /> Add example
            </button>
          </>
        ) : null}
      </div>
    </>
  );
}

function ColorPairingsEditor({ block, bundle }: EditorProps<'colorPairings'>) {
  const d = block.data;
  const { anytime, large, hidden } = colorPairs(block, bundle);
  const good = [...anytime, ...large];
  const hiddenIds = new Set(hidden.map((p) => p.key));
  const choices = colorChoices(bundle);
  const colorSelect = (value: string, label: string, onChange: (id: string) => void) => (
    <select className="select" aria-label={label} value={choiceFor(bundle, value, choices)?.id ?? ''} onChange={(e) => onChange(e.target.value)}>
      {choiceFor(bundle, value, choices) ? null : <option value="">Choose a color</option>}
      {choices.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
  return (
    <>
      <div className="field">
        <span className="field__label">Pairings</span>
        <Segmented
          label="How pairings are chosen"
          block
          value={d.mode}
          onChange={(mode) => {
            // Switching to Pick starts from what Auto was showing, so nothing is lost.
            if (mode === 'pick' && !d.pairs.length) {
              set(block, { mode, pairs: good.map((p) => ({ id: createId('pair'), backgroundId: p.bg.id, textId: p.fg.id })) });
            } else set(block, { mode });
          }}
          options={[
            { value: 'auto', label: 'Automatic' },
            { value: 'pick', label: 'Pick pairs' },
          ]}
        />
      </div>
      {d.mode === 'auto' ? (
        <>
          <p className="field__hint">
            Shows every combination of these colors that meets accessibility standards: {anytime.length} “Use anytime”
            {large.length ? ` and ${large.length} “Headlines & large text only”` : ''}. Low-contrast combinations are left out.
          </p>
          <Switch checked={d.groupIds === null} onChange={(v) => set(block, { groupIds: v ? null : bundle.colorGroups.map((g) => g.id) })} label="Use the main palette" />
          {d.groupIds !== null ? (
            <div className="toggle-list">
              {bundle.colorGroups.map((g) => (
                <label key={g.id} className="check">
                  <input type="checkbox" checked={d.groupIds!.includes(g.id)} onChange={() => set(block, { groupIds: toggle(d.groupIds!, g.id) })} />
                  {g.name}
                </label>
              ))}
            </div>
          ) : (
            <p className="field__hint">{pairingColors(block, bundle).map((c) => c.name).join(', ') || 'No colors yet'}</p>
          )}
        </>
      ) : (
        <>
          <div className="stack-sm" data-testid="pair-list">
            {d.pairs.map((p, i) => (
              <div key={p.id} className="list-card">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="subtle" style={{ fontSize: 12 }}>
                    Pairing {i + 1}
                  </span>
                  <RowTools
                    label={`pairing ${i + 1}`}
                    index={i}
                    total={d.pairs.length}
                    onMove={(dir) => set(block, { pairs: moved(d.pairs, i, dir) })}
                    onRemove={() => set(block, { pairs: d.pairs.filter((x) => x.id !== p.id) })}
                  />
                </div>
                {hiddenIds.has(p.id) ? (
                  <p className="field__hint field__hint--warn">Too little contrast to read. This pairing is hidden from the guide.</p>
                ) : null}
                <div className="grid-2">
                  <label className="field">
                    <span className="field__label">Text</span>
                    {colorSelect(p.textId, 'Text color', (textId) => set(block, { pairs: d.pairs.map((x) => (x.id === p.id ? { ...x, textId } : x)) }))}
                  </label>
                  <label className="field">
                    <span className="field__label">Background</span>
                    {colorSelect(p.backgroundId, 'Background color', (backgroundId) =>
                      set(block, { pairs: d.pairs.map((x) => (x.id === p.id ? { ...x, backgroundId } : x)) }),
                    )}
                  </label>
                </div>
              </div>
            ))}
          </div>
          {choices.length >= 2 ? (
            <button
              className="btn btn--sm"
              type="button"
              onClick={() => set(block, { pairs: [...d.pairs, { id: createId('pair'), backgroundId: choices[0].id, textId: choices[1].id }] })}
            >
              <Icon name="plus" /> Add pairing
            </button>
          ) : (
            <p className="field__hint">Add at least two colors in Brand Data first.</p>
          )}
        </>
      )}
      <Switch checked={d.showRatings} onChange={(showRatings) => set(block, { showRatings })} label="Show contrast ratios and what they mean" />
    </>
  );
}

function TypeScaleEditor({ block, bundle }: EditorProps<'typeScale'>) {
  const d = block.data;
  const setLevels = (levels: TypeLevel[]) => set(block, { levels });
  const patch = (id: string, p: Partial<TypeLevel>) => setLevels(d.levels.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const num = (v: string, min = 0) => Math.max(min, Number(v) || 0);
  return (
    <>
      <p className="field__hint">Sizes are for desktop. Large sizes step down automatically on phones.</p>
      <div className="stack-sm" data-testid="level-list">
        {d.levels.map((l, i) => {
          const face = resolveLevelFace(l, bundle);
          const weights = face?.weights.length ? face.weights : [400, 700];
          return (
            <details key={l.id} className="list-card">
              <summary className="row" style={{ justifyContent: 'space-between', cursor: 'pointer' }}>
                <span>
                  <strong>{l.label || 'Untitled'}</strong>{' '}
                  <span className="subtle" style={{ fontSize: 12 }}>
                    {l.size}/{l.lineHeight}
                  </span>
                </span>
                <RowTools
                  label={l.label}
                  index={i}
                  total={d.levels.length}
                  onMove={(dir) => setLevels(moved(d.levels, i, dir))}
                  onRemove={() => setLevels(d.levels.filter((x) => x.id !== l.id))}
                />
              </summary>
              <div className="list-card__body">
              <Field label="Name">{(id) => <input id={id} className="input" value={l.label} onChange={(e) => patch(l.id, { label: e.target.value })} />}</Field>
              <Field label="Sample text">{(id) => <input id={id} className="input" value={l.sample} onChange={(e) => patch(l.id, { sample: e.target.value })} />}</Field>
              <div className="grid-2">
                <Field label="Typeface">
                  {(id) => (
                    <select id={id} className="select" value={l.face} onChange={(e) => patch(l.id, { face: e.target.value })}>
                      <option value="heading">Heading font</option>
                      <option value="body">Body font</option>
                      {bundle.typefaces.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.family}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Weight">
                  {(id) => (
                    <select id={id} className="select" value={nearestWeight(face, l.weight)} onChange={(e) => patch(l.id, { weight: Number(e.target.value) })}>
                      {weights.map((w) => (
                        <option key={w} value={w}>
                          {WEIGHT_NAMES[w] ?? w}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Size (px)">
                  {(id) => <input id={id} className="input" type="number" min={6} value={l.size} onChange={(e) => patch(l.id, { size: num(e.target.value, 6) })} />}
                </Field>
                <Field label="Leading (px)">
                  {(id) => <input id={id} className="input" type="number" min={6} value={l.lineHeight} onChange={(e) => patch(l.id, { lineHeight: num(e.target.value, 6) })} />}
                </Field>
                <Field label="Tracking" hint="1/1000 em, like your design app">
                  {(id) => <input id={id} className="input" type="number" step={5} value={l.tracking} onChange={(e) => patch(l.id, { tracking: Number(e.target.value) || 0 })} />}
                </Field>
              </div>
              <Switch checked={l.uppercase} onChange={(uppercase) => patch(l.id, { uppercase })} label="All caps" />
              </div>
            </details>
          );
        })}
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button
          className="btn btn--sm"
          type="button"
          onClick={() => {
            const last = d.levels[d.levels.length - 1] ?? { ...DEFAULT_TYPE_LEVELS[4], id: '' };
            setLevels([...d.levels, { ...last, id: createId('lvl'), label: 'New level' }]);
          }}
        >
          <Icon name="plus" /> Add level
        </button>
        {!d.levels.length ? (
          <button className="btn btn--sm" type="button" onClick={() => setLevels(DEFAULT_TYPE_LEVELS.map((l) => ({ ...l, id: createId('lvl') })))}>
            Use the standard set
          </button>
        ) : null}
      </div>
      <Switch checked={d.showSpecs} onChange={(showSpecs) => set(block, { showSpecs })} label="Show sizes and specs" />
    </>
  );
}
