'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createBiteGuide } from '@/lib/store/actions';
import { getBrandBundle, type BrandBundle } from '@/lib/store/selectors';
import { useDatabase } from '@/lib/store/store';
import type { GuideKind } from '@/lib/model/types';
import { lastEditedGuide } from '@/lib/store/ui-state';
import { GuideTheme, SectionView, sectionAnchor } from '@/components/guide/GuideView';
import { DEVICE_OPTIONS, DEVICE_WIDTH, type Device } from '@/components/studio/Preview';
import { useWorkspaceBundle } from '@/components/studio/BrandWorkspace';
import { Icon } from '@/components/ui/Icon';
import { Segmented } from '@/components/ui/primitives';
import { ScaledFrame } from '@/components/ui/ScaledFrame';
import { ThemeInspector, SectionInspector } from './Inspector';
import { AddSectionMenu, SectionList, type Selection } from './SectionList';

export function GuideEditor({ kind = 'brand' }: { kind?: GuideKind }) {
  const workspace = useWorkspaceBundle();
  const db = useDatabase();
  const bite = useMemo(() => (kind === 'bite' && db ? getBrandBundle(db, workspace.brand.id, 'bite') : null), [db, workspace, kind]);
  lastEditedGuide.kind = kind;
  if (kind === 'bite' && !bite) return <StartBiteGuide brandId={workspace.brand.id} brandName={workspace.brand.name} />;
  return <GuideEditorFor key={kind} bundle={kind === 'bite' ? bite! : workspace} />;
}

function StartBiteGuide({ brandId, brandName }: { brandId: string; brandName: string }) {
  return (
    <div className="page">
      <div className="empty empty--wide">
        <p className="eyebrow">Bite Guide</p>
        <h2 className="display display--lg">Start {brandName}’s Bite Guide</h2>
        <p>
          The Bite Guide is the first step: strategy, client journey, competitors and creative direction, in your studio’s look. It shares Brand
          Core with the Brand Guide, so nothing gets typed twice.
        </p>
        <button className="btn btn--primary" type="button" onClick={() => createBiteGuide(brandId)} data-testid="start-bite">
          <Icon name="plus" /> Start Bite Guide
        </button>
      </div>
    </div>
  );
}

function GuideEditorFor({ bundle }: { bundle: BrandBundle }) {
  const { sections, brand, guide } = bundle;
  const [selection, setSelection] = useState<Selection>(() =>
    sections[0] ? { kind: 'section', id: sections[0].id } : { kind: 'theme' },
  );
  const [device, setDevice] = useState<Device>('desktop');
  const canvasRef = useRef<HTMLDivElement>(null);
  const scrollOnSelect = useRef(false);

  const selectedSection = selection.kind === 'section' ? sections.find((s) => s.id === selection.id) : undefined;

  // If the selected section disappears (deleted elsewhere), fall back gracefully.
  useEffect(() => {
    if (selection.kind === 'section' && !selectedSection) {
      setSelection(sections[0] ? { kind: 'section', id: sections[0].id } : { kind: 'theme' });
    }
  }, [selection, selectedSection, sections]);

  // Selecting from the list scrolls the canvas to that section.
  useEffect(() => {
    if (!scrollOnSelect.current || selection.kind !== 'section') return;
    scrollOnSelect.current = false;
    const el = canvasRef.current?.querySelector<HTMLElement>(`[data-section-id="${selection.id}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [selection]);

  const selectFromList = (s: Selection) => {
    scrollOnSelect.current = true;
    setSelection(s);
  };

  return (
    <div className="editor">
      <aside className="editor__pane editor__pane--left" aria-label="Sections">
        <SectionList bundle={bundle} selection={selection} onSelect={selectFromList} />
      </aside>

      <div className="canvas-wrap">
        <div className="canvas-toolbar">
          <span className="subtle" style={{ fontSize: 12.5 }}>
            Live draft · click a section to edit it
          </span>
          <div className="row">
            <Segmented label="Canvas width" value={device} onChange={setDevice} options={DEVICE_OPTIONS} />
            <Link className="btn btn--sm" href={`/studio/brands/${brand.id}/preview`}>
              <Icon name="eye" /> Preview
            </Link>
          </div>
        </div>
        <div className="canvas" ref={canvasRef} data-testid="canvas">
          <ScaledFrame width={DEVICE_WIDTH[device]} className="canvas__page">
            <GuideTheme bundle={bundle} mode="canvas">
              {sections.length === 0 ? (
                <div className="g-section" data-spacing="spacious" data-layout="single" data-align="center">
                  <div className="g-section__inner g-stack" style={{ justifyItems: 'center' }}>
                    <p className="g-text">This guide is empty.</p>
                    <AddSectionMenu guideId={guide.id} kind={guide.kind ?? 'brand'} onAdded={(id) => selectFromList({ kind: 'section', id })} align="left" />
                  </div>
                </div>
              ) : (
                sections.map((s, i) => (
                  <div
                    key={s.id}
                    className="canvas-section"
                    data-section-id={s.id}
                    data-selected={selection.kind === 'section' && selection.id === s.id}
                    data-hidden={s.hidden}
                    onClick={() => setSelection({ kind: 'section', id: s.id })}
                  >
                    <span className="canvas-section__tag">
                      {s.hidden ? <Icon name="eyeOff" size={12} /> : null}
                      {s.title || 'Untitled'}
                      {s.hidden ? ' · hidden' : ''}
                    </span>
                    <SectionView section={s} bundle={bundle} mode="canvas" isFirst={i === 0} />
                  </div>
                ))
              )}
            </GuideTheme>
          </ScaledFrame>
        </div>
      </div>

      <aside className="editor__pane editor__pane--right" aria-label="Inspector">
        <div className="pane-head">
          <span className="pane-head__title">{selection.kind === 'theme' ? 'Guide theme' : 'Section'}</span>
          {selectedSection ? (
            <Link className="btn btn--ghost btn--sm" href={`/b/${brand.slug}#${sectionAnchor(selectedSection)}`} target="_blank" rel="noreferrer">
              Client view <Icon name="external" />
            </Link>
          ) : null}
        </div>
        {selection.kind === 'theme' ? (
          <ThemeInspector bundle={bundle} />
        ) : selectedSection ? (
          <SectionInspector key={selectedSection.id} section={selectedSection} bundle={bundle} />
        ) : (
          <p className="insp-empty">Select a section to edit it.</p>
        )}
      </aside>
    </div>
  );
}
