'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { AssetThumb } from '@/components/ui/AssetThumb';
import { ConfirmDialog, Field } from '@/components/ui/primitives';
import { assetUrl, isPreviewable } from '@/lib/assets';
import { brandChecklist } from '@/lib/checklist';
import type { GuideKind } from '@/lib/model/types';
import { deleteBrand, setGuideComplete, slugTaken, updateBrand } from '@/lib/store/actions';
import { findGuide } from '@/lib/store/selectors';
import { IS_CLOUD, getDatabase, useDatabase } from '@/lib/store/store';
import { formatDate, inkFor, isValidSlug } from '@/lib/utils';
import { useWorkspaceBundle } from './BrandWorkspace';

export function BrandOverview() {
  const bundle = useWorkspaceBundle();
  const { brand, colors, assets } = bundle;
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const base = `/studio/brands/${brand.id}`;
  const primary = colors.find((c) => c.role === 'primary') ?? colors[0];
  const bg = primary?.hex ?? '#E9E5DD';
  const ink = inkFor(bg);
  const logo = assets.find((a) => a.id === brand.thumbnailAssetId && isPreviewable(a));

  return (
    <div className="page">
      {brand.isDemo ? (
        <div className="callout callout--demo" style={{ marginBottom: 24 }}>
          <Icon name="sparkle" />
          <span>
            <strong>Demo content.</strong> Colors, fonts, logos and copy here are placeholders, not Uptempo’s approved
            identity. Swap them for real assets as they’re finalized.
          </span>
        </div>
      ) : null}

      <Stages brandId={brand.id} base={base} />

      <div className="overview">
        <div style={{ display: 'grid', gap: 24, alignContent: 'start' }}>
          <section className="panel" style={{ overflow: 'hidden' }}>
            <div className="hero-card" style={{ background: bg, color: ink, borderRadius: 0 }}>
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="hero-card__logo" src={assetUrl(logo)} alt="" />
              ) : (
                <span />
              )}
              <div className="hero-card__swatches" aria-hidden>
                {colors.slice(0, 6).map((c) => (
                  <span key={c.id} style={{ background: c.hex }} />
                ))}
              </div>
              <div className="hero-card__text">
                <p className="eyebrow" style={{ color: ink, opacity: 0.7 }}>
                  {brand.industry || 'Brand'}
                </p>
                <h2 className="display display--xl">{brand.name}</h2>
                {brand.description ? <p style={{ maxWidth: 520, opacity: 0.85 }}>{brand.description}</p> : null}
              </div>
            </div>
          </section>

          <BrandSettings />

          <section className="panel">
            <div className="panel__head">
              <h2 className="h-section">Delete brand</h2>
            </div>
            <div className="panel__body row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <p className="muted" style={{ maxWidth: 460, fontSize: 13.5 }}>
                Removes the brand, its guides and its asset records {IS_CLOUD ? 'from your studio' : 'from this browser'}. Download a backup in Settings first
                if you might want it back.
              </p>
              <button className="btn btn--danger" type="button" onClick={() => setConfirmDelete(true)}>
                <Icon name="trash" /> Delete brand
              </button>
            </div>
          </section>
        </div>

        <aside style={{ alignContent: 'start', display: 'grid', gap: 24 }}>
          <Checklist base={base} />
        </aside>
      </div>

      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete ${brand.name}?`}
          body={`This removes the brand and its guides ${IS_CLOUD ? 'from your studio' : 'from this browser'}. It can’t be undone unless you have a backup.`}
          confirmLabel="Delete brand"
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => {
            deleteBrand(brand.id);
            router.push('/studio');
          }}
        />
      ) : null}
    </div>
  );
}

/* ---------------------------------- Stages ---------------------------------- */

const STAGES: Array<{ kind: GuideKind; label: string; tab: string; blurb: string }> = [
  { kind: 'bite', label: 'Bite Guide', tab: 'bite', blurb: 'Strategy and creative direction' },
  { kind: 'brand', label: 'Brand Guide', tab: 'editor', blurb: 'The finished visual identity' },
];

/** Where each guide stands: not started, in progress, or marked complete by you. */
function Stages({ brandId, base }: { brandId: string; base: string }) {
  const db = useDatabase();
  if (!db) return null;
  return (
    <ol className="stages" aria-label="Project stages" data-testid="stages">
      {STAGES.map((st, i) => {
        const guide = findGuide(db, brandId, st.kind);
        const sections = guide ? db.guideSections.filter((x) => x.guideId === guide.id).length : 0;
        const state = !guide || sections === 0 ? 'not-started' : guide.completedAt ? 'complete' : 'in-progress';
        return (
          <li key={st.kind} className="stage" data-state={state} data-testid={`stage-${st.kind}`}>
            <span className="stage__num" aria-hidden>
              {state === 'complete' ? <Icon name="check" /> : i + 1}
            </span>
            <div className="stage__text">
              <h2 className="stage__title">{st.label}</h2>
              <p className="stage__status">
                {state === 'complete'
                  ? `Complete · ${formatDate(guide!.completedAt!)}`
                  : state === 'in-progress'
                    ? 'In progress'
                    : 'Not started'}
              </p>
              <p className="stage__blurb">{st.blurb}</p>
            </div>
            <div className="stage__actions">
              <Link className="btn btn--sm" href={`${base}/${st.tab}`}>
                {state === 'not-started' ? 'Start' : 'Open'}
              </Link>
              {state === 'in-progress' ? (
                <button className="btn btn--sm btn--primary" type="button" onClick={() => setGuideComplete(guide!.id, true)}>
                  <Icon name="check" /> Mark complete
                </button>
              ) : state === 'complete' ? (
                <button className="btn btn--sm btn--ghost" type="button" onClick={() => setGuideComplete(guide!.id, false)}>
                  Mark in progress
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* --------------------------------- Checklist --------------------------------- */

/** What's been added to the brand so far, and what might still be missing. Strategy comes first, since that's step one. */
function Checklist({ base }: { base: string }) {
  const bundle = useWorkspaceBundle();
  const groups = brandChecklist(bundle);
  const missing = groups.flatMap((g) => g.items).filter((i) => !i.done);
  return (
    <section className="panel" data-testid="checklist">
      <div className="panel__head">
        <h2 className="h-section">What’s been added</h2>
      </div>
      <div className="panel__body checklist">
        {missing.length ? (
          <div className="checklist__missing" data-testid="missing">
            <p className="checklist__group-label">Might be missing</p>
            <p className="checklist__missing-list">
              {missing.map((item, i) => (
                <span key={item.id}>
                  <Link href={`${base}/${item.href}`} data-testid={`missing-${item.id}`}>
                    {item.label}
                  </Link>
                  {i < missing.length - 1 ? ', ' : ''}
                </span>
              ))}
            </p>
          </div>
        ) : (
          <p className="checklist__complete">Everything on the standard list is in.</p>
        )}
        {groups.map((g) => {
          const added = g.items.filter((i) => i.done);
          return (
            <div key={g.label} className="checklist__group">
              <p className="checklist__group-label">{g.label}</p>
              {added.length ? (
                <ul>
                  {added.map((item) => (
                    <li key={item.id} className="checklist__item" data-testid={`check-${item.id}`}>
                      <Link className="checklist__label" href={`${base}/${item.href}`}>
                        <strong>{item.label}</strong>
                        <span>{item.detail}</span>
                      </Link>
                      {item.assets.length ? (
                        <span className="checklist__thumbs">
                          {item.assets.map((a) => (
                            <AssetThumb key={a.id} asset={a} />
                          ))}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="checklist__none">Nothing added yet.</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function BrandSettings() {
  const { brand, assets } = useWorkspaceBundle();
  const [slug, setSlug] = useState(brand.slug);
  const slugError = !isValidSlug(slug)
    ? 'Use lowercase letters, numbers and single hyphens.'
    : slugTaken(getDatabase(), slug, brand.id)
      ? 'Another brand already uses this slug.'
      : null;
  const images = assets.filter((a) => isPreviewable(a));

  return (
    <section className="panel">
      <div className="panel__head">
        <h2 className="h-section">Brand settings</h2>
      </div>
      <div className="panel__body">
        <div className="grid-2">
          <Field label="Brand name">
            {(id) => (
              <input
                id={id}
                className="input"
                value={brand.name}
                maxLength={80}
                onChange={(e) => updateBrand(brand.id, { name: e.target.value })}
              />
            )}
          </Field>
          <Field label="Industry or category">
            {(id) => (
              <input
                id={id}
                className="input"
                value={brand.industry}
                maxLength={80}
                onChange={(e) => updateBrand(brand.id, { industry: e.target.value })}
              />
            )}
          </Field>
        </div>
        <Field label="Description">
          {(id) => (
            <textarea
              id={id}
              className="textarea"
              rows={2}
              value={brand.description}
              maxLength={400}
              onChange={(e) => updateBrand(brand.id, { description: e.target.value })}
            />
          )}
        </Field>
        <div className="grid-2" style={{ marginTop: 16 }}>
          <Field
            label="Guide URL slug"
            error={slugError}
            hint={<span className="mono">/b/{brand.slug}</span>}
          >
            {(id) => (
              <input
                id={id}
                className="input"
                value={slug}
                maxLength={60}
                aria-invalid={!!slugError}
                onChange={(e) => {
                  const v = e.target.value.toLowerCase();
                  setSlug(v);
                  if (isValidSlug(v) && !slugTaken(getDatabase(), v, brand.id)) updateBrand(brand.id, { slug: v });
                }}
              />
            )}
          </Field>
          <Field label="Thumbnail">
            {(id) => (
              <select
                id={id}
                className="select"
                value={brand.thumbnailAssetId ?? ''}
                onChange={(e) => updateBrand(brand.id, { thumbnailAssetId: e.target.value || null })}
              >
                <option value="">Monogram</option>
                {images.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
      </div>
    </section>
  );
}
