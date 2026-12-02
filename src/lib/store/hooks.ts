'use client';
import { useMemo } from 'react';
import { getBrandBundle, type BrandBundle } from './selectors';
import { useDatabase } from './store';
import type { Database } from '../model/types';

export type BundleState =
  | { status: 'loading' }
  | { status: 'missing'; db: Database }
  | { status: 'ready'; db: Database; bundle: BrandBundle };

/** Load one brand with everything its guide references. */
export function useBrandBundle(brandId: string | undefined): BundleState {
  const db = useDatabase();
  return useMemo<BundleState>(() => {
    if (!db) return { status: 'loading' };
    const bundle = brandId ? getBrandBundle(db, brandId) : null;
    return bundle ? { status: 'ready', db, bundle } : { status: 'missing', db };
  }, [db, brandId]);
}
