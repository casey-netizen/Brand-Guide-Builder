/**
 * Test-only stand-ins for next/link and next/navigation.
 * Lets the real page components run in a plain browser bundle so workflows can
 * be tested without a Next.js install. Not shipped with the app.
 */
import { createContext, useContext, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

const listeners = new Set<() => void>();
export function navigate(href: string, replace = false) {
  if (replace) history.replaceState(null, '', href);
  else history.pushState(null, '', href);
  listeners.forEach((l) => l());
  if (!href.includes('#')) window.scrollTo(0, 0);
}
window.addEventListener('popstate', () => listeners.forEach((l) => l()));

export function useLocationPath() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => window.location.pathname,
  );
}

export const ParamsContext = createContext<Record<string, string>>({});

export default function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      href={href}
      {...rest}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || rest.target === '_blank') return;
        e.preventDefault();
        navigate(href);
      }}
    />
  );
}

export function usePathname() {
  return useLocationPath();
}
export function useParams<T extends Record<string, string>>(): T {
  return useContext(ParamsContext) as T;
}
export function useRouter() {
  return { push: (h: string) => navigate(h), replace: (h: string) => navigate(h, true), back: () => history.back() };
}
export function redirect(h: string): never {
  navigate(h, true);
  throw new Error('redirect');
}
