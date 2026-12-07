'use client';
/**
 * Review before uploading: shows how the chosen files will be grouped into
 * library items and color versions, read from their names. Everything is
 * editable, and nothing is sent until you press Upload.
 */
import { useCallback, useMemo, useState } from 'react';
import { Modal, Segmented, useToast } from '@/components/ui/primitives';
import { ASSET_CATEGORIES, ASSET_CATEGORY_LABELS, type AssetCategory } from '@/lib/model/types';
import type { PlannedItem, UploadProgress } from '@/lib/uploads';
import { formatBytes } from '@/lib/utils';

/** One category for a whole upload (the way a single folder or a few files are uploaded). */
function guessCategory(plan: PlannedItem[]): AssetCategory {
  const counts = new Map<AssetCategory, number>();
  for (const g of plan) if (g.category) counts.set(g.category, (counts.get(g.category) ?? 0) + g.files.length);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top) return top;
  const names = plan.flatMap((g) => g.files.map((f) => `${f.relPath} ${f.file.name}`.toLowerCase())).join(' ');
  if (/\bicons?\b/.test(names)) return 'icons';
  if (/\b(pattern|texture)s?\b/.test(names)) return 'patterns-textures';
  if (/\b(brand ?mark|submark|monogram|badge)s?\b/.test(names)) return 'brand-marks';
  if (/\b(secondary|alternate|alt)\b/.test(names)) return 'secondary-logos';
  if (/\blogos?\b|wordmark/.test(names)) return 'primary-logos';
  if (/\.(jpe?g|webp|heic)\b/.test(names)) return 'photography';
  return 'other';
}

