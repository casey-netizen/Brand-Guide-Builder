/**
 * The demo's sandboxed frame can't start downloads itself. Route every
 * <a download> click through the platform's downloads capability instead.
 */
type Save = (r: { filename: string; data: Blob }) => Promise<unknown>;
let saver: Save | null = null;
const w = window as unknown as { claude?: { use(n: string): Promise<{ save: Save } | null> } };
w.claude
  ?.use('downloads')
  .then((d) => {
    if (d) saver = (r) => d.save(r);
  })
  .catch(() => {});

document.addEventListener(
  'click',
  async (e) => {
    const a = (e.target as Element | null)?.closest?.('a[download]') as HTMLAnchorElement | null;
    if (!a) return;
    e.preventDefault();
    const filename = a.getAttribute('download') || a.href.split('/').pop() || 'file';
    if (!saver) {
      window.dispatchEvent(new CustomEvent('demo-toast', { detail: 'Downloads aren’t available in this view' }));
      return;
    }
    try {
      const blob = await (await fetch(a.href)).blob();
      await saver({ filename, data: blob });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'declined') {
        window.dispatchEvent(new CustomEvent('demo-toast', { detail: 'That file couldn’t be saved here' }));
      }
    }
  },
  true,
);
