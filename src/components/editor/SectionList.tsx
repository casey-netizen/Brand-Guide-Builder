'use client';
import { useState, type DragEvent, type KeyboardEvent } from 'react';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog, Menu } from '@/components/ui/primitives';
import { SECTION_TYPE_INFO } from '@/lib/model/templates';
import type { GuideKind, GuideSection, SectionType } from '@/lib/model/types';
import { BITE_SECTION_TYPES, BRAND_SECTION_TYPES } from '@/lib/model/studio-defaults';
import { addSection, duplicateSection, moveSection, removeSection, updateSection } from '@/lib/store/actions';
import type { BrandBundle } from '@/lib/store/selectors';
import { cx } from '@/lib/utils';

export type Selection = { kind: 'theme' } | { kind: 'section'; id: string };

export function AddSectionMenu({
  guideId,
  atIndex,
  onAdded,
  placement = 'below',
  align = 'right',
  compact,
  kind = 'brand',
}: {
  guideId: string;
  /** Brand Guides and Bite Guides offer different section types. */
  kind?: GuideKind;
  atIndex?: number;
  onAdded: (id: string) => void;
  placement?: 'below' | 'above';
  align?: 'left' | 'right';
  compact?: boolean;
}) {
  return (
    <Menu
      align={align}
      placement={placement}
      trigger={(p) => (
        <button className={cx('btn btn--sm', !compact && 'btn--primary')} type="button" {...p}>
          <Icon name="plus" /> {compact ? 'Section' : 'Add section'}
        </button>
      )}
    >
      {(close) =>
        (kind === 'bite' ? BITE_SECTION_TYPES : BRAND_SECTION_TYPES).map((t: SectionType) => (
          <button
            key={t}
            type="button"
            role="menuitem"
            className="menu__item"
            onClick={() => {
              const id = addSection(guideId, t, atIndex);
              close();
              onAdded(id);
            }}
          >
            <span>
              <strong>{SECTION_TYPE_INFO[t].label}</strong>
              <span>{SECTION_TYPE_INFO[t].description}</span>
            </span>
          </button>
        ))
      }
    </Menu>
  );
}