const ext = (name: string) => (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toUpperCase();

export function UploadReview({
  plan: initial,
  onClose,
  onUpload,
}: {
  plan: PlannedItem[];
  onClose: () => void;
  onUpload: (plan: PlannedItem[], category: AssetCategory | ((item: PlannedItem) => AssetCategory), progress: (p: UploadProgress) => void) => Promise<string>;
}) {
  const [plan, setPlan] = useState(initial);
  const [category, setCategory] = useState<AssetCategory>(() => guessCategory(initial));
  // A whole Brand Assets folder (several kinds of files) is sorted into categories by its subfolders.
  const mixed = new Set(initial.map((g) => g.category).filter(Boolean)).size > 1;
  const [sorted, setSorted] = useState(mixed);
  const [itemCats, setItemCats] = useState<Record<string, AssetCategory>>(() =>
    Object.fromEntries(initial.map((g) => [g.key, g.category ?? guessCategory(initial)])),
  );
  const catOf = useCallback((g: PlannedItem) => itemCats[g.key] ?? category, [itemCats, category]);
  const [asOne, setAsOne] = useState(false);
  const [oneName, setOneName] = useState(() => initial[0]?.name ?? '');
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const toast = useToast();
  const busy = !!progress;
  const close = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);

  const fileCount = plan.reduce((n, g) => n + g.files.length, 0);
  const bytes = plan.reduce((n, g) => n + g.files.reduce((m, f) => m + f.file.size, 0), 0);
  const effective: PlannedItem[] = useMemo(
    () => (asOne ? [{ key: 'one', name: oneName.trim() || 'Untitled', files: plan.flatMap((g) => g.files), category: null }] : plan),
    [asOne, oneName, plan],
  );

  /** Combine the ticked items into the first one. Versions that would clash take their item's name. */
  const combine = () => {
    setPlan((p) => {
      const chosen = p.filter((g) => picked.includes(g.key));
      if (chosen.length < 2) return p;
      const [first, ...rest] = chosen;
      const taken = new Set(first.files.map((f) => f.variant));
      const merged = [...first.files];
      for (const g of rest) {
        for (const f of g.files) {
          let variant = f.variant;
          if (taken.has(variant) && !first.files.some((x) => x.variant === variant && x.file.name.replace(/\.[^.]+$/, '') === f.file.name.replace(/\.[^.]+$/, ''))) {
            variant = variant === 'Full Color' ? g.name : `${g.name} ${variant}`;
          }
          taken.add(variant);
          merged.push({ ...f, variant });
        }
      }
      return p.filter((g) => !picked.includes(g.key) || g.key === first.key).map((g) => (g.key === first.key ? { ...g, files: merged } : g));
    });
    setPicked([]);
  };

  const setItemName = (key: string, name: string) => setPlan((p) => p.map((g) => (g.key === key ? { ...g, name } : g)));
  const setVariant = (key: string, variant: string, to: string) =>
    setPlan((p) => p.map((g) => (g.key === key ? { ...g, files: g.files.map((f) => (f.variant === variant ? { ...f, variant: to } : f)) } : g)));

  return (
    <Modal
      title="Review your upload"
      description="Files are grouped into items by name, and the color words in each name become its versions. Change anything before uploading."
      onClose={close}
      footer={
        <>
          <button className="btn" type="button" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button
            className="btn btn--primary"
            type="button"
            disabled={busy || !fileCount}
            data-testid="upload-confirm"
            onClick={async () => {
              setError(null);
              setProgress({ done: 0, total: fileCount });
              try {
                const msg = await onUpload(effective, sorted && !asOne ? catOf : category, setProgress);
                toast(msg);
                onClose();
              } catch (e) {
                setError(e instanceof Error ? e.message : 'That upload didn’t work. Try again.');
                setProgress(null);
              }
            }}
          >
            {busy
              ? `Uploading ${Math.min(progress!.done + 1, progress!.total)} of ${progress!.total}…`
              : `Upload ${fileCount} ${fileCount === 1 ? 'file' : 'files'} as ${effective.length} ${effective.length === 1 ? 'item' : 'items'}`}
          </button>
        </>
      }
    >
      <div className="upload-review">
        <div className="upload-review__controls">
          {mixed && !asOne ? (
            <div className="field">
              <span className="field__label">Categories</span>
              <Segmented
                label="Categories"
                value={sorted ? 'sorted' : 'one'}
                onChange={(v) => !busy && setSorted(v === 'sorted')}
                options={[
                  { value: 'sorted', label: 'Sort automatically' },
                  { value: 'one', label: 'All in one' },
                ]}
              />
            </div>
          ) : null}
          {!sorted || asOne || !mixed ? (
            <label className="field">
              <span className="field__label">Category</span>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value as AssetCategory)} disabled={busy} data-testid="upload-category">
                {ASSET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {ASSET_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="field">
            <span className="field__label">Group as</span>
            <Segmented
              label="Group as"
              value={asOne ? 'one' : 'name'}
              onChange={(v) => !busy && setAsOne(v === 'one')}
              options={[
                { value: 'name', label: `By name (${plan.length})` },
                { value: 'one', label: 'All as one item' },
              ]}
            />
          </div>
        </div>
        <p className="subtle upload-review__total">
          {fileCount} {fileCount === 1 ? 'file' : 'files'} · {formatBytes(bytes)}
        </p>

        {asOne ? (
          <ReviewItem name={oneName} onName={setOneName} files={plan.flatMap((g) => g.files)} busy={busy} onVariant={() => {}} lockedVersions />
        ) : (
          <>
            {plan.length > 1 ? (
              <div className="upload-review__combine">
                <span className="subtle">Tick items that belong together to combine them into one.</span>
                <button className="btn btn--sm" type="button" disabled={busy || picked.length < 2} onClick={combine} data-testid="combine-items">
                  Combine {picked.length >= 2 ? picked.length : ''} items
                </button>
              </div>
            ) : null}
            {(sorted && mixed ? [...plan].sort((a, b) => ASSET_CATEGORIES.indexOf(catOf(a)) - ASSET_CATEGORIES.indexOf(catOf(b))) : plan).map((g) => (
            <ReviewItem
              key={g.key}
              category={sorted && mixed ? catOf(g) : undefined}
              onCategory={(c) => setItemCats((m) => ({ ...m, [g.key]: c }))}
              picked={plan.length > 1 ? picked.includes(g.key) : undefined}
              onPick={(v) => setPicked((p) => (v ? [...p, g.key] : p.filter((k) => k !== g.key)))}
              name={g.name}
              onName={(n) => setItemName(g.key, n)}
              files={g.files}
              busy={busy}
              onVariant={(from, to) => setVariant(g.key, from, to)}
            />
            ))}
          </>
        )}

        {error ? (
          <p className="callout callout--warn" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function ReviewItem({
  name,
  onName,
  files,
  busy,
  onVariant,
  lockedVersions,
  picked,
  onPick,
  category,
  onCategory,
}: {
  category?: AssetCategory;
  onCategory?: (c: AssetCategory) => void;
  picked?: boolean;
  onPick?: (v: boolean) => void;
  name: string;
  onName: (n: string) => void;
  files: PlannedItem['files'];
  busy: boolean;
  onVariant: (from: string, to: string) => void;
  lockedVersions?: boolean;
}) {
  const versions = Array.from(
    files.reduce((m, f) => m.set(f.variant, [...(m.get(f.variant) ?? []), ext(f.file.name)]), new Map<string, string[]>()),
  ).sort(([a], [b]) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }));
  return (
    <div className="upload-review__item" data-testid="review-item">
      <div className="upload-review__head">
        {picked !== undefined ? (
          <input
            type="checkbox"
            className="upload-review__pick"
            checked={picked}
            onChange={(e) => onPick?.(e.target.checked)}
            disabled={busy}
            aria-label={`Combine ${name}`}
          />
        ) : null}
        <label className="field">
          <span className="field__label">Item name</span>
          <input className="input" value={name} onChange={(e) => onName(e.target.value)} disabled={busy} />
        </label>
        {category ? (
          <label className="field">
            <span className="field__label">Category</span>
            <select className="select" value={category} onChange={(e) => onCategory?.(e.target.value as AssetCategory)} disabled={busy} data-testid="review-item-category">
              {ASSET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {ASSET_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <span className="field__label">{versions.length === 1 ? 'Version' : `${versions.length} versions`}</span>
      <ul className="upload-review__versions">
        {versions.map(([variant, formats]) => (
          <li key={variant}>
            {lockedVersions ? (
              <span className="upload-review__vname">{variant}</span>
            ) : (
              <input
                className="input input--sm"
                defaultValue={variant}
                aria-label={`Version name for ${variant}`}
                disabled={busy}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && v !== variant) onVariant(variant, v);
                }}
              />
            )}
            <span className="subtle">{Array.from(new Set(formats)).sort().join(', ')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
