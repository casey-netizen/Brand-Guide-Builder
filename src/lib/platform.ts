/**
 * The few places where the app touches the browser address bar or the public
 * folder. Next.js uses these defaults; the hosted click-through demo swaps this
 * file for one that works inside a single page.
 */

/** URL for a file in /public. */
export function publicUrl(path: string): string {
  return path;
}

/** Address of the client guide when shown inside the Preview frame. */
export function framedGuideSrc(path: string): string {
  return `${path}?frame=1`;
}

/** True when the client guide is running inside the studio's Preview frame. */
export function isFramed(): boolean {
  return new URLSearchParams(window.location.search).has('frame');
}

/** True when the guide was opened for PDF export (?print=1). */
export function wantsPrint(): boolean {
  return /[?&]print=1\b/.test(window.location.search);
}
