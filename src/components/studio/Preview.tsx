'use client';
import Link from 'next/link';
import { useState } from 'react';
import { framedGuideSrc } from '@/lib/platform';
import { Icon } from '@/components/ui/Icon';
import { Segmented } from '@/components/ui/primitives';
import { useElementSize } from '@/components/ui/ScaledFrame';
import { useWorkspaceBundle } from './BrandWorkspace';
import { lastEditedGuide } from '@/lib/store/ui-state';
import { findGuide } from '@/lib/store/selectors';
import { useDatabase } from '@/lib/store/store';
import type { GuideKind } from '@/lib/model/types';

export type Device = 'desktop' | 'tablet' | 'phone';
/** Real widths each device preview is laid out at. */
export const DEVICE_WIDTH: Record<Device, number> = { desktop: 1280, tablet: 820, phone: 390 };
export const DEVICE_OPTIONS = [
  { value: 'desktop' as const, label: <Icon name="monitor" />, title: 'Desktop (1280px)' },
  { value: 'tablet' as const, label: <Icon name="tablet" />, title: 'Tablet (820px)' },
  { value: 'phone' as const, label: <Icon name="phone" />, title: 'Phone (390px)' },
];

/** The real client page, loaded in a frame at different device widths. */
export function Preview() {
  const { brand } = useWorkspaceBundle();
  const db = useDatabase();
  const hasBite = !!(db && findGuide(db, brand.id, 'bite'));
  const [device, setDevice] = useState<Device>('desktop');
  const [kind, setKind] = useState<GuideKind>(lastEditedGuide.kind === 'bite' && hasBite ? 'bite' : 'brand');
  const src = kind === 'bite' ? `/b/${brand.slug}/bite` : `/b/${brand.slug}`;
  // Lay the page out at the device's real width, then zoom out to fit the stage.
  const [stageRef, stage] = useElementSize<HTMLDivElement>();
  const frameWidth = DEVICE_WIDTH[device];
  const scale = stage.width ? Math.min(1, stage.width / frameWidth) : 1;
  return (
    <div className="preview">
      <div className="canvas-toolbar">
        <span className="subtle" style={{ fontSize: 12.5 }}>
          Exactly what a client sees, at {frameWidth}px{scale < 1 ? ` · zoomed to ${Math.round(scale * 100)}%` : ''}. Hidden sections and assets are left out.
        </span>
        <div className="row">
          {hasBite ? (
            <Segmented
              label="Which guide"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'bite' as const, label: 'Bite Guide' },
                { value: 'brand' as const, label: 'Brand Guide' },
              ]}
            />
          ) : null}
          <Segmented label="Device width" value={device} onChange={setDevice} options={DEVICE_OPTIONS} />
          <Link className="btn btn--sm" href={src} target="_blank" rel="noreferrer">
            Open in new tab <Icon name="external" />
          </Link>
          <Link className="btn btn--sm btn--primary" href={`${src}?print=1`} target="_blank" rel="noreferrer" data-testid="export-pdf">
            <Icon name="download" /> Export PDF
          </Link>
        </div>
      </div>
      <div className="preview__stage" ref={stageRef}>
        <iframe
          key={src}
          className="preview__frame"
          data-device={device}
          style={{
            width: frameWidth,
            height: stage.height ? stage.height / scale : '100%',
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: 'top center',
          }}
          src={framedGuideSrc(src)}
          title={`${brand.name} client guide preview`}
        />
      </div>
    </div>
  );
}
