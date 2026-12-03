'use client';
import { DEFAULT_STUDIO_NAME, GUIDE_HOST } from '@/lib/site';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Field, Loading, Modal } from '@/components/ui/primitives';
import { brandCardArt } from '@/lib/brand-card';
import type { Database } from '@/lib/model/types';
import { createBrand, slugTaken } from '@/lib/store/actions';
import { getBrandBundle, type BrandBundle } from '@/lib/store/selectors';
import { getLoadWarning, useDatabase } from '@/lib/store/store';
import { formatRelative, inkFor, isValidSlug, slugify } from '@/lib/utils';

export function Dashboard() {
  const db = useDatabase();
  const [creating, setCreating] = useState(false);
  const bundles = useMemo(
    () =>
      db
        ? db.brands
            .map((b) => getBrandBundle(db, b.id))
            .filter((b): b is BrandBundle => !!b)
            .sort((a, b) => b.brand.updatedAt.localeCompare(a.brand.updatedAt))
        : [],
    [db],
  );
  if (!db) return <Loading label="Opening your studio" />;
  const warning = getLoadWarning();

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{db.studios[0]?.name || DEFAULT_STUDIO_NAME}</p>
          <h1 className="display display--xl">Brands</h1>
          <p className="muted" style={{ marginTop: 10 }}>
            {bundles.length === 0
              ? 'No brands yet.'
              : `${bundles.length} brand${bundles.length === 1 ? '' : 's'} · open one to edit its guide`}
          </p>
        </div>
        <button className="btn btn--primary" type="button" onClick={() => setCreating(true)}>
          <Icon name="plus" /> New brand
        </button>
      </header>

      {warning ? (
        <div className="callout callout--warn" style={{ marginBottom: 24 }} role="alert">
          {warning}
        </div>
      ) : null}

      <div className="brand-grid">
        {bundles.map((b) => (
          <BrandTile key={b.brand.id} bundle={b} />
        ))}
        <button type="button" className="brand-tile brand-tile--new" onClick={() => setCreating(true)}>
          <span>
            <span className="plus">
              <Icon name="plus" />
            </span>
            Create a brand
          </span>
        </button>
      </div>

      {creating ? <CreateBrandModal db={db} onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

/**
 * A brand's tile stays black until its Brand Guide colors are in (direction palettes don't count).
 * Then it shows the main color, the palette along the bottom, and the primary logo.
 */
function BrandTile({ bundle }: { bundle: BrandBundle }) {
  const { brand, sections } = bundle;
  const art = brandCardArt(bundle);
  const branded = art.branded;
  const bg = art.background;
  const logo = art.logo;
  return (
    <Link href={`/studio/brands/${brand.id}`} className="brand-tile" data-testid="brand-tile" data-branded={branded || undefined}>
      <div className="brand-tile__art" style={{ background: bg, color: inkFor(bg) }}>
        {branded && logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={art.logoUrl ?? ''} alt="" />
        ) : (
          <span className="brand-tile__monogram">{brand.name.slice(0, 1).toUpperCase()}</span>
        )}
        {art.strip.length ? (
          <div className="brand-tile__strip" aria-hidden>
            {art.strip.map((hex, i) => (
              <span key={i} style={{ background: hex }} />
            ))}
          </div>
        ) : null}
      </div>
      <div className="brand-tile__body">
        <span className="brand-tile__name">{brand.name}</span>
        <span className="brand-tile__meta">
          <span className="badge badge--draft badge--dot">Draft</span>
          {brand.isDemo ? <span className="badge badge--demo">Demo content</span> : null}
          <span>
            {sections.length} section{sections.length === 1 ? '' : 's'} · {formatRelative(brand.updatedAt)}
          </span>
        </span>
      </div>
    </Link>
  );
}

function CreateBrandModal({ db, onClose }: { db: Database; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const effectiveSlug = slugEdited ? slug : slugify(name);
  const nameError = !name.trim() ? 'Give the brand a name.' : null;
  const slugError = !effectiveSlug
    ? 'Add a URL slug.'
    : !isValidSlug(effectiveSlug)
      ? 'Use lowercase letters, numbers and single hyphens.'
      : slugTaken(db, effectiveSlug)
        ? 'Another brand already uses this slug.'
        : null;

  const submit = () => {
    setSubmitted(true);
    if (nameError || slugError) return;
    const id = createBrand({ name, slug: effectiveSlug, industry, description });
    onClose();
    router.push(`/studio/brands/${id}`);
  };

  return (
    <Modal
      title="New brand"
      description="Starts with a cover, story, color and typography section. You can change everything later."
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" type="submit" form="create-brand">
            Create brand
          </button>
        </>
      }
    >
      <form
        id="create-brand"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <Field label="Brand name" error={submitted ? nameError : null}>
          {(id) => (
            <input
              id={id}
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Northbound Coffee"
              aria-invalid={submitted && !!nameError}
              autoComplete="off"
              maxLength={80}
            />
          )}
        </Field>
        <Field
          label="Guide URL"
          error={(submitted || slugEdited) && effectiveSlug ? slugError : submitted ? slugError : null}
          hint={<span className="mono">{GUIDE_HOST}/{effectiveSlug || '…'}</span>}
        >
          {(id) => (
            <input
              id={id}
              className="input"
              value={effectiveSlug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value.toLowerCase());
              }}
              aria-invalid={(submitted || slugEdited) && !!slugError}
              autoComplete="off"
              maxLength={60}
            />
          )}
        </Field>
        <Field label="Industry or category">
          {(id) => (
            <input
              id={id}
              className="input"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g. Hospitality"
              maxLength={80}
            />
          )}
        </Field>
        <Field label="Short description">
          {(id) => (
            <textarea
              id={id}
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={400}
            />
          )}
        </Field>
      </form>
    </Modal>
  );
}
