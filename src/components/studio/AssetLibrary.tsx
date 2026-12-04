'use client';
import { useMemo, useState } from 'react';
import { AssetThumb } from '@/components/ui/AssetThumb';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog, Field, Modal, Segmented, Switch } from '@/components/ui/primitives';
import { UploadButton } from '@/components/ui/UploadButton';
import { deleteStored } from '@/lib/cloud/files';
import { planUpload, uploadPlan, uploadVersions, type PlannedItem } from '@/lib/uploads';
import { UploadReview } from './UploadReview';
import { CATEGORY_FOLDERS, paletteColorWords } from '@/lib/naming';
import {
  assetsInTree,
  buildFolderTree,
  cleanFolder,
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
import { addAssetFiles, addAssetFolder, addAssets, deleteAsset, deleteAssets, mergeAssets, moveAssets, removeAssetFile, removeAssetFolder, updateAsset, updateAssetVariant } from '@/lib/store/actions';
import { sectionsUsingAsset } from '@/lib/store/selectors';
import { cx, formatBytes } from '@/lib/utils';
import { useWorkspaceBundle } from './BrandWorkspace';

export function AssetLibrary() {
  const bundle = useWorkspaceBundle();
  const colorWords = useColorWords();
  const { assets } = bundle;
  const [folder, setFolder] = useState<string>(''); // '' = everything
  const [selectedId, setSelectedId] = useState<string | null>(assets[0]?.id ?? null);
  const handMade = bundle.brand.assetFolders;
  const tree = useMemo(() => buildFolderTree(assets, handMade), [assets, handMade]);
  // Every folder an item can go in: each category's own folder, plus all subfolders.
  const folderChoices = useMemo(
    () => Array.from(new Set([...Object.values(CATEGORY_FOLDERS), ...allFolders(tree)])).sort((a, b) => a.localeCompare(b)),
    [tree],
  );
  const [newFolderIn, setNewFolderIn] = useState<string | null>(null);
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
  const [moving, setMoving] = useState<string[] | null>(null);
  // Dropping a card on a folder moves it there (with the other ticked items, if it's one of them).
  const dropOnFolder = (path: string) => {
    const from = dragId;
    setDragId(null);
    setDropId(null);
    if (!from) return;
    moveAssets(picked.includes(from) ? picked : [from], path);
    setPicked([]);
  };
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
            <FolderNavItem
              key={n.path}
              node={n}
              depth={0}
              current={folder}
              onPick={setFolder}
              dragging={!!dragId}
              onDropItem={dropOnFolder}
              onAddSub={(path) => setNewFolderIn(path)}
              removable={(path) => !!handMade?.includes(path)}
              onRemove={(path) => {
                removeAssetFolder(bundle.brand.id, path);
                if (folder === path || folder.startsWith(`${path}/`)) setFolder('');
              }}
            />
          ))}
          <button type="button" className="folder-nav__new" onClick={() => setNewFolderIn(folder || '')} data-testid="new-subfolder">
            <Icon name="plus" /> New subfolder
          </button>
          <p className="folder-nav__hint">
            {dragId ? 'Drop on a folder to move it there.' : 'Drag items onto a folder to move them.'}
          </p>
        </nav>

        {visible.length === 0 ? (
          <div className="empty">
            <p>Nothing in this folder yet.</p>
            {folder ? <p className="muted">Drag items onto it in the sidebar, or tick items and choose Move to folder.</p> : null}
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
                <button className="btn btn--sm" type="button" onClick={() => setMoving(picked)} data-testid="bulk-move">
                  <Icon name="folder" /> Move to folder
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
      {newFolderIn !== null ? (
        <NewFolderDialog
          folders={folderChoices}
          start={newFolderIn}
          onClose={() => setNewFolderIn(null)}
          onCreate={(path) => {
            addAssetFolder(bundle.brand.id, path);
            setNewFolderIn(null);
            setFolder(path);
          }}
        />
      ) : null}
      {moving ? (
        <MoveDialog
          count={moving.length}
          folders={folderChoices}
          start={folder || assets.find((a) => a.id === moving[0])?.folder || ''}
          onClose={() => setMoving(null)}
          onMove={(path) => {
            moveAssets(moving, path);
            setPicked([]);
            setMoving(null);
            setFolder(path);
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

function FolderNavItem({
  node,
  depth,
  current,
  onPick,
  dragging,
  onDropItem,
  onAddSub,
  removable,
  onRemove,
}: {
  node: FolderNode;
  depth: number;
  current: string;
  onPick: (p: string) => void;
  dragging: boolean;
  onDropItem: (path: string) => void;
  onAddSub: (path: string) => void;
  removable: (path: string) => boolean;
  onRemove: (path: string) => void;
}) {
  const [over, setOver] = useState(false);
  const count = assetsInTree(node).length;
  const canRemove = count === 0 && removable(node.path);
  return (
    <>
      <div className="folder-nav__row">
        <button
          type="button"
          className={cx('folder-nav__item', over && 'folder-nav__item--drop')}
          style={{ paddingLeft: 10 + depth * 16 }}
          aria-current={current === node.path ? 'true' : undefined}
          onClick={() => onPick(node.path)}
          onDragOver={(e) => {
            if (!dragging) return;
            e.preventDefault();
            if (!over) setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            onDropItem(node.path);
          }}
          data-testid="folder-nav-item"
        >
          <Icon name="folder" />
          <span>{node.name}</span>
          <span className="folder-nav__count">{count}</span>
        </button>
        <span className="folder-nav__actions">
          <button type="button" className="folder-nav__action" onClick={() => onAddSub(node.path)} aria-label={`New subfolder in ${node.name}`} title="New subfolder">
            <Icon name="plus" />
          </button>
          {canRemove ? (
            <button type="button" className="folder-nav__action" onClick={() => onRemove(node.path)} aria-label={`Remove empty folder ${node.name}`} title="Remove this empty folder">
              <Icon name="close" />
            </button>
          ) : null}
        </span>
      </div>
      {node.children.map((c) => (
        <FolderNavItem
          key={c.path}
          node={c}
          depth={depth + 1}
          current={current}
          onPick={onPick}
          dragging={dragging}
          onDropItem={onDropItem}
          onAddSub={onAddSub}
          removable={removable}
          onRemove={onRemove}
        />
      ))}
    </>
  );
}

/** Name a new subfolder and choose what it sits inside. */
function NewFolderDialog({
  folders,
  start,
  onClose,
  onCreate,
}: {
  folders: string[];
  start: string;
  onClose: () => void;
  onCreate: (path: string) => void;
}) {
  const [parent, setParent] = useState(folders.includes(start) ? start : folders[0] ?? '');
  const [name, setName] = useState('');
  const clean = cleanFolder(name.replace(/\//g, ' '));
  const path = clean ? `${parent}/${clean}` : '';
  const exists = !!path && folders.includes(path);
  return (
    <Modal title="New subfolder" description="Name it whatever you like. It shows in the library now, and in the client’s guide and Download all ZIP once something visible is in it." onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" type="button" disabled={!path || exists} onClick={() => onCreate(path)} data-testid="new-subfolder-create">
            Create
          </button>
        </>
      }
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <Field label="Inside">
          {(id) => (
            <select id={id} className="select" value={parent} onChange={(e) => setParent(e.target.value)} data-testid="new-subfolder-parent">
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f.split('/').join(' › ')}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Name" error={exists ? 'That folder already exists.' : null}>
          {(id) => (
            <input
              id={id}
              className="input"
              value={name}
              autoFocus
              placeholder="e.g. Tagline Marks"
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && path && !exists && onCreate(path)}
              data-testid="new-subfolder-name"
            />
          )}
        </Field>
        {path ? (
          <p className="muted">
            Creates <strong>{path.split('/').join(' › ')}</strong>. Items you move here take on that category.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/** Pick a folder, optionally with a new subfolder inside it. */
function MoveDialog({
  count,
  folders,
  start,
  onClose,
  onMove,
}: {
  count: number;
  folders: string[];
  start: string;
  onClose: () => void;
  onMove: (path: string) => void;
}) {
  const [parent, setParent] = useState(folders.includes(start) ? start : folders[0] ?? '');
  const [sub, setSub] = useState('');
  const clean = sub.replace(/[\\/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const path = clean ? `${parent}/${clean}` : parent;
  return (
    <Modal
      title={`Move ${count} ${count === 1 ? 'item' : 'items'}`}
      description="Folders show in the library, in the client guide’s asset library, and in the Download all ZIP."
      onClose={onClose}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" type="button" disabled={!path} onClick={() => onMove(path)} data-testid="move-confirm">
            Move
          </button>
        </>
      }
    >
      <div className="stack" style={{ display: 'grid', gap: 16 }}>
        <Field label="Folder">
          {(id) => (
            <select id={id} className="select" value={parent} onChange={(e) => setParent(e.target.value)} data-testid="move-folder">
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f.split('/').join(' › ')}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="New subfolder inside it" hint="Optional. Leave blank to move straight into the folder above.">
          {(id) => (
            <input
              id={id}
              className="input"
              value={sub}
              placeholder="e.g. Tagline Marks"
              onChange={(e) => setSub(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && path && onMove(path)}
              data-testid="move-subfolder"
            />
          )}
        </Field>
        <p className="muted">
          Goes to <strong>{path.split('/').join(' › ')}</strong>. Moving into another category’s folder changes the item’s category to match.
        </p>
      </div>
    </Modal>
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
        <div className="grid-2" style={{ marginTop: 12, marginBottom: 12 }}>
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
          <SubcategoryField asset={asset} folders={folders} />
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

/**
 * The item's subfolder inside its category, e.g. "Tagline Marks" under Brand Marks.
 * Pick one already made or type a new one; it's saved when you leave the box or press Enter.
 */
function SubcategoryField({ asset, folders }: { asset: BrandAsset; folders: string[] }) {
  const base = CATEGORY_FOLDERS[asset.category];
  const inside = asset.folder === base || asset.folder.startsWith(`${base}/`);
  const current = inside ? asset.folder.slice(base.length + 1) : '';
  const [text, setText] = useState(current);
  const [editing, setEditing] = useState(false);
  const shown = editing ? text : current;
  const options = folders.filter((f) => f.startsWith(`${base}/`)).map((f) => f.slice(base.length + 1));
  const save = () => {
    setEditing(false);
    const sub = cleanFolder(text);
    const next = sub ? `${base}/${sub}` : base;
    if (next !== asset.folder) moveAssets([asset.id], next);
  };
  return (
    <Field label="Subcategory" hint={!inside && !editing ? `Now in ${asset.folder.split('/').join(' › ')}` : undefined}>
      {(id) => (
        <>
          <input
            id={id}
            className="input"
            list={`subfolders-${asset.id}`}
            value={shown}
            placeholder="None"
            maxLength={60}
            onFocus={() => {
              setText(current);
              setEditing(true);
            }}
            onChange={(e) => setText(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') {
                setText(current);
                setEditing(false);
              }
            }}
            data-testid="asset-subcategory"
          />
          <datalist id={`subfolders-${asset.id}`}>
            {options.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </>
      )}
    </Field>
  );
}
