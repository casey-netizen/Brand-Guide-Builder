/**
 * Where the online database lives. Both values are public by design (the
 * database rules protect the data), but they come from the hosting settings
 * rather than the code so a test copy can point somewhere else.
 *
 * When they're missing, the app runs in Phase 1 mode: everything is kept in
 * this browser. The tests and the hosted demo use that mode.
 */
const URL_ = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const cloud = { url: URL_, key: KEY };

export function cloudEnabled(): boolean {
  return Boolean(URL_ && KEY);
}
