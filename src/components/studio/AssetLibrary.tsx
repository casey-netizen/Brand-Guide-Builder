'use client';
import { useMemo, useState } from 'react';
import { AssetThumb } from '@/components/ui/AssetThumb';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog, Field, Modal, Segmented, Switch } from '@/components/ui/primitives';
import { UploadButton } from '@/components/ui/UploadButton';
import { deleteStored } from '@/lib/cloud/files';
import { planUpload, uploadPlan, uploadVersions, type PlannedItem } from '@/lib/uploads';
import { UploadReview } from './UploadReview';
import { paletteColorWords } from '@/lib/naming';
import {
  assetsInTree,
  buildFolderTree,
  fileCount,
  fileUrl,
  filesForVariant,
  formatOf,
  formatsOf,
  totalBytes,
  variantsOf,
  type FolderNode,
} from '@/lib/assets';
import { ASSET_CATEGORIES, ASSET_CATEGORY_LABELS, type AssetCategory, type BrandAsset, type PreviewBackground } from '@/lib/model/types';
import { addAssetFiles, addAssets, deleteAsset, deleteAssets, mergeAssets, removeAssetFile, updateAsset, updateAssetVariant } from '@/lib/store/actions';
import { sectionsUsingAsset } from '@/lib/store/selectors';
import { cx, formatBytes } from '@/lib/utils';
import { useWorkspaceBundle } from './BrandWorkspace';

