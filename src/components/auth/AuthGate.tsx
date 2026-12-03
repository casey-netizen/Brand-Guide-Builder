'use client';
/**
 * Online mode: shows the sign-in screen until you're signed in, then a short
 * "opening your studio" state while your data loads. In browser-only mode it
 * simply shows the app.
 */
import { useState, type ReactNode } from 'react';
import { sendSignInLink, useAuth } from '@/lib/cloud/auth';
import { STUDIO_LOGO } from '@/lib/site';
import { publicUrl } from '@/lib/platform';
import { IS_CLOUD, retryCloudLoad, useCloudLoad } from '@/lib/store/store';

export function AuthGate({ children }: { children: ReactNode }) {
  if (!IS_CLOUD) return <>{children}</>;
  return <CloudGate>{children}</CloudGate>;
}

function CloudGate({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const load = useCloudLoad();
  if (!auth) return null;
  if (auth.status === 'signedOut') return <SignIn message={auth.message} />;
  if (load.status === 'ready') return <>{children}</>;
  if (load.status === 'error') {
    return (
      <AuthFrame title="Your studio didn’t open">
        <p className="auth__text" role="alert">{load.message}</p>
        <button className="btn btn--primary auth__submit" type="button" onClick={retryCloudLoad}>
          Try again
        </button>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Opening your studio">
      <p className="auth__text" role="status">
        Loading your brands<span className="loading__dots" />
      </p>
    </AuthFrame>
  );
}

/** A published guide's own screens (password, unavailable): "Brand Guide By" above the studio's logo. */
export function GuideFrame({ byline, title, children }: { byline: string; title: string; children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth__card auth__card--guide">
        <p className="auth__eyebrow">{byline}</p>
        <a className="auth__studio" href={STUDIO_LOGO.website} target="_blank" rel="noopener">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="auth__logo auth__logo--horizontal" src={publicUrl(STUDIO_LOGO.onLight.horizontal)} alt={STUDIO_LOGO.name} />
        </a>
        <h1 className="auth__title">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function AuthFrame({ title, eyebrow = 'Guide Builder', children }: { title: string; eyebrow?: string; children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth__card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="auth__logo" src={publicUrl(STUDIO_LOGO.onLight.vertical)} alt={STUDIO_LOGO.name} />
        <p className="auth__eyebrow">{eyebrow}</p>
        <h1 className="auth__title">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function SignIn({ message }: { message?: string }) {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(message ?? null);

  if (sentTo) {
    return (
      <AuthFrame title="Check your email">
        <p className="auth__text" role="status" data-testid="link-sent">
          A sign-in link is on its way to <strong>{sentTo}</strong> Open it on this device and you’ll land back here, signed in.
        </p>
        <p className="auth__small">It can take a minute to arrive. Check spam if it doesn’t.</p>
        <button
          className="btn auth__submit"
          type="button"
          onClick={() => {
            setSentTo(null);
            setError(null);
          }}
        >
          Use a different email
        </button>
      </AuthFrame>
    );
  }

  const valid = /^\S+@\S+\.\S+$/.test(email.trim());
  return (
    <AuthFrame title="Sign in">
      <p className="auth__text">We’ll email you a link. No password to remember.</p>
      <form
        className="auth__form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || sending) return;
          setSending(true);
          setError(null);
          const res = await sendSignInLink(email);
          setSending(false);
          if (res.ok) setSentTo(email.trim());
          else setError(res.message);
        }}
      >
        <label className="field">
          <span className="field__label">Email</span>
          <input
            className="input"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error ? true : undefined}
            data-testid="signin-email"
            autoFocus
          />
        </label>
        {error ? (
          <p className="field__error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn--primary auth__submit" type="submit" disabled={!valid || sending} data-testid="signin-send">
          {sending ? 'Sending…' : 'Email me a sign-in link'}
        </button>
      </form>
    </AuthFrame>
  );
}
