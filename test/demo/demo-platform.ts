/** Hosted-demo version of src/lib/platform.ts. */
export function publicUrl(path: string): string {
  return path.replace(/^\//, ''); // the demo's files are served beside its page
}
export function framedGuideSrc(path: string): string {
  return `${window.location.href.split('#')[0]}#${path}?frame=1`;
}
export function isFramed(): boolean {
  return window.location.hash.includes('frame=1');
}
import { currentSearch } from 'next/navigation';
export function wantsPrint(): boolean {
  return /[?&]print=1\b/.test(currentSearch());
}
