'use client';
import { DEFAULT_STUDIO_NAME } from '../site';
import { useDatabase } from './store';

/** The studio's name from Settings (one place to change it if the business is renamed). */
export function useStudioName(): string {
  const db = useDatabase();
  return db?.studios[0]?.name?.trim() || DEFAULT_STUDIO_NAME;
}
