/**
 * Router for the hosted click-through demo. The demo runs as one page in a
 * sandboxed frame, so routes live in memory; only #section anchors touch the URL.
 */
import { createContext, useContext, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

function initialRoute(): string {
  const h = window.location.hash;
  return h.startsWith('#/') ? h.slice(1) : '/studio';
}
let current = initialRoute();
const listeners = new Set<() => void>();

export function navigate(href: string, _replace = false) {
  const [route, fragment] = href.split('#');
  if (route) current = route;
  try {
    history.replaceState(null, '', fragment ? `#${fragment}` : window.location.pathname + window.location.search);
  } catch {
    /* sandbox may refuse; routing still works in memory */
  }
  listeners.forEach((l) => l());
  if (!fragment) window.scrollTo(0, 0);
}

/** The in-memory route's query string, e.g. "?print=1". */
export function currentSearch(): string {
  const q = current.split('?')[1];
  return q ? `?${q}` : '';
}

export function useLocationPath() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current.split('?')[0],
  );
}

export const ParamsContext = createContext<Record<string, string>>({});

export default function Link({ href, onClick, target: _target, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      href={href.startsWith('/') ? `#${href.split('#')[1] ?? ''}` : href}
      {...rest}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        navigate(href);
      }}
    />
  );
}

export const usePathname = useLocationPath;
export function useParams<T extends Record<string, string>>(): T {
  return useContext(ParamsContext) as T;
}
export function useRouter() {
  return { push: (h: string) => navigate(h), replace: (h: string) => navigate(h, true), back: () => {} };
}
export function redirect(h: string): never {
  navigate(h, true);
  throw new Error('redirect');
}
