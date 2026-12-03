'use client';
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import {
  assetsInTree,
  buildFolderTree,
  fileCount,
  fileUrl,
  filesForVariant,
  formatOf,
  formatsOf,
  isPreviewable,
  previewFile,
  totalBytes,
  variantsOf,
  type FolderNode,
} from '@/lib/assets';
import { safeFileName, useZipDownload } from '@/lib/downloads';
import { ASSET_CATEGORIES, type AssetFile, type BlockOf, type BrandAsset, type ContentBlock } from '@/lib/model/types';
import type { BrandBundle } from '@/lib/store/selectors';
import { cx, formatBytes } from '@/lib/utils';

type RenderMode = 'client' | 'canvas';
interface BlockProps<K extends ContentBlock['kind']> {
  block: BlockOf<K>;
  bundle: BrandBundle;
  mode: RenderMode;
}

// Photos fill their thumbnail; artwork (logos, icons, illustrations) is always shown whole.
const PHOTO = new Set(['photography', 'social-media', 'print', 'packaging', 'patterns-textures']);

function Placeholder({ mode, children }: { mode: RenderMode; children: ReactNode }) {
  return mode === 'canvas' ? <div className="g-placeholder">{children}</div> : null;
}
function HiddenTag({ asset, mode }: { asset: BrandAsset; mode: RenderMode }) {
  return mode === 'canvas' && !asset.published ? <span className="g-hidden-tag">Hidden from client</span> : null;
}

/** Direct download of one file. */
export function FileLink({ file, label, solid }: { file: AssetFile; label?: string; solid?: boolean }) {
  return (
    <a
      className={solid ? 'g-btn g-btn--solid' : 'g-btn'}
      href={fileUrl(file)}
      download={file.fileName}
      aria-label={`Download ${file.fileName}`}
    >
      <Icon name="download" />
      {label ?? formatOf(file)}
    </a>
  );
}

function zipRoot(bundle: BrandBundle) {
  return safeFileName(`${bundle.brand.name} Brand Assets`);
}

