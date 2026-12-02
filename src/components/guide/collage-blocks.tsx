'use client';
import { useRef, useState, type CSSProperties } from 'react';

type DragStart = { clientX: number; clientY: number; preventDefault(): void; stopPropagation(): void };
import { fileUrl, isPreviewable, previewFile } from '@/lib/assets';
import { clampPct, layoutCollage } from '@/lib/collage';
import type { BlockOf, BrandColor, CollageBlockData, CollageNote, ContentBlock, GuideSection } from '@/lib/model/types';
import type { BrandBundle } from '@/lib/store/selectors';
import { richTextToPlain } from '@/lib/richtext';
import { cx, inkFor } from '@/lib/utils';
import type { RenderMode } from './blocks';

type BlockProps<K extends ContentBlock['kind']> = { block: BlockOf<K>; bundle: BrandBundle; mode: RenderMode };

/* --------------------------------- Collage --------------------------------- */

export function CollageBlock({ block, bundle, mode }: BlockProps<'collage'>) {
  return <CollageView data={block.data} bundle={bundle} showEmpty={mode === 'canvas'} />;
}

/**
 * The collage: images on a grid that always fills its box, notes floating on top,
 * and an optional color strip down the right edge.
 * In the editor, `onNoteChange` makes the notes draggable and resizable.
 */
export function CollageView({
  data,
  bundle,
  showEmpty,
  onNoteChange,
  className,
}: {
  data: CollageBlockData;
  bundle: BrandBundle;
  showEmpty: boolean;
  onNoteChange?: (id: string, patch: Partial<CollageNote>) => void;
  className?: string;
}) {
  const layout = layoutCollage(data.tiles);
  const colors = data.paletteGroupId ? bundle.colors.filter((c) => c.groupId === data.paletteGroupId) : [];
  const areaRef = useRef<HTMLDivElement>(null);

  return (
    <div className={cx('g-collage', colors.length > 0 && 'g-collage--palette', className)}>
      <div className="g-collage__area" ref={areaRef}>
        <div className="g-collage__grid" style={{ '--cols': layout.cols, '--rows': layout.rows } as CSSProperties}>
          {layout.placed.map(({ tile, col, row, colSpan, rowSpan }) => {
            const asset = tile.assetId ? bundle.assets.find((a) => a.id === tile.assetId) : undefined;
            const file = asset && isPreviewable(asset) ? previewFile(asset) : undefined;
            return (
              <div
                key={tile.id}
                className={cx('g-collage__tile', !file && 'g-collage__tile--empty')}
                style={{ gridColumn: `${col + 1} / span ${colSpan}`, gridRow: `${row + 1} / span ${rowSpan}` }}
              >
                {file ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fileUrl(file)} alt={tile.label || asset!.description || asset!.name} loading="lazy" />
                ) : showEmpty || tile.label ? (
                  <span>{tile.label || 'Add an image'}</span>
                ) : null}
              </div>
            );
          })}
        </div>
        {data.notes.map((n) =>
          n.text.trim() || onNoteChange ? (
            <CollageNoteBox key={n.id} note={n} areaRef={areaRef} onChange={onNoteChange ? (p) => onNoteChange(n.id, p) : undefined} />
          ) : null,
        )}
      </div>
      {colors.length ? <PaletteStrip colors={colors} /> : null}
    </div>
  );
}

function PaletteStrip({ colors }: { colors: BrandColor[] }) {
  return (
    <ul className="g-collage__palette" aria-label="Colors">
      {colors.map((c) => (
        <li key={c.id} style={{ background: c.hex, color: inkFor(c.hex) }}>
          <span className="g-collage__swatch-name">{c.name}</span>
          <span className="g-collage__swatch-hex">{c.hex}</span>
        </li>
      ))}
    </ul>
  );
}