export function AssetLibrary() {
  const bundle = useWorkspaceBundle();
  const colorWords = useColorWords();
  const { assets } = bundle;
  const [folder, setFolder] = useState<string>(''); // '' = everything
  const [selectedId, setSelectedId] = useState<string | null>(assets[0]?.id ?? null);
  const tree = useMemo(() => buildFolderTree(assets), [assets]);
  const visible = folder ? assets.filter((a) => a.folder === folder || a.folder.startsWith(`${folder}/`)) : assets;
  const selected = assets.find((a) => a.id === selectedId) ?? null;
  const hiddenCount = assets.filter((a) => !a.published).length;
  const [plan, setPlan] = useState<PlannedItem[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const pickedAssets = assets.filter((a) => picked.includes(a.id));
  const allVisiblePicked = visible.length > 0 && visible.every((a) => picked.includes(a.id));
  const togglePick = (id: string, on: boolean) => setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
  // Combining: the items to combine, and which one they go into.
  const [combine, setCombine] = useState<{ ids: string[]; into: string } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const mostVersions = (ids: string[]) =>
    ids.map((id) => assets.find((a) => a.id === id)!).filter(Boolean).sort((a, b) => variantsOf(b).length - variantsOf(a).length)[0]?.id ?? ids[0];
  const startCombine = (ids: string[], into?: string) => setCombine({ ids, into: into ?? mostVersions(ids) });
  const dropOn = (targetId: string) => {
    const from = dragId;
    setDragId(null);
    setDropId(null);
    if (!from || from === targetId) return;
    // Dragging one of several ticked items brings all the ticked ones along.
    const moving = picked.includes(from) ? picked.filter((id) => id !== targetId) : [from];
    startCombine([targetId, ...moving], targetId);
  };

  return (
    <div className="page page--wide">
      <header className="page-head" style={{ marginBottom: 24 }}>
        <div>
          <p className="eyebrow">Library</p>
          <h2 className="display display--lg">Brand assets</h2>
          <p className="muted" style={{ marginTop: 8 }}>
            {assets.length} items · {fileCount(assets)} files · {formatBytes(totalBytes(assets))}
            {hiddenCount ? ` · ${hiddenCount} hidden from clients` : ''}
          </p>
        </div>
        <div className="row">
          <UploadButton multiple testId="upload-files" onFiles={async (files) => setPlan(planUpload(files, colorWords))}>
            Upload files
          </UploadButton>
          <UploadButton folder primary testId="upload-folder" onFiles={async (files) => setPlan(planUpload(files, colorWords))}>
            Upload a folder
          </UploadButton>
        </div>
      </header>
      <p className="callout" style={{ marginBottom: 24 }}>
        <Icon name="layers" />
        <span>
          Each item is one design with all its color versions and formats. The color words in each file name become
          versions, so <em>Wordmark Dark Teal Logo.svg</em> and <em>Wordmark White Logo.png</em> become one Wordmark Logo
          with two versions. Upload a client’s whole <em>Brand Assets</em> folder (from Google Drive in Finder) and each
          item is sorted into a category by its subfolder. You’ll see and can change everything before it uploads. Vector
          files (SVG, EPS, AI, PDF) go in <em>Vector Files</em>, so the client’s Download all ZIP mirrors your Drive.
        </span>
      </p>

      <div className="asset-layout asset-layout--three">
        <nav className="folder-nav" aria-label="Folders">
          <button type="button" className="folder-nav__item" aria-current={folder === '' ? 'true' : undefined} onClick={() => setFolder('')}>
            <Icon name="layers" />
            <span>All assets</span>
            <span className="folder-nav__count">{assets.length}</span>
          </button>
          {tree.children.map((n) => (
            <FolderNavItem key={n.path} node={n} depth={0} current={folder} onPick={setFolder} />
          ))}
        </nav>

        {visible.length === 0 ? (
          <div className="empty">
            <p>Nothing in this folder yet.</p>
          </div>
        ) : (
          <div className="asset-main">
          <div className="bulk-bar" data-active={picked.length ? 'true' : undefined}>
            <label className="bulk-bar__all">
              <input
                type="checkbox"
                checked={allVisiblePicked}
                ref={(el) => {
                  if (el) el.indeterminate = picked.length > 0 && !allVisiblePicked;
                }}
                onChange={(e) =>
                  setPicked((p) =>
                    e.target.checked ? Array.from(new Set([...p, ...visible.map((a) => a.id)])) : p.filter((id) => !visible.some((a) => a.id === id)),
                  )
                }
                data-testid="pick-all"
              />
              <span>{picked.length ? `${picked.length} selected` : `Select ${folder ? 'all in this folder' : 'all'}`}</span>
            </label>
            {picked.length ? (
              <div className="row">
                <button className="btn btn--sm" type="button" onClick={() => setPicked([])}>
                  Clear
                </button>
                {picked.length > 1 ? (
                  <button className="btn btn--sm" type="button" onClick={() => startCombine(picked)} data-testid="bulk-combine">
                    Combine {picked.length}
                  </button>
                ) : null}
                <button className="btn btn--sm btn--danger" type="button" onClick={() => setConfirmBulk(true)} data-testid="bulk-delete">
                  <Icon name="trash" /> Delete {picked.length}
                </button>
              </div>
            ) : null}
          </div>
          <div className="asset-grid">
            {visible.map((a) => {
              const variants = variantsOf(a);
              const isPicked = picked.includes(a.id);
              return (
                <div
                  key={a.id}
                  className={cx('asset-card-wrap', isPicked && 'asset-card-wrap--picked', dropId === a.id && 'asset-card-wrap--drop', dragId === a.id && 'asset-card-wrap--dragging')}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', a.id);
                    setDragId(a.id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setDropId(null);
                  }}
                  onDragOver={(e) => {
                    if (!dragId || dragId === a.id) return;
                    e.preventDefault();
                    if (dropId !== a.id) setDropId(a.id);
                  }}
                  onDragLeave={() => dropId === a.id && setDropId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    dropOn(a.id);
                  }}
                  title="Drag onto another item to combine them"
                >
                <input
                  type="checkbox"
                  className="asset-card__pick"
                  checked={isPicked}
                  onChange={(e) => togglePick(a.id, e.target.checked)}
                  aria-label={`Select ${a.name}`}
                />
                <button
                  type="button"
                  className={cx('asset-card', !a.published && 'asset-card--unpublished')}
                  aria-pressed={a.id === selectedId}
                  onClick={() => setSelectedId(a.id)}
                  data-testid="asset-card"
                >
                  <AssetThumb asset={a} />
                  <span className="asset-card__body">
                    <span className="asset-card__name">{a.name}</span>
                    <span className="asset-card__meta">
                      <span>
                        {variants.length > 1 ? `${variants.length} versions · ` : ''}
                        {formatsOf(a).join(', ')}
                      </span>
                      {a.published ? <span className="badge badge--ok">Visible</span> : <span className="badge">Hidden</span>}
                    </span>
                  </span>
                </button>
                </div>
              );
            })}
          </div>
          </div>
        )}
        {selected ? <AssetDetail key={selected.id} asset={selected} usedIn={sectionsUsingAsset(bundle, selected.id).map((s) => s.title)} folders={allFolders(tree)} /> : null}
      </div>
      {confirmBulk ? (
        <ConfirmDialog
          title={`Delete ${pickedAssets.length} ${pickedAssets.length === 1 ? 'item' : 'items'}?`}
          body={`Removes ${pickedAssets.length === 1 ? 'it' : 'them'} and ${fileCount(pickedAssets)} ${fileCount(pickedAssets) === 1 ? 'file' : 'files'} from the library, and from any pages that show ${pickedAssets.length === 1 ? 'it' : 'them'}. It can’t be undone.`}
          confirmLabel={`Delete ${pickedAssets.length}`}
          onClose={() => setConfirmBulk(false)}
          onConfirm={() => {
            const gone = pickedAssets;
            deleteAssets(gone.map((a) => a.id));
            gone.flatMap((a) => a.files).forEach((f) => void deleteStored(f.stored));
            if (selectedId && gone.some((a) => a.id === selectedId)) setSelectedId(null);
            setPicked([]);
          }}
        />
      ) : null}
      {combine ? (
        <CombineDialog
          items={combine.ids.map((id) => assets.find((a) => a.id === id)!).filter(Boolean)}
          into={combine.into}
          onInto={(into) => setCombine({ ...combine, into })}
          onClose={() => setCombine(null)}
          onConfirm={() => {
            mergeAssets(combine.into, combine.ids.filter((id) => id !== combine.into));
            setSelectedId(combine.into);
            setPicked([]);
            setCombine(null);
          }}
        />
      ) : null}
      {plan ? (
        <UploadReview
          plan={plan}
          onClose={() => setPlan(null)}
          onUpload={async (reviewed, category, progress) => {
            const items = await uploadPlan(reviewed, category, progress);
            const ids = addAssets(bundle.brand.id, items);
            if (ids[0]) {
              setFolder('');
              setSelectedId(ids[0]);
            }
            return `Added ${items.length} ${items.length === 1 ? 'item' : 'items'} (${items.reduce((n, x) => n + x.files.length, 0)} files).`;
          }}
        />
      ) : null}
    </div>
  );
}

