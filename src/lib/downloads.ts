'use client';
import { useState } from 'react';
import { useToast } from '@/components/ui/primitives';
import { fileUrl } from './assets';
import type { BrandAsset } from './model/types';
import { buildZip, saveBlob } from './zip';

/**
 * Builds a ZIP of assets in the browser, keeping the delivery folder structure:
 *   "<Brand> Brand Assets/Logos/Primary Logos/Vector Files/….svg"
 * Phase 2+ will build archives on the server from private storage instead.
 */
export function useZipDownload() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, assets: BrandAsset[], zipName: string, rootFolder: string) => {
    const files = assets.flatMap((a) => a.files);
    if (!files.length || busy) return;
    setBusy(key);
    try {
      const entries = [];
      // A few at a time keeps memory and connections sensible for large libraries.
      for (let i = 0; i < files.length; i += 6) {
        const batch = files.slice(i, i + 6);
        const loaded = await Promise.all(
          batch.map(async (f) => {
            const res = await fetch(fileUrl(f));
            if (!res.ok) throw new Error(`Missing ${f.fileName}`);
            return { path: `${rootFolder}/${f.path}`, data: new Uint8Array(await res.arrayBuffer()) };
          }),
        );
        entries.push(...loaded);
      }
      saveBlob(buildZip(entries), zipName);
    } catch {
      toast('Couldn’t prepare that download. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return { busy, run };
}

export function safeFileName(s: string): string {
  return s.replace(/[\\/:*?"<>|]+/g, '-').trim();
}