function CollageNoteBox({
  note,
  areaRef,
  onChange,
}: {
  note: CollageNote;
  areaRef: { current: HTMLDivElement | null };
  onChange?: (patch: Partial<CollageNote>) => void;
}) {
  // While dragging, the note moves locally; it's saved once when you let go.
  const [live, setLive] = useState<Partial<CollageNote> | null>(null);
  const pos = { ...note, ...live };

  const start = (e: DragStart, kind: 'move' | 'resize') => {
    const area = areaRef.current;
    if (!onChange || !area) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = area.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origin = { x: note.x, y: note.y, w: note.w };
    let latest: Partial<CollageNote> = {};
    const move = (ev: PointerEvent) => {
      const dx = ((ev.clientX - startX) / rect.width) * 100;
      const dy = ((ev.clientY - startY) / rect.height) * 100;
      latest =
        kind === 'move'
          ? { x: clampPct(origin.x + dx, 0, 100 - origin.w), y: clampPct(origin.y + dy, 0, 95) }
          : { w: clampPct(origin.w + dx, 18, 100 - origin.x) };
      setLive(latest);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      if (Object.keys(latest).length) onChange(latest);
      setLive(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
  };

  return (
    <div
      className={cx('g-collage__note', onChange && 'g-collage__note--edit')}
      style={{ left: `${pos.x}%`, top: `${pos.y}%`, width: `${pos.w}%` }}
      onPointerDown={onChange ? (e) => start(e, 'move') : undefined}
      data-testid={onChange ? 'collage-note' : undefined}
    >
      {note.text || (onChange ? 'Empty note' : '')}
      {onChange ? (
        <span
          className="g-collage__note-resize"
          role="presentation"
          title="Drag to resize"
          onPointerDown={(e) => start(e, 'resize')}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------ Direction compare ------------------------------ */

export interface DirectionSummary {
  section: GuideSection;
  name: string;
  summary: string;
  collage: CollageBlockData | null;
  colors: BrandColor[];
}

/** The guide's creative directions, in page order, with what the comparison shows for each. */
export function directionSummaries(bundle: BrandBundle): DirectionSummary[] {
  return bundle.sections
    .filter((s) => s.type === 'direction' && !s.hidden)
    .map((section) => {
      const blocks = bundle.blocksBySection.get(section.id) ?? [];
      const heading = blocks.find((b) => b.kind === 'heading');
      const text = blocks.find((b) => b.kind === 'text');
      const collage = blocks.find((b) => b.kind === 'collage');
      const data = collage?.kind === 'collage' ? collage.data : null;
      const plain = text?.kind === 'text' ? richTextToPlain(text.data.text) : '';
      return {
        section,
        name: (heading?.kind === 'heading' && heading.data.text.trim()) || section.title,
        summary: firstSentence(plain),
        collage: data,
        colors: data?.paletteGroupId ? bundle.colors.filter((c) => c.groupId === data.paletteGroupId) : [],
      };
    });
}

function firstSentence(text: string): string {
  const t = text.trim();
  const m = t.match(/^.{40,}?[.!?…](\s|$)/);
  return (m ? m[0] : t).trim();
}

export function CompareBlock({ block, bundle, mode }: BlockProps<'compare'>) {
  const directions = directionSummaries(bundle);
  if (!directions.length) {
    return mode === 'canvas' ? <div className="g-placeholder">Add Creative Direction pages and they’ll line up here.</div> : null;
  }
  return (
    <div className="g-compare-wrap">
      {block.data.intro.trim() ? <p className="g-text g-compare__intro">{block.data.intro}</p> : null}
      <div className="g-compare" style={{ '--cols': directions.length } as CSSProperties}>
        {directions.map((d, i) => {
          const tiles = d.collage ? d.collage.tiles.filter((t) => t.assetId).slice(0, 3) : [];
          return (
            <article key={d.section.id} className="g-compare__item">
              <p className="g-compare__num">Direction {i + 1}</p>
              <h3 className="g-compare__name">{d.name}</h3>
              {d.collage ? (
                <CollageView
                  data={{ tiles: tiles.length ? tiles : d.collage.tiles.slice(0, 3), notes: [], paletteGroupId: null }}
                  bundle={bundle}
                  showEmpty={mode === 'canvas'}
                  className="g-compare__collage"
                />
              ) : null}
              {d.colors.length ? (
                <ul className="g-compare__colors" aria-label={`${d.name} colors`}>
                  {d.colors.map((c) => (
                    <li key={c.id} style={{ background: c.hex }} title={`${c.name} ${c.hex}`} />
                  ))}
                </ul>
              ) : null}
              {d.summary ? <p className="g-compare__summary">{d.summary}</p> : null}
              {block.data.bestFor[d.section.id]?.trim() ? (
                <p className="g-compare__best">
                  <strong>Best if</strong> {block.data.bestFor[d.section.id]}
                </p>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