/** The brand's palette names count as color words when reading file names ("Pistachio Logo"). */
function useColorWords() {
  const { brand, colors } = useWorkspaceBundle();
  return useMemo(() => paletteColorWords(colors.map((c) => c.name), brand.name), [brand.name, colors]);
}

function allFolders(node: FolderNode): string[] {
  return node.children.flatMap((c) => [c.path, ...allFolders(c)]);
}

function FolderNavItem({ node, depth, current, onPick }: { node: FolderNode; depth: number; current: string; onPick: (p: string) => void }) {
  return (
    <>
      <button
        type="button"
        className="folder-nav__item"
        style={{ paddingLeft: 10 + depth * 16 }}
        aria-current={current === node.path ? 'true' : undefined}
        onClick={() => onPick(node.path)}
        data-testid="folder-nav-item"
      >
        <Icon name="folder" />
        <span>{node.name}</span>
        <span className="folder-nav__count">{assetsInTree(node).length}</span>
      </button>
      {node.children.map((c) => (
        <FolderNavItem key={c.path} node={c} depth={depth + 1} current={current} onPick={onPick} />
      ))}
    </>
  );
}

function AssetDetail({ asset, usedIn, folders }: { asset: BrandAsset; usedIn: string[]; folders: string[] }) {
  const colorWords = useColorWords();
  const variants = variantsOf(asset);
  const cover = asset.coverVariant && variants.includes(asset.coverVariant) ? asset.coverVariant : variants[0];
  const [variant, setVariant] = useState(cover ?? '');
  const current = variants.includes(variant) ? variant : variants[0];
  const files = current ? filesForVariant(asset, current) : [];
  const bg = files[0]?.background ?? 'light';
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <aside className="panel asset-detail" aria-label="Asset details">
      <AssetThumb asset={asset} variant={current} />
      <div className="panel__body">
        <Field label="Name">
          {(id) => <input id={id} className="input" value={asset.name} maxLength={100} onChange={(e) => updateAsset(asset.id, { name: e.target.value })} />}
        </Field>
        <div className="grid-2" style={{ marginTop: 12 }}>
          <Field label="Category">
            {(id) => (
              <select id={id} className="select" value={asset.category} onChange={(e) => updateAsset(asset.id, { category: e.target.value as AssetCategory })}>
                {ASSET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {ASSET_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Folder">
            {(id) => (
              <>
                <input
                  id={id}
                  className="input"
                  list="asset-folders"
                  value={asset.folder}
                  placeholder="Logos/Primary Logos"
                  onChange={(e) => updateAsset(asset.id, { folder: e.target.value.replace(/^\/+/, '') })}
                />
                <datalist id="asset-folders">
                  {folders.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
        </div>
        <Field label="Description">
          {(id) => <textarea id={id} className="textarea" rows={2} value={asset.description} onChange={(e) => updateAsset(asset.id, { description: e.target.value })} />}
        </Field>
        <Field label="Usage instructions">
          {(id) => <textarea id={id} className="textarea" rows={2} value={asset.usage} onChange={(e) => updateAsset(asset.id, { usage: e.target.value })} />}
        </Field>
        <div style={{ marginTop: 18 }}>
          <Switch
            checked={asset.published}
            onChange={(v) => updateAsset(asset.id, { published: v })}
            label={asset.published ? 'Visible in client guide' : 'Hidden from client guide'}
          />
        </div>

        <hr className="divider" />
        <div className="field__label" style={{ marginBottom: 8 }}>
          <span>Color versions</span>
          <span className="subtle">{variants.length}</span>
        </div>
        <div className="variant-list" role="group" aria-label="Color versions">
          {variants.map((v) => (
            <button key={v} type="button" className="chip" aria-pressed={v === current} onClick={() => setVariant(v)}>
              {v === cover && variants.length > 1 ? <Icon name="star" /> : null}
              {v}
            </button>
          ))}
        </div>
        {variants.length > 1 ? (
          <p className="field__hint" style={{ marginTop: 8 }}>
            {current === cover ? (
              <>
                <Icon name="star" /> {current} is the main preview, shown on the card and in the guide.
              </>
            ) : (
              <button className="link-btn" type="button" onClick={() => updateAsset(asset.id, { coverVariant: current })} data-testid="set-cover">
                Use {current} as the main preview
              </button>
            )}
          </p>
        ) : null}
        <div className="row row--wrap" style={{ marginTop: 10 }}>
          <UploadButton
            small
            multiple
            testId="upload-version"
            onFiles={async (files, progress) => {
              const added = await uploadVersions(files, asset.folder, progress, colorWords);
              addAssetFiles(asset.id, added);
              setVariant(added[0].variant);
              return `Added ${added.length} ${added.length === 1 ? 'file' : 'files'} to ${asset.name}.`;
            }}
          >
            Upload a version
          </UploadButton>
        </div>
        <p className="field__hint" style={{ marginTop: 6 }}>
          The version is read from the file name (e.g. “… White.png”); rename it below if needed.
        </p>
        {current ? (
          <div className="variant-detail">
            <VariantName key={current} assetId={asset.id} variant={current} onRenamed={setVariant} />
            <div className="field" style={{ marginTop: 12 }}>
              <span className="field__label">Preview backdrop</span>
              <Segmented<PreviewBackground>
                label="Preview backdrop"
                block
                value={bg}
                onChange={(background) => updateAssetVariant(asset.id, current, { background })}
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                  { value: 'checker', label: 'Transparent' },
                ]}
              />
            </div>
            <ul className="file-list">
              {files.map((f) => (
                <li key={f.id}>
                  <span className="file-list__fmt">{formatOf(f)}</span>
                  <span className="file-list__path" title={f.path}>
                    {f.path}
                  </span>
                  <span className="subtle">{formatBytes(f.bytes)}</span>
                  <a className="icon-btn" href={fileUrl(f)} download={f.fileName} aria-label={`Download ${f.fileName}`}>
                    <Icon name="download" />
                  </a>
                  <button
                    className="icon-btn icon-btn--danger"
                    type="button"
                    aria-label={`Remove ${f.fileName}`}
                    onClick={() => {
                      removeAssetFile(asset.id, f.id);
                      void deleteStored(f.stored);
                    }}
                  >
                    <Icon name="trash" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <hr className="divider" />
        <p className="field__label" style={{ marginBottom: 8 }}>
          Used in
        </p>
        <div className="used-in">
          {usedIn.length ? usedIn.map((t) => <span key={t} className="badge">{t}</span>) : <span className="subtle" style={{ fontSize: 12.5 }}>Download library only</span>}
        </div>

        <hr className="divider" />
        <button className="btn btn--sm btn--danger" type="button" onClick={() => setConfirmDelete(true)} data-testid="delete-asset">
          <Icon name="trash" /> Delete item
        </button>
      </div>
      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete ${asset.name}?`}
          body={`Removes it and its ${asset.files.length} ${asset.files.length === 1 ? 'file' : 'files'} from the library${usedIn.length ? ', and from the pages that show it' : ''}. It can’t be undone.`}
          confirmLabel="Delete item"
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => {
            const files = asset.files;
            deleteAsset(asset.id);
            files.forEach((f) => void deleteStored(f.stored));
          }}
        />
      ) : null}
    </aside>
  );
}

function VariantName({ assetId, variant, onRenamed }: { assetId: string; variant: string; onRenamed: (v: string) => void }) {
  const [draft, setDraft] = useState(variant);
  const commit = () => {
    const next = draft.trim();
    if (next && next !== variant) {
      updateAssetVariant(assetId, variant, { variant: next });
      onRenamed(next);
    } else setDraft(variant);
  };
  return (
    <Field label="Version name">
      {(id) => (
        <input
          id={id}
          className="input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      )}
    </Field>
  );
}

/** Pick which item the others go into, then combine. */
function CombineDialog({
  items,
  into,
  onInto,
  onClose,
  onConfirm,
}: {
  items: BrandAsset[];
  into: string;
  onInto: (id: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const keep = items.find((a) => a.id === into) ?? items[0];
  const others = items.filter((a) => a.id !== keep.id);
  const versions = items.reduce((n, a) => n + variantsOf(a).length, 0);
  return (
    <Modal
      title={`Combine ${items.length} items`}
      description="Their color versions become one item. Guide pages that showed any of them will show the combined item."
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" type="button" onClick={onConfirm} data-testid="combine-confirm">
            Combine into “{keep.name}”
          </button>
        </>
      }
    >
      <p className="field__label" style={{ marginBottom: 8 }}>Keep the name and folder of</p>
      <div className="combine-list" role="radiogroup">
        {items.map((a) => (
          <label key={a.id} className={cx('combine-option', a.id === keep.id && 'combine-option--on')}>
            <input type="radio" name="combine-into" checked={a.id === keep.id} onChange={() => onInto(a.id)} />
            <span className="combine-option__thumb">
              <AssetThumb asset={a} />
            </span>
            <span className="combine-option__text">
              <span className="combine-option__name">{a.name}</span>
              <span className="muted">
                {variantsOf(a).length} {variantsOf(a).length === 1 ? 'version' : 'versions'} · {a.folder}
              </span>
            </span>
          </label>
        ))}
      </div>
      <p className="muted" style={{ marginTop: 12 }}>
        Result: one item with {versions} {versions === 1 ? 'version' : 'versions'}. {others.length === 1 ? `“${others[0].name}”` : `The other ${others.length}`} will
        no longer be a separate item. A version name that’s already taken gets a number, like “Rose 2”.
      </p>
    </Modal>
  );
}
