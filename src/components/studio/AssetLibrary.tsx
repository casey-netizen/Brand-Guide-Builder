'use client';
import { useMemo, useState } from 'react';
import { AssetThumb } from '@/components/ui/AssetThumb';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog, Field, Segmented, Switch } from '@/components/ui/primitives';
import { UploadButton } from '@/components/ui/UploadButton';
import { UPLOADS_AVAILABLE, deleteStored } from '@/lib/cloud/files';
import { uploadAsItems, uploadVersions } from '@/lib/uploads';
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
import { addAssetFiles, addAssets, deleteAsset, removeAssetFile, updateAsset, updateAssetVariant } from '@/lib/store/actions';
import { sectionsUsingAsset } from '@/lib/store/selectors';
import { cx, formatBytes } from '@/lib/utils';
import { useWorkspaceBundle } from './BrandWorkspace';

export function AssetLibrary() {
  const bundle = useWorkspaceBundle();
  const { assets } = bundle;
  const [folder, setFolder] = useState<string>(''); // '' = everything
  const [selectedId, setSelectedId] = useState<string | null>(assets[0]?.id ?? null);
  const tree = useMemo(() => buildFolderTree(assets), [assets]);
  const visible = folder ? assets.filter((a) => a.folder === folder || a.folder.startsWith(`${folder}/`)) : assets;
  const selected = assets.find((a) => a.id === selectedId) ?? null;
  const hiddenCount = assets.filter((a) => !a.published).length;
  const [uploadCategory, setUploadCategory] = useState<AssetCategory>('primary-logos');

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
          <label className="upload-as">
            <span>Upload as</span>
            <select
              className="select"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as AssetCategory)}
              disabled={!UPLOADS_AVAILABLE}
              aria-label="Category for uploaded files"
            >
              {ASSET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {ASSET_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <UploadButton
            multiple
            primary
            testId="upload-files"
            onFiles={async (files, progress) => {
              const items = await uploadAsItems(files, uploadCategory, progress);
              const ids = addAssets(bundle.brand.id, items);
              if (ids[0]) {
                setFolder('');
                setSelectedId(ids[0]);
              }
              return `Added ${items.length} ${items.length === 1 ? 'item' : 'items'} (${files.length} ${files.length === 1 ? 'file' : 'files'}).`;
            }}
          >
            Upload files
          </UploadButton>
          <button className="btn" type="button" disabled title="Google Drive import arrives in Phase 3">
            <Icon name="folder" /> Import from Drive
          </button>
        </div>
      </header>
      <p className="callout" style={{ marginBottom: 24 }}>
        <Icon name="layers" />
        <span>
          Each item is one design with all its color versions and formats. Files that share a name are grouped into one
          item: <em>Logo.svg</em>, <em>Logo.png</em> and <em>Logo White.png</em> become one logo with a Full Color and a
          White version. Vector files (SVG, EPS, AI, PDF) go in <em>Vector Files</em>, so the client’s Download all ZIP
          mirrors your Drive. Import from Drive arrives in Phase 3.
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
          <div className="asset-grid">
            {visible.map((a) => {
              const variants = variantsOf(a);
              return (
                <button
                  key={a.id}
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
              );
            })}
          </div>
        )}
        {selected ? <AssetDetail key={selected.id} asset={selected} usedIn={sectionsUsingAsset(bundle, selected.id).map((s) => s.title)} folders={allFolders(tree)} /> : null}
      </div>
    </div>
  );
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
  const variants = variantsOf(asset);
  const [variant, setVariant] = useState(variants[0] ?? '');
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
              {v}
            </button>
          ))}
        </div>
        <div className="row row--wrap" style={{ marginTop: 10 }}>
          <UploadButton
            small
            multiple
            testId="upload-version"
            onFiles={async (files, progress) => {
              const added = await uploadVersions(files, asset.folder, progress);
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
