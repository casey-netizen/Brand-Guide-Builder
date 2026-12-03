'use client';
import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Field, Switch } from '@/components/ui/primitives';
import { AssetThumb } from '@/components/ui/AssetThumb';
import { CollageView, directionSummaries } from '@/components/guide/collage-blocks';
import { isPreviewable } from '@/lib/assets';
import { COLLAGE_MAX_TILES, type BlockOf, type CollageBlockData, type CollageNote, type CollageTile } from '@/lib/model/types';
import { addAssets, updateBlock } from '@/lib/store/actions';
import { getDatabase } from '@/lib/store/store';
import { UploadButton } from '@/components/ui/UploadButton';
import { uploadCollageImages } from '@/lib/uploads';
import type { BrandBundle } from '@/lib/store/selectors';
import { createId } from '@/lib/utils';

/* --------------------------------- Collage --------------------------------- */

export function CollageEditor({ block, bundle }: { block: BlockOf<'collage'>; bundle: BrandBundle }) {
  const d = block.data;
  const set = (patch: Partial<CollageBlockData>) => updateBlock(block.id, 'collage', patch);
  const setTiles = (tiles: CollageTile[]) => set({ tiles });
  const setNotes = (notes: CollageNote[]) => set({ notes });
  const patchNote = (id: string, p: Partial<CollageNote>) => setNotes(d.notes.map((n) => (n.id === id ? { ...n, ...p } : n)));
  const patchTile = (id: string, p: Partial<CollageTile>) => setTiles(d.tiles.map((t) => (t.id === id ? { ...t, ...p } : t)));

  const [openTile, setOpenTile] = useState<string | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const images = bundle.assets.filter(isPreviewable);
  const full = d.tiles.length >= COLLAGE_MAX_TILES;
  const current = d.tiles.find((t) => t.id === openTile);
  const currentIndex = current ? d.tiles.indexOf(current) : -1;

  const moveTile = (from: number, to: number) => {
    if (to < 0 || to >= d.tiles.length || from === to) return;
    const next = [...d.tiles];
    const [t] = next.splice(from, 1);
    next.splice(to, 0, t);
    setTiles(next);
  };

  return (
    <>
      <div className="field">
        <span className="field__label">Preview</span>
        <div className="collage-preview">
          <CollageView data={d} bundle={bundle} showEmpty onNoteChange={patchNote} />
        </div>
        <p className="field__hint">Drag a note to place it anywhere. Drag its bottom-right corner to make it wider.</p>
      </div>

      <div className="field">
        <span className="field__label">
          Images ({d.tiles.length} of {COLLAGE_MAX_TILES})
        </span>
        <div className="collage-tiles" role="list" aria-label="Collage images, in order" data-testid="collage-tiles">
          {d.tiles.map((t, i) => {
            const asset = t.assetId ? bundle.assets.find((a) => a.id === t.assetId) : undefined;
            return (
              <button
                key={t.id}
                type="button"
                role="listitem"
                className="collage-tiles__btn"
                aria-pressed={openTile === t.id}
                aria-label={`${t.label || `Image ${i + 1}`}${t.wide ? ', wide' : ''}${t.tall ? ', tall' : ''}`}
                draggable
                onDragStart={() => setDragging(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragging !== null) moveTile(dragging, i);
                  setDragging(null);
                }}
                onDragEnd={() => setDragging(null)}
                onClick={() => setOpenTile(openTile === t.id ? null : t.id)}
              >
                {asset ? <AssetThumb asset={asset} /> : <span className="collage-tiles__empty">+</span>}
                <span className="collage-tiles__num">{i + 1}</span>
              </button>
            );
          })}
        </div>
        <p className="field__hint">Drag to reorder. Click an image to change it, label it, or make it wider or taller.</p>
        <button
          className="btn btn--sm"
          type="button"
          disabled={full}
          onClick={() => {
            const id = createId('til');
            setTiles([...d.tiles, { id, assetId: null, label: '', wide: false, tall: false }]);
            setOpenTile(id);
          }}
        >
          <Icon name="plus" /> {full ? `Up to ${COLLAGE_MAX_TILES} images` : 'Add an image'}
        </button>{' '}
        <UploadButton
          small
          multiple
          accept="image/*"
          testId="collage-upload"
          disabled={full && d.tiles.every((t) => t.assetId)}
          onFiles={async (files, progress) => {
            const latest = () => (getDatabase().contentBlocks.find((b) => b.id === block.id) as BlockOf<'collage'> | undefined)?.data.tiles ?? d.tiles;
            const room = latest().filter((t) => !t.assetId).length + (COLLAGE_MAX_TILES - latest().length);
            const take = files.slice(0, room);
            const items = await uploadCollageImages(take, 'Collage Images', progress);
            const ids = addAssets(bundle.brand.id, items);
            // Fill empty tiles first, then add new ones.
            const tiles = latest().map((t) => ({ ...t }));
            let next = 0;
            for (const t of tiles) if (!t.assetId && next < ids.length) t.assetId = ids[next++];
            while (next < ids.length && tiles.length < COLLAGE_MAX_TILES) {
              tiles.push({ id: createId('til'), assetId: ids[next], label: items[next].name, wide: false, tall: false });
              next++;
            }
            setTiles(tiles);
            const skipped = files.length - take.length;
            return skipped ? `Added ${take.length}. A collage holds up to ${COLLAGE_MAX_TILES} images, so ${skipped} weren’t uploaded.` : undefined;
          }}
        >
          Upload images
        </UploadButton>
        <p className="field__hint">Uploaded images are sized for screen and print and kept out of the client’s downloads.</p>
      </div>

      {current ? (
        <div className="list-card" data-testid="collage-tile-settings">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>Image {currentIndex + 1}</strong>
            <span className="row" style={{ gap: 2 }}>
              <button className="icon-btn" type="button" aria-label="Move earlier" disabled={currentIndex === 0} onClick={() => moveTile(currentIndex, currentIndex - 1)}>
                <Icon name="up" />
              </button>
              <button
                className="icon-btn"
                type="button"
                aria-label="Move later"
                disabled={currentIndex === d.tiles.length - 1}
                onClick={() => moveTile(currentIndex, currentIndex + 1)}
              >
                <Icon name="down" />
              </button>
              <button
                className="icon-btn icon-btn--danger"
                type="button"
                aria-label="Remove image"
                onClick={() => {
                  setTiles(d.tiles.filter((t) => t.id !== current.id));
                  setOpenTile(null);
                }}
              >
                <Icon name="trash" />
              </button>
            </span>
          </div>
          <div className="list-card__body">
            <div className="field">
              <span className="field__label">Image</span>
              {images.length ? (
                <div className="asset-pick" role="group" aria-label="Choose an image">
                  {images.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className="asset-pick__btn"
                      aria-pressed={current.assetId === a.id}
                      aria-label={a.name}
                      onClick={() => patchTile(current.id, { assetId: current.assetId === a.id ? null : a.id })}
                    >
                      <AssetThumb asset={a} />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="field__hint">No images in the library yet.</p>
              )}
            </div>
            <Field label="Label" hint="Describes the image for screen readers, and shows on the tile until it has an image.">
              {(id) => <input id={id} className="input" value={current.label} onChange={(e) => patchTile(current.id, { label: e.target.value })} />}
            </Field>
            <div className="row" style={{ gap: 16 }}>
              <Switch checked={current.wide} onChange={(wide) => patchTile(current.id, { wide })} label="Wider" />
              <Switch checked={current.tall} onChange={(tall) => patchTile(current.id, { tall })} label="Taller" />
            </div>
          </div>
        </div>
      ) : null}

      <div className="field">
        <span className="field__label">Notes</span>
        <div className="stack-sm" data-testid="collage-notes">
          {d.notes.map((n, i) => (
            <div key={n.id} className="row" style={{ alignItems: 'flex-start', gap: 6 }}>
              <textarea
                className="input"
                rows={2}
                aria-label={`Note ${i + 1}`}
                value={n.text}
                onChange={(e) => patchNote(n.id, { text: e.target.value })}
              />
              <button className="icon-btn icon-btn--danger" type="button" aria-label={`Remove note ${i + 1}`} onClick={() => setNotes(d.notes.filter((x) => x.id !== n.id))}>
                <Icon name="trash" />
              </button>
            </div>
          ))}
        </div>
        <button
          className="btn btn--sm"
          type="button"
          onClick={() => setNotes([...d.notes, { id: createId('nte'), text: 'New note', x: 8 + (d.notes.length % 4) * 6, y: 8 + (d.notes.length % 4) * 8, w: 42 }])}
        >
          <Icon name="plus" /> Add a note
        </button>
      </div>

      <Field label="Color strip" hint="Runs down the right edge, top to bottom, however many colors it has.">
        {(id) => (
          <select id={id} className="select" value={d.paletteGroupId ?? ''} onChange={(e) => set({ paletteGroupId: e.target.value || null })}>
            <option value="">None</option>
            {bundle.colorGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
                {g.biteOnly ? ' (Brand Bite reference)' : ''}
              </option>
            ))}
          </select>
        )}
      </Field>
    </>
  );
}

/* ------------------------------ Direction compare ------------------------------ */

export function CompareEditor({ block, bundle }: { block: BlockOf<'compare'>; bundle: BrandBundle }) {
  const d = block.data;
  const directions = directionSummaries(bundle);
  return (
    <>
      <Field label="Intro (optional)">
        {(id) => <textarea id={id} className="input" rows={2} value={d.intro} onChange={(e) => updateBlock(block.id, 'compare', { intro: e.target.value })} />}
      </Field>
      {directions.length ? (
        directions.map((dir) => (
          <Field key={dir.section.id} label={`${dir.name}: best if…`}>
            {(id) => (
              <input
                id={id}
                className="input"
                placeholder="you want a calm, polished first impression"
                value={d.bestFor[dir.section.id] ?? ''}
                onChange={(e) => updateBlock(block.id, 'compare', { bestFor: { ...d.bestFor, [dir.section.id]: e.target.value } })}
              />
            )}
          </Field>
        ))
      ) : (
        <p className="field__hint">Add Creative Direction pages first.</p>
      )}
      <p className="field__hint">Names, images and colors come from each Creative Direction page, so they stay in sync.</p>
    </>
  );
}
