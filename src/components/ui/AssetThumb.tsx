import type { BrandAsset } from '@/lib/model/types';
import { cx } from '@/lib/utils';
import { fileUrl, formatsOf, previewFile } from '@/lib/assets';

// Photos fill their card (cropped to fit). Artwork such as illustrations is always shown whole.
const PHOTO_CATEGORIES = new Set(['photography', 'social-media', 'print', 'packaging', 'patterns-textures']);

/** Preview tile for an asset (optionally a specific color version). */
export function AssetThumb({ asset, variant, className }: { asset: BrandAsset; variant?: string; className?: string }) {
  const file = previewFile(asset, variant);
  const photo = !!file && PHOTO_CATEGORIES.has(asset.category);
  const bg = file?.background ?? 'light';
  return (
    <div
      className={cx(
        'asset-thumb',
        photo && 'asset-thumb--photo',
        bg === 'dark' && 'asset-thumb--dark',
        bg === 'checker' && 'asset-thumb--checker',
        className,
      )}
    >
      {file ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fileUrl(file)} alt="" loading="lazy" draggable={false} />
      ) : (
        <div className="asset-thumb__file">
          <span className="asset-thumb__ext">{formatsOf(asset)[0] ?? 'FILE'}</span>
          <span>No preview</span>
        </div>
      )}
    </div>
  );
}