export function SectionList({
  bundle,
  selection,
  onSelect,
}: {
  bundle: BrandBundle;
  selection: Selection;
  onSelect: (s: Selection) => void;
}) {
  const { sections, guide, colors } = bundle;
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; where: 'before' | 'after' } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<GuideSection | null>(null);

  const finishDrop = () => {
    if (dragId && drop) {
      const from = sections.findIndex((s) => s.id === dragId);
      let to = sections.findIndex((s) => s.id === drop.id) + (drop.where === 'after' ? 1 : 0);
      if (from < to) to -= 1;
      if (from !== to) moveSection(dragId, to);
    }
    setDragId(null);
    setDrop(null);
  };

  const onDragOver = (s: GuideSection) => (e: DragEvent<HTMLLIElement>) => {
    if (!dragId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const where = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    if (drop?.id !== s.id || drop.where !== where) setDrop({ id: s.id, where });
  };

  const onKey = (s: GuideSection, i: number) => (e: KeyboardEvent<HTMLLIElement>) => {
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const to = e.key === 'ArrowUp' ? i - 1 : i + 1;
      if (to >= 0 && to < sections.length) moveSection(s.id, to);
    }
  };

  return (
    <>
      <div className="pane-head">
        <span className="pane-head__title">Sections</span>
        <AddSectionMenu guideId={guide.id} kind={guide.kind ?? 'brand'} onAdded={(id) => onSelect({ kind: 'section', id })} align="left" />
      </div>
      <button
        type="button"
        className="theme-item"
        aria-pressed={selection.kind === 'theme'}
        onClick={() => onSelect({ kind: 'theme' })}
      >
        <span className="theme-item__swatches" aria-hidden>
          {colors.slice(0, 4).map((c) => (
            <span key={c.id} style={{ background: c.hex }} />
          ))}
        </span>
        <span style={{ marginLeft: 6 }}>
          <strong>Guide theme</strong>
          <small>Fonts, colors, corners, navigation</small>
        </span>
      </button>
      {sections.length === 0 ? (
        <p className="insp-empty">No sections yet. Add one to start building.</p>
      ) : (
        <ol
          className="sec-list"
          aria-label="Guide sections"
          onDragEnd={() => {
            setDragId(null);
            setDrop(null);
          }}
        >
          {sections.map((s, i) => {
            const selected = selection.kind === 'section' && selection.id === s.id;
            return (
              <li
                key={s.id}
                className={cx('sec-item', dragId === s.id && 'sec-item--dragging', s.hidden && 'sec-item--hidden')}
                data-selected={selected}
                data-drop={drop?.id === s.id && dragId !== s.id ? drop.where : undefined}
                data-testid="section-item"
                draggable
                onDragStart={(e) => {
                  setDragId(s.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', s.id);
                }}
                onDragOver={onDragOver(s)}
                onDrop={(e) => {
                  e.preventDefault();
                  finishDrop();
                }}
                onKeyDown={onKey(s, i)}
                onClick={() => onSelect({ kind: 'section', id: s.id })}
              >
                <span className="sec-item__grip" aria-hidden title="Drag to reorder">
                  <Icon name="grip" />
                </span>
                <span className="sec-item__num">{String(i + 1).padStart(2, '0')}</span>
                <button type="button" className="sec-item__main" aria-current={selected ? 'true' : undefined}>
                  <span className="sec-item__title">{s.title || 'Untitled'}</span>
                  <span className="sec-item__type">
                    {SECTION_TYPE_INFO[s.type].label}
                    {s.hidden ? ' · hidden' : ''}
                  </span>
                </button>
                <span className="sec-item__actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label={s.hidden ? `Show ${s.title}` : `Hide ${s.title}`}
                    title={s.hidden ? 'Show in guide' : 'Hide from guide'}
                    onClick={() => updateSection(s.id, { hidden: !s.hidden })}
                  >
                    <Icon name={s.hidden ? 'eyeOff' : 'eye'} />
                  </button>
                  <Menu
                    align="right"
                    trigger={(p) => (
                      <button className="icon-btn" type="button" aria-label={`More actions for ${s.title}`} title="More" {...p}>
                        <Icon name="more" />
                      </button>
                    )}
                  >
                    {(close) => (
                      <>
                        <button type="button" role="menuitem" className="menu__item menu__item--compact" disabled={i === 0} onClick={() => { moveSection(s.id, i - 1); close(); }}>
                          <Icon name="up" /> <strong>Move up</strong>
                        </button>
                        <button type="button" role="menuitem" className="menu__item menu__item--compact" disabled={i === sections.length - 1} onClick={() => { moveSection(s.id, i + 1); close(); }}>
                          <Icon name="down" /> <strong>Move down</strong>
                        </button>
                        <button type="button" role="menuitem" className="menu__item menu__item--compact" onClick={() => { close(); onSelect({ kind: 'section', id: duplicateSection(s.id) }); }}>
                          <Icon name="duplicate" /> <strong>Duplicate</strong>
                        </button>
                        <button type="button" role="menuitem" className="menu__item menu__item--compact menu__item--danger" onClick={() => { close(); setConfirmRemove(s); }}>
                          <Icon name="trash" /> <strong>Delete</strong>
                        </button>
                      </>
                    )}
                  </Menu>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="sec-list-foot">Drag to reorder, or focus a section and press Alt + ↑ / ↓.</p>
      {confirmRemove ? (
        <ConfirmDialog
          title={`Delete “${confirmRemove.title}”?`}
          body="The section and its blocks are removed from the guide. Brand data and assets aren’t affected."
          confirmLabel="Delete section"
          onClose={() => setConfirmRemove(null)}
          onConfirm={() => {
            const idx = sections.findIndex((x) => x.id === confirmRemove.id);
            removeSection(confirmRemove.id);
            const next = sections[idx + 1] ?? sections[idx - 1];
            onSelect(next && next.id !== confirmRemove.id ? { kind: 'section', id: next.id } : { kind: 'theme' });
          }}
        />
      ) : null}
    </>
  );
}