/** Color-version dropdown shared by logos and icons. */
function VariantPicker({
  variants,
  value,
  onChange,
  label,
  extra,
}: {
  variants: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
  /** An option before the versions (e.g. "Main colors" for icons). */
  extra?: { value: string; label: string };
}) {
  if (variants.length + (extra ? 1 : 0) < 2) return null;
  return (
    <label className="g-variant-select">
      <span className="g-variant-select__label">Color</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} data-testid="variant-select">
        {extra ? <option value={extra.value}>{extra.label}</option> : null}
        {variants.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The version an item shows first: the one chosen as its main preview in Assets. */
function mainVariant(asset: BrandAsset, variants = variantsOf(asset)): string {
  return asset.coverVariant && variants.includes(asset.coverVariant) ? asset.coverVariant : (variants[0] ?? '');
}

/** "Uptempo Entertainment Dude Asset" → "Dude" on icon tiles (full name stays in the tooltip). */
function shortIconName(name: string, brand: string): string {
  const short = name
    .replace(new RegExp(`^${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+`, 'i'), '')
    .replace(/\s*\b(icon|asset)s?$/i, '')
    .trim();
  return short || name;
}

/* --------------------------------- Image --------------------------------- */

export function ImageBlock({ block, bundle, mode }: BlockProps<'image'>) {
  const asset = bundle.assets.find((a) => a.id === block.data.assetId && isPreviewable(a));
  if (!asset) return <Placeholder mode={mode}>Choose an image in the inspector</Placeholder>;
  const file = previewFile(asset, block.data.variant)!;
  return (
    <figure className="g-figure g-relative" data-fit={block.data.fit}>
      <HiddenTag asset={asset} mode={mode} />
      <div className="g-figure__frame">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fileUrl(file)} alt={block.data.caption || asset.description || asset.name} loading="lazy" />
      </div>
      {block.data.caption ? <figcaption>{block.data.caption}</figcaption> : null}
    </figure>
  );
}

/* --------------------------------- Logos --------------------------------- */

function LogoCard({ asset, bundle, mode, showDownloads }: { asset: BrandAsset; bundle: BrandBundle; mode: RenderMode; showDownloads: boolean }) {
  const variants = variantsOf(asset);
  const [variant, setVariant] = useState(() => mainVariant(asset, variants));
  const current = variants.includes(variant) ? variant : mainVariant(asset, variants);
  const file = previewFile(asset, current);
  const files = filesForVariant(asset, current);
  const zip = useZipDownload();
  if (!file) return null;
  return (
    <article className="g-logo g-relative" data-testid="logo-card">
      <HiddenTag asset={asset} mode={mode} />
      <div className="g-logo__stage" data-bg={file.background}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fileUrl(file)} alt={`${asset.name}, ${current}`} loading="lazy" />
      </div>
      <div className="g-logo__body">
        <div>
          <h3 className="g-logo__name">{asset.name}</h3>
          {asset.description ? <p className="g-logo__desc">{asset.description}</p> : null}
        </div>
        <VariantPicker variants={variants} value={current} onChange={setVariant} label={`${asset.name} color versions`} />
        {showDownloads ? (
          <div className="g-logo__downloads">
            {files.map((f) => (
              <FileLink key={f.id} file={f} />
            ))}
            {asset.files.length > files.length ? (
              <button
                type="button"
                className="g-btn g-btn--quiet"
                disabled={!!zip.busy}
                onClick={() =>
                  zip.run(asset.id, [asset], safeFileName(`${bundle.brand.name} ${asset.name}.zip`), zipRoot(bundle))
                }
              >
                <Icon name="download" />
                {zip.busy ? 'Preparing…' : `All ${variants.length} versions`}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function LogosBlock({ block, bundle, mode }: BlockProps<'logos'>) {
  const logos = block.data.assetIds
    .map((id) => bundle.assets.find((a) => a.id === id))
    .filter((a): a is BrandAsset => !!a && isPreviewable(a));
  if (!logos.length) return <Placeholder mode={mode}>Pick logos in the inspector</Placeholder>;
  return (
    <div className="g-logos">
      {logos.map((a) => (
        <LogoCard key={a.id} asset={a} bundle={bundle} mode={mode} showDownloads={block.data.showDownloads} />
      ))}
    </div>
  );
}

/* --------------------------------- Icons --------------------------------- */

export function IconsBlock({ block, bundle, mode }: BlockProps<'icons'>) {
  const icons =
    block.data.assetIds === null
      ? bundle.assets.filter((a) => a.category === 'icons' && isPreviewable(a))
      : block.data.assetIds.map((id) => bundle.assets.find((a) => a.id === id)).filter((a): a is BrandAsset => !!a && isPreviewable(a));
  const variants = useMemo(() => Array.from(new Set(icons.flatMap(variantsOf))), [icons]);
  // "Main colors": each icon shows the version chosen as its main preview.
  const MAIN = '\u0000main';
  const [variant, setVariant] = useState(MAIN);
  const current = variants.includes(variant) ? variant : MAIN;
  const zip = useZipDownload();
  if (!icons.length) return <Placeholder mode={mode}>Add assets to the Icons category to show them here</Placeholder>;
  return (
    <div className="g-icons">
      <div className="g-icons__bar">
        <VariantPicker variants={variants} value={current} onChange={setVariant} label="Icon color" extra={{ value: MAIN, label: 'Main colors' }} />
        {block.data.showDownloads ? (
          <button
            type="button"
            className="g-btn"
            disabled={!!zip.busy}
            onClick={() => zip.run('icons', icons, safeFileName(`${bundle.brand.name} Icons.zip`), zipRoot(bundle))}
          >
            <Icon name="download" />
            {zip.busy ? 'Preparing…' : `All icons · ${fileCount(icons)} files`}
          </button>
        ) : null}
      </div>
      <div className="g-icons__grid">
        {icons.map((a) => {
          const own = variantsOf(a);
          const file = previewFile(a, current !== MAIN && own.includes(current) ? current : mainVariant(a, own))!;
          const files = filesForVariant(a, file.variant);
          return (
            <figure key={a.id} className="g-icon g-relative" data-testid="icon-tile">
              <HiddenTag asset={a} mode={mode} />
              <div className="g-icon__stage" data-bg={file.background}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fileUrl(file)} alt={a.name} loading="lazy" />
              </div>
              <figcaption>
                <span className="g-icon__name" title={a.name}>
                  {shortIconName(a.name, bundle.brand.name)}
                </span>
                {block.data.showDownloads ? (
                  <span className="g-icon__links">
                    {files.map((f) => (
                      <a key={f.id} href={fileUrl(f)} download={f.fileName} aria-label={`Download ${f.fileName}`}>
                        {formatOf(f)}
                      </a>
                    ))}
                  </span>
                ) : null}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------- Gallery -------------------------------- */

export function GalleryBlock({ block, bundle, mode }: BlockProps<'gallery'>) {
  const items = block.data.assetIds
    .map((id) => bundle.assets.find((a) => a.id === id))
    .filter((a): a is BrandAsset => !!a && isPreviewable(a));
  if (!items.length) return <Placeholder mode={mode}>Pick images in the inspector</Placeholder>;
  return (
    <div className="g-gallery" style={{ '--cols': Math.min(block.data.columns, items.length) } as CSSProperties}>
      {items.map((a) => {
        const file = previewFile(a)!;
        return (
          <figure key={a.id} className="g-figure g-relative">
            <HiddenTag asset={a} mode={mode} />
            <div className="g-figure__frame">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fileUrl(file)} alt={a.description || a.name} loading="lazy" />
            </div>
            <figcaption>
              <span>{a.name}</span>
              <a href={fileUrl(file)} download={file.fileName} aria-label={`Download ${a.name}`}>
                <Icon name="download" /> {formatOf(file)}
              </a>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

/* ----------------------------- Asset library ----------------------------- */

function AssetRow({ asset, bundle, mode }: { asset: BrandAsset; bundle: BrandBundle; mode: RenderMode }) {
  const [open, setOpen] = useState(false);
  const zip = useZipDownload();
  const variants = variantsOf(asset);
  const preview = previewFile(asset);
  const single = asset.files.length === 1 ? asset.files[0] : null;
  return (
    <div className="g-file-wrap" data-testid="library-file">
      <div className="g-file g-relative">
        <HiddenTag asset={asset} mode={mode} />
        <div className="g-file__thumb" data-bg={preview?.background ?? 'light'} data-photo={PHOTO.has(asset.category)}>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fileUrl(preview)} alt="" loading="lazy" />
          ) : (
            <span className="g-file__ext">{formatsOf(asset)[0]}</span>
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="g-file__name">{asset.name}</div>
          <div className="g-file__meta">
            {variants.length > 1 ? `${variants.length} color versions · ` : ''}
            {formatsOf(asset).join(', ')} · {formatBytes(totalBytes([asset]))}
          </div>
        </div>
        <div className="g-file__actions">
          {single ? (
            <FileLink file={single} label="Download" />
          ) : (
            <>
              <button
                type="button"
                className="g-btn"
                disabled={!!zip.busy}
                onClick={() => zip.run(asset.id, [asset], safeFileName(`${bundle.brand.name} ${asset.name}.zip`), zipRoot(bundle))}
              >
                <Icon name="download" />
                {zip.busy ? 'Preparing…' : 'ZIP'}
              </button>
              <button
                type="button"
                className="g-icon-btn"
                aria-expanded={open}
                aria-label={open ? `Hide ${asset.name} files` : `Show ${asset.name} files`}
                onClick={() => setOpen((o) => !o)}
              >
                <Icon name={open ? 'up' : 'down'} />
              </button>
            </>
          )}
        </div>
      </div>
      {open ? (
        <ul className="g-file__variants">
          {variants.map((v) => (
            <li key={v}>
              <span>{v}</span>
              <span className="g-file__variant-links">
                {filesForVariant(asset, v).map((f) => (
                  <a key={f.id} href={fileUrl(f)} download={f.fileName} aria-label={`Download ${f.fileName}`}>
                    <Icon name="download" /> {formatOf(f)}
                  </a>
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function FolderView({ node, bundle, mode, depth }: { node: FolderNode; bundle: BrandBundle; mode: RenderMode; depth: number }) {
  const [open, setOpen] = useState(true);
  const zip = useZipDownload();
  const all = assetsInTree(node);
  const id = `folder-${node.path.replace(/[^a-z0-9]+/gi, '-')}`;
  return (
    <section className="g-folder" data-depth={depth} data-testid="library-folder">
      <div className="g-folder__head">
        <button type="button" className="g-folder__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          <Icon name={open ? 'down' : 'right'} />
          <Icon name="folder" />
          <span className="g-folder__name">{node.name}</span>
          <span className="g-folder__count">
            {fileCount(all)} file{fileCount(all) === 1 ? '' : 's'}
          </span>
        </button>
        <button
          type="button"
          className="g-btn g-btn--quiet"
          disabled={!!zip.busy}
          onClick={() => zip.run(node.path, all, safeFileName(`${bundle.brand.name} ${node.name}.zip`), zipRoot(bundle))}
        >
          <Icon name="download" />
          {zip.busy ? 'Preparing…' : <>ZIP<span className="g-btn__long">&nbsp;folder</span></>}
        </button>
      </div>
      {open ? (
        <div className="g-folder__body" id={id}>
          {node.assets.length ? (
            <div className="g-library__list">
              {node.assets.map((a) => (
                <AssetRow key={a.id} asset={a} bundle={bundle} mode={mode} />
              ))}
            </div>
          ) : null}
          {node.children.map((c) => (
            <FolderView key={c.path} node={c} bundle={bundle} mode={mode} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function AssetLibraryBlock({ block, bundle, mode, eyebrow }: BlockProps<'assetLibrary'> & { eyebrow?: string }) {
  const cats = block.data.categories ?? ASSET_CATEGORIES;
  const assets = bundle.assets.filter((a) => cats.includes(a.category));
  const tree = useMemo(() => buildFolderTree(assets), [assets]);
  const zip = useZipDownload();
  const count = fileCount(assets);
  return (
    <div className="g-library">
      <header className="g-library__head">
        <div>
          {eyebrow?.trim() ? <p className="g-eyebrow">{eyebrow}</p> : null}
          <h2 className="g-heading" data-size="large">
            {block.data.title || 'Asset Library'}
          </h2>
          <p className="g-library__meta">
            {count} file{count === 1 ? '' : 's'} · {formatBytes(totalBytes(assets))}
          </p>
        </div>
        {assets.length ? (
          <button
            type="button"
            className="g-btn g-btn--solid g-btn--lg"
            disabled={!!zip.busy}
            data-testid="download-all"
            onClick={() => zip.run('all', assets, `${zipRoot(bundle)}.zip`, zipRoot(bundle))}
          >
            <Icon name="download" />
            {zip.busy ? 'Preparing ZIP…' : 'Download all'}
          </button>
        ) : null}
      </header>
      {block.data.intro ? <p className="g-text g-library__intro">{block.data.intro}</p> : null}
      {assets.length ? (
        <div className={cx('g-folders')}>
          {tree.assets.length ? (
            <div className="g-library__list">
              {tree.assets.map((a) => (
                <AssetRow key={a.id} asset={a} bundle={bundle} mode={mode} />
              ))}
            </div>
          ) : null}
          {tree.children.map((c) => (
            <FolderView key={c.path} node={c} bundle={bundle} mode={mode} depth={0} />
          ))}
        </div>
      ) : (
        <Placeholder mode={mode}>No assets in the chosen categories</Placeholder>
      )}
    </div>
  );
}
