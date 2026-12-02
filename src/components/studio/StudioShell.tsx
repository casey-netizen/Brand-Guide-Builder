'use client';
import { useStudioName } from '@/lib/store/useStudioName';
import { studioLogo } from '@/lib/site';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import { signOut, useAuth } from '@/lib/cloud/auth';
import { IS_CLOUD } from '@/lib/store/store';

const NAV: Array<{ href: string; label: string; icon: IconName; match: (p: string) => boolean }> = [
  { href: '/studio', label: 'Brands', icon: 'layers', match: (p) => p === '/studio' || p.startsWith('/studio/brands') },
  { href: '/studio/settings', label: 'Settings', icon: 'settings', match: (p) => p.startsWith('/studio/settings') },
];

export function StudioShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '';
  const studioName = useStudioName();
  // Your logo while the studio name in Settings matches it; the name in type after a rename.
  const logo = studioLogo(studioName, 'onLight', 'horizontal');
  return (
    <div className="shell">
      <aside className="rail">
        {logo ? (
          <Link href="/studio" className="wordmark wordmark--logo" aria-label={`${studioName} — home`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt={studioName} />
            <small>Guide Builder</small>
          </Link>
        ) : (
          <Link href="/studio" className="wordmark" aria-label={`${studioName} — home`}>
            <span className="wordmark__glyph">{studioName.charAt(0).toUpperCase()}</span>
            <span className="wordmark__text">
              {studioName.replace(/\s+studio$/i, '')}
              <small>Guide Builder</small>
            </span>
          </Link>
        )}
        <nav aria-label="Studio">
          <p className="eyebrow rail__group-label">Studio</p>
          <div className="rail__nav">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rail__link"
                aria-current={item.match(pathname) ? 'page' : undefined}
              >
                <Icon name={item.icon} />
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
        {IS_CLOUD ? (
          <Account />
        ) : (
          <div className="rail__foot">
            <strong>Prototype</strong>
            Your work is saved in this browser only. Download a backup from Settings before clearing browser data.
          </div>
        )}
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

function Account() {
  const auth = useAuth();
  if (auth?.status !== 'signedIn') return null;
  return (
    <div className="rail__foot rail__account">
      <strong>Signed in</strong>
      <span title={auth.session.email}>{auth.session.email}</span>
      <button className="btn btn--sm" type="button" onClick={() => void signOut()} data-testid="sign-out">
        Sign out
      </button>
    </div>
  );
}
