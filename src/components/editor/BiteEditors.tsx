'use client';
/** Inspector editors for labeled items, tables and the Bite Guide blocks. */
import Link from 'next/link';
import { useState } from 'react';
import { copyRich, packageForMoxie } from '@/lib/moxie';
import { Icon } from '@/components/ui/Icon';
import { Field, Segmented, Switch } from '@/components/ui/primitives';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import { AssetThumb } from '@/components/ui/AssetThumb';
import { isPreviewable } from '@/lib/assets';
import { biteTemplates } from '@/lib/model/studio-defaults';
import type { BlockDataMap, BlockKind, BlockOf, BrandColor, CardItem, PackageItem, PackagesBlockData } from '@/lib/model/types';
import { updateBlock } from '@/lib/store/actions';
import { colorChoices, type BrandBundle } from '@/lib/store/selectors';
import { createId } from '@/lib/utils';

type EditorProps<K extends BlockKind> = { block: BlockOf<K>; bundle: BrandBundle };

function set<K extends BlockKind>(block: BlockOf<K>, patch: Partial<BlockDataMap[K]>) {
  updateBlock(block.id, block.kind as K, patch);
}

function moved<T>(list: T[], i: number, dir: number): T[] {
  const next = [...list];
  const j = i + dir;
  if (j < 0 || j >= next.length) return next;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function ItemTools({ label, index, total, onMove, onRemove }: { label: string; index: number; total: number; onMove: (d: number) => void; onRemove: () => void }) {
  return (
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

/* ------------------------------ Labeled items ------------------------------ */

export function CardsEditor({ block, bundle }: EditorProps<'cards'>) {
  const d = block.data;
  const setItems = (items: CardItem[]) => set(block, { items });
  const patch = (id: string, p: Partial<CardItem>) => setItems(d.items.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const images = bundle.assets.filter(isPreviewable);
  return (
    <>
      <div className="field">
        <span className="field__label">Layout</span>
        <Segmented
          label="Item layout"
          block
          value={d.style}
          onChange={(style) => set(block, { style })}
          options={[
            { value: 'rows', label: 'Label beside' },
            { value: 'columns', label: 'Columns' },
            { value: 'grid', label: 'Tiles' },
          ]}
        />
      </div>
      <Field label="Lead-in (optional)">
        {(id) => <input id={id} className="input" value={d.intro} onChange={(e) => set(block, { intro: e.target.value })} />}
      </Field>
      <div className="stack-sm" data-testid="card-list">
        {d.items.map((item, i) => (
          <details key={item.id} className="list-card" open={d.items.length <= 2}>
            <summary className="row" style={{ justifyContent: 'space-between', cursor: 'pointer' }}>
              <strong>{item.title || 'Untitled'}</strong>
              <ItemTools
                label={item.title || `item ${i + 1}`}
                index={i}
                total={d.items.length}
                onMove={(dir) => setItems(moved(d.items, i, dir))}
                onRemove={() => setItems(d.items.filter((x) => x.id !== item.id))}
              />
            </summary>
            <div className="list-card__body">
              <Field label="Label">{(id) => <input id={id} className="input" value={item.title} onChange={(e) => patch(item.id, { title: e.target.value })} />}</Field>
              <Field label="Text">
                {(id) => <RichTextEditor id={id} value={item.text} onChange={(text) => patch(item.id, { text })} minRows={3} colors={bundle.colors} choices={colorChoices(bundle)} />}
              </Field>
              {d.style === 'grid' ? (
                <div className="field">
                  <span className="field__label">Image (optional)</span>
                  <div className="asset-pick" role="group" aria-label="Choose an image">
                    {images.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        className="asset-pick__btn"
                        aria-pressed={item.assetId === a.id}
                        aria-label={a.name}
                        onClick={() => patch(item.id, { assetId: item.assetId === a.id ? null : a.id })}
                      >
                        <AssetThumb asset={a} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </details>
        ))}
      </div>
      <button className="btn btn--sm" type="button" onClick={() => setItems([...d.items, { id: createId('itm'), title: 'New item', text: '' }])}>
        <Icon name="plus" /> Add item
      </button>
      <Field label="Closing line (optional)">
        {(id) => <RichTextEditor id={id} value={d.outro} onChange={(outro) => set(block, { outro })} minRows={2} colors={bundle.colors} choices={colorChoices(bundle)} />}
      </Field>
    </>
  );
}

/* ---------------------------------- Table ---------------------------------- */

export function TableEditor({ block, bundle }: EditorProps<'table'>) {
  const d = block.data;
  return (
    <>
      <div className="field">
        <span className="field__label">Column headings</span>
        <div className="stack-sm">
          {d.columns.map((c, i) => (
            <div key={i} className="row" style={{ gap: 6 }}>
              <input
                className="input"
                aria-label={`Column ${i + 1} heading`}
                value={c}
                onChange={(e) => set(block, { columns: d.columns.map((x, j) => (j === i ? e.target.value : x)) })}
              />
              <button
                className="icon-btn icon-btn--danger"
                type="button"
                aria-label={`Remove column ${i + 1}`}
                disabled={d.columns.length <= 1}
                onClick={() =>
                  set(block, { columns: d.columns.filter((_, j) => j !== i), rows: d.rows.map((r) => ({ ...r, cells: r.cells.filter((_, j) => j !== i) })) })
                }
              >
                <Icon name="trash" />
              </button>
            </div>
          ))}
          {d.columns.length < 5 ? (
            <button className="btn btn--sm" type="button" onClick={() => set(block, { columns: [...d.columns, 'New column'], rows: d.rows.map((r) => ({ ...r, cells: [...r.cells, ''] })) })}>
              <Icon name="plus" /> Add column
            </button>
          ) : null}
        </div>
      </div>
      <div className="stack-sm" data-testid="row-list">
        {d.rows.map((row, i) => (
          <details key={row.id} className="list-card">
            <summary className="row" style={{ justifyContent: 'space-between', cursor: 'pointer' }}>
              <strong>Row {i + 1}</strong>
              <ItemTools
                label={`row ${i + 1}`}
                index={i}
                total={d.rows.length}
                onMove={(dir) => set(block, { rows: moved(d.rows, i, dir) })}
                onRemove={() => set(block, { rows: d.rows.filter((r) => r.id !== row.id) })}
              />
            </summary>
            <div className="list-card__body">
              {d.columns.map((c, j) => (
                <Field key={j} label={c || `Column ${j + 1}`}>
                  {(id) => (
                    <RichTextEditor
                      id={id}
                      value={row.cells[j] ?? ''}
                      minRows={2}
                      colors={bundle.colors} choices={colorChoices(bundle)}
                      onChange={(html) => set(block, { rows: d.rows.map((r) => (r.id === row.id ? { ...r, cells: d.columns.map((_, k) => (k === j ? html : r.cells[k] ?? '')) } : r)) })}
                    />
                  )}
                </Field>
              ))}
            </div>
          </details>
        ))}
      </div>
      <button className="btn btn--sm" type="button" onClick={() => set(block, { rows: [...d.rows, { id: createId('row'), cells: d.columns.map(() => '') }] })}>
        <Icon name="plus" /> Add row
      </button>
      <Field label="Note below the table (optional)">
        {(id) => <RichTextEditor id={id} value={d.note} onChange={(note) => set(block, { note })} minRows={2} colors={bundle.colors} choices={colorChoices(bundle)} />}
      </Field>
    </>
  );
}

/* ------------------------------ Bite Guide blocks ------------------------------ */

export function BiteCoverEditor({ block }: EditorProps<'biteCover'>) {
  const d = block.data;
  return (
    <>
      <Field label="Script line">{(id) => <input id={id} className="input" value={d.kicker} onChange={(e) => set(block, { kicker: e.target.value })} />}</Field>
      <Field label="Prepared for" hint="e.g. Matt Swiftney - Uptempo Entertainment">
        {(id) => <input id={id} className="input" value={d.preparedFor} onChange={(e) => set(block, { preparedFor: e.target.value })} />}
      </Field>
      <Field label="Date">{(id) => <input id={id} className="input" value={d.date} onChange={(e) => set(block, { date: e.target.value })} />}</Field>
    </>
  );
}

export function StudioPageEditor({ block }: EditorProps<'studioPage'>) {
  return (
    <>
      <div className="field">
        <span className="field__label">Page</span>
        <Segmented
          label="Studio page"
          block
          value={block.data.page}
          onChange={(page) => set(block, { page })}
          options={[
            { value: 'intro', label: 'Brand with bite' },
            { value: 'closing', label: 'Closing' },
          ]}
        />
      </div>
      <p className="field__hint">
        This page is the same in every Bite Guide. Edit its text once in{' '}
        <Link href="/studio/settings" className="link">
          Settings → Bite Guide templates
        </Link>
        .
      </p>
    </>
  );
}

export function ContentsEditor({ block }: EditorProps<'contents'>) {
  return (
    <>
      <Field label="Title">{(id) => <input id={id} className="input" value={block.data.title} onChange={(e) => set(block, { title: e.target.value })} />}</Field>
      <p className="field__hint">Lists every page after this one, in order. Hidden pages are left out.</p>
    </>
  );
}

export function PackagesEditor({ block, bundle }: EditorProps<'packages'>) {
  return (
    <>
      <MoxieCopy packages={block.data.packages} />
      <PackagesFields value={block.data} onChange={(patch) => set(block, patch)} colors={bundle.colors} choices={colorChoices(bundle)} />
      <button className="btn btn--sm" type="button" onClick={() => set(block, structuredClone(biteTemplates(bundle.studio).packages))}>
        Reset to studio packages
      </button>
      <p className="field__hint">Changes here apply to this client only. Edit your standard packages in Settings.</p>
    </>
  );
}

/** Copies a package as a statement of work, to paste into the client's Moxie agreement. */
function MoxieCopy({ packages }: { packages: PackageItem[] }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  if (!packages.length) return null;
  return (
    <div className="field" data-testid="moxie-copy">
      <span className="field__label">Copy for Moxie</span>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {packages.map((p) => (
          <button
            key={p.id}
            className="btn btn--sm"
            type="button"
            onClick={async () => {
              const { html, text } = packageForMoxie(p);
              try {
                await copyRich(html, text);
                setFailed(false);
                setCopied(p.id);
                window.setTimeout(() => setCopied((c) => (c === p.id ? null : c)), 2500);
              } catch {
                setFailed(true);
              }
            }}
          >
            <Icon name={copied === p.id ? 'check' : 'copy'} /> {copied === p.id ? 'Copied' : p.name || 'Untitled'}
          </button>
        ))}
      </div>
      <p className="field__hint" role="status">
        {failed
          ? 'Your browser blocked copying. Select the package text in the preview and copy it instead.'
          : 'Copies the package name, price, summary and deliverables, ready to paste into the agreement’s statement of work.'}
      </p>
    </div>
  );
}

/** Shared by the block inspector (one client) and Settings (the studio template). */
export function PackagesFields({
  value: d,
  onChange,
  colors = [],
  choices,
}: {
  value: PackagesBlockData;
  onChange: (patch: Partial<PackagesBlockData>) => void;
  colors?: BrandColor[];
  choices?: BrandColor[];
}) {
  const setPackages = (packages: PackageItem[]) => onChange({ packages });
  const patch = (id: string, p: Partial<PackageItem>) => setPackages(d.packages.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <>
      <div className="stack-sm" data-testid="package-list">
        {d.packages.map((p, i) => (
          <details key={p.id} className="list-card">
            <summary className="row" style={{ justifyContent: 'space-between', cursor: 'pointer' }}>
              <strong>
                {p.name || 'Untitled'} {p.price ? <span className="subtle">{p.price}</span> : null}
              </strong>
              <ItemTools
                label={p.name || `package ${i + 1}`}
                index={i}
                total={d.packages.length}
                onMove={(dir) => setPackages(moved(d.packages, i, dir))}
                onRemove={() => onChange({ packages: d.packages.filter((x) => x.id !== p.id), highlightId: d.highlightId === p.id ? null : d.highlightId })}
              />
            </summary>
            <div className="list-card__body">
              <div className="grid-2">
                <Field label="Name">{(id) => <input id={id} className="input" value={p.name} onChange={(e) => patch(p.id, { name: e.target.value })} />}</Field>
                <Field label="Price">{(id) => <input id={id} className="input" value={p.price} onChange={(e) => patch(p.id, { price: e.target.value })} />}</Field>
              </div>
              <Field label="Subtitle" hint="e.g. 1 Day Intensive">
                {(id) => <input id={id} className="input" value={p.subtitle} onChange={(e) => patch(p.id, { subtitle: e.target.value })} />}
              </Field>
              <Field label="Summary">
                {(id) => <textarea id={id} className="textarea" rows={2} value={p.summary} onChange={(e) => patch(p.id, { summary: e.target.value })} />}
              </Field>
              <Field label="Deliverables">
                {(id) => <RichTextEditor id={id} value={p.includes} onChange={(includes) => patch(p.id, { includes })} minRows={5} colors={colors} choices={choices} />}
              </Field>
              <Switch checked={d.highlightId === p.id} onChange={(v) => onChange({ highlightId: v ? p.id : null })} label="Mark as most popular" />
            </div>
          </details>
        ))}
      </div>
      <button
        className="btn btn--sm"
        type="button"
        onClick={() => setPackages([...d.packages, { id: createId('pkg'), name: 'New package', price: '', subtitle: '', summary: '', includes: '' }])}
      >
        <Icon name="plus" /> Add package
      </button>
      <Field label="Highlight label" hint="Shown on the highlighted package">
        {(id) => <input id={id} className="input" value={d.highlightLabel} onChange={(e) => onChange({ highlightLabel: e.target.value })} />}
      </Field>
      <Field label="Beside the packages" hint="Intro, annual fees, anything else">
        {(id) => <RichTextEditor id={id} value={d.aside} onChange={(aside) => onChange({ aside })} minRows={4} colors={colors} choices={choices} />}
      </Field>
      <Field label="Small print">{(id) => <input id={id} className="input" value={d.note} onChange={(e) => onChange({ note: e.target.value })} />}</Field>
    </>
  );
}
