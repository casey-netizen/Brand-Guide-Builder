'use client';
import { useState } from 'react';
import { useToast } from '@/components/ui/primitives';
import { fileUrl } from './assets';
import type { BrandAsset } from './model/types';
import { buildZip, saveBlob } from './zip';
import { call } from './cloud/files';

/** Studio-only files (e.g. font licences) need your sign-in; published guides carry their own ?g= pass. */
function fetchFile(url: string) {
  const studioOnly = url.startsWith('/f/') && url.includes('/private/');
  return studioOnly && !url.includes('?g=') ? call(url, {}) : fetch(url);
}

/**
 * Builds a ZIP of assets in the browser, keeping the delivery folder structure:
 *   "<Brand> Brand Assets/Logos/Primary Logos/Vector Files/….svg"
 * Phase 2+ will build archives on the server from private storage instead.
 */
export function useZipDownload() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const run = (key: string, assets: BrandAsset[], zipName: string, rootFolder: string) =>
    runFiles(
      key,
      assets.flatMap((a) => a.files).map((f) => ({ url: fileUrl(f), path: f.path, fileName: f.fileName })),
      zipName,
      rootFolder,
    );

  /** Any list of files (url + path inside the ZIP). */
  const runFiles = async (key: string, files: { url: string; path: string; fileName: string }[], zipName: string, rootFolder: string) => {
    if (!files.length || busy) return;
    setBusy(key);
    try {
      const entries = [];
      // A few at a time keeps memory and connections sensible for large libraries.
      for (let i = 0; i < files.length; i += 6) {
        const batch = files.slice(i, i + 6);
        const loaded = await Promise.all(
          batch.map(async (f) => {
            const res = await fetchFile(f.url);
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

  return { busy, run, runFiles };
}

export function safeFileName(s: string): string {
  return s.replace(/[\\/:*?"<>|]+/g, '-').trim();
}
