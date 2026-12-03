'use client';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog, Loading, Switch, useCopy, useToast } from '@/components/ui/primitives';
import { GuideDocument } from '@/components/guide/GuideView';
import {
  PUBLISHING_AVAILABLE,
  PUBLISHING_OFF_REASON,
  guidePath,
  guideUrl,
  loadVersion,
  makeLive,
  publishGuide,
  publishStatus,
  setGuidePassword,
  setLinkActive,
  type PublishStatus,
} from '@/lib/cloud/publish';
import type { GuideKind } from '@/lib/model/types';
import { findGuide, getBrandBundle, type BrandBundle } from '@/lib/store/selectors';
import { getDatabase, useDatabase } from '@/lib/store/store';
import { useWorkspaceBundle } from './BrandWorkspace';

const GUIDE_NAMES: Record<GuideKind, string> = { brand: 'Brand Guide', bite: 'Bite Guide' };

function when(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Publishing & Sharing: put each guide online at the client's own link. */
export function Share() {
  const { brand } = useWorkspaceBundle();
  const db = useDatabase();
  const kinds: GuideKind[] = db && findGuide(db, brand.id, 'bite') ? ['bite', 'brand'] : ['brand'];
  const [viewing, setViewing] = useState<{ kind: GuideKind; n: number; bundle: BrandBundle } | null>(null);

  if (viewing) {
    return (
      <div className="share-view">
        <div className="share-view__bar">
          <button className="btn btn--sm" type="button" onClick={() => setViewing(null)}>
            <Icon name="arrowLeft" /> Back to Publishing
          </button>
          <span className="subtle">
            {GUIDE_NAMES[viewing.kind]} · version {viewing.n} · what clients saw when it was live
          </span>
        </div>
        <GuideDocument bundle={viewing.bundle} />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Publishing &amp; Sharing</p>
          <h1 className="display">Share {brand.name}’s guides</h1>
          <p className="muted" style={{ marginTop: 8, maxWidth: 640 }}>
            Publishing puts a frozen copy of a guide at the client’s own link. Your later edits stay private until you
            publish again. Guides are public at their link unless you add a password.
          </p>
        </div>
      </div>
      {!PUBLISHING_AVAILABLE ? (
        <div className="callout callout--warn" style={{ marginBottom: 24 }}>
          <Icon name="lock" />
          <span>{PUBLISHING_OFF_REASON}</span>
        </div>
      ) : null}
      <div className="share-grid">
        {kinds.map((kind) => (
          <GuideShareCard key={kind} kind={kind} onView={(n, bundle) => setViewing({ kind, n, bundle })} />
        ))}
      </div>
    </div>
  );
}

function GuideShareCard({ kind, onView }: { kind: GuideKind; onView: (n: number, bundle: BrandBundle) => void }) {
  const { brand } = useWorkspaceBundle();
  const toast = useToast();
  const copy = useCopy();
  const [status, setStatus] = useState<PublishStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmOff, setConfirmOff] = useState(false);
  const slug = brand.slug;

  const refresh = useCallback(async () => {
    if (!PUBLISHING_AVAILABLE) return;
    try {
      setStatus(await publishStatus(slug, kind));
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Couldn’t check this guide’s link.');
    }
  }, [slug, kind]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (label: string, job: () => Promise<PublishStatus>, done: string) => {
    setBusy(label);
    try {
      setStatus(await job());
      toast(done);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const publish = () =>
    run(
      'publish',
      async () => {
        const db = getDatabase();
        const full = db ? getBrandBundle(db, brand.id, kind) : null;
        if (!full) throw new Error('This guide hasn’t finished loading. Try again in a moment.');
        return publishGuide(full, kind);
      },
      `${GUIDE_NAMES[kind]} published`,
    );

  const disabled = !PUBLISHING_AVAILABLE || !!busy;
  const published = !!status?.published;
  const live = status?.versions.find((v) => v.n === status.live);
  const url = guideUrl(slug, kind);

  return (
    <section className="panel share-card" data-testid={`share-${kind}`}>
      <div className="panel__head share-card__head">
        <h2 className="share-card__title">{GUIDE_NAMES[kind]}</h2>
        {!status ? null : !published ? (
          <span className="badge badge--draft">Not published</span>
        ) : status.active ? (
          <span className="badge badge--ok badge--dot" data-testid="share-live">
            Live · version {status.live}
          </span>
        ) : (
          <span className="badge badge--draft">Link turned off</span>
        )}
      </div>
      <div className="panel__body share-card__body">
        {PUBLISHING_AVAILABLE && !status && !loadError ? <Loading label="Checking the link" /> : null}
        {loadError ? (
          <p className="field__error" role="alert">
            {loadError}{' '}
            <button className="link-btn" type="button" onClick={() => void refresh()}>
              Try again
            </button>
          </p>
        ) : null}

        <div className="share-link">
          <span className="share-link__label">Client link</span>
          <span className="mono share-link__url" data-testid={`share-url-${kind}`}>
            {url.replace(/^https?:\/\//, '')}
          </span>
          <div className="row">
            <button className="btn btn--sm" type="button" disabled={!published} onClick={() => void copy(url, 'link')}>
              <Icon name="copy" /> Copy
            </button>
            <a
              className="btn btn--sm"
              href={published ? `${guidePath(slug, kind)}?preview=1` : undefined}
              target="_blank"
              rel="noreferrer"
              aria-disabled={!published}
            >
              Open <Icon name="external" />
            </a>
          </div>
        </div>

        <div className="share-publish">
          <button className="btn btn--primary" type="button" disabled={disabled} onClick={() => void publish()} data-testid={`publish-${kind}`}>
            {busy === 'publish' ? 'Publishing…' : published ? 'Publish changes' : 'Publish'}
          </button>
          <span className="subtle">
            {live ? `Live version published ${when(live.publishedAt)}.` : 'Nothing is online yet.'}
            {published ? ` Opened ${status?.views ?? 0} ${status?.views === 1 ? 'time' : 'times'}${status?.lastViewed ? `, last on ${when(status.lastViewed)}` : ''}.` : ''}
          </span>
        </div>

        <div className="share-password">
          <Switch
            checked={!!status?.hasPassword || passwordOpen}
            disabled={disabled || !status}
            label="Password protect"
            onChange={(on) => {
              if (on) setPasswordOpen(true);
              else if (status?.hasPassword) {
                void run('password', () => setGuidePassword(slug, kind, null), 'Password removed. The guide is public at its link.');
                setPasswordOpen(false);
              } else setPasswordOpen(false);
            }}
          />
          {status?.hasPassword && !passwordOpen ? (
            <p className="subtle">
              Clients enter the password once per device (remembered for 30 days).{' '}
              <button className="link-btn" type="button" disabled={disabled} onClick={() => setPasswordOpen(true)}>
                Change password
              </button>
            </p>
          ) : null}
          {passwordOpen ? (
            <form
              className="share-password__form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (password.length < 4) return;
                const ok = await run('password', () => setGuidePassword(slug, kind, password), status?.hasPassword ? 'Password changed' : 'Password set');
                if (ok) {
                  setPassword('');
                  setPasswordOpen(false);
                }
              }}
            >
              <input
                className="input"
                type="text"
                autoComplete="off"
                placeholder="At least 4 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-label={`Password for the ${GUIDE_NAMES[kind]}`}
                data-testid={`password-${kind}`}
                autoFocus
              />
              <button className="btn btn--sm btn--primary" type="submit" disabled={disabled || password.length < 4}>
                Save password
              </button>
              <button
                className="btn btn--sm"
                type="button"
                onClick={() => {
                  setPassword('');
                  setPasswordOpen(false);
                }}
              >
                Cancel
              </button>
              <p className="subtle share-password__hint">
                Send it to your client separately. {status?.hasPassword ? 'Changing it asks everyone for the new one.' : ''}
              </p>
            </form>
          ) : null}
        </div>

        {published ? (
          <details className="share-versions">
            <summary>Version history ({status?.versions.length ?? 0})</summary>
            <ol className="share-versions__list">
              {[...(status?.versions ?? [])].reverse().map((v) => (
                <li key={v.n} className="share-versions__item">
                  <span>
                    <strong>Version {v.n}</strong> <span className="subtle">{when(v.publishedAt)}</span>
                  </span>
                  {v.n === status?.live ? <span className="badge badge--ok">Live</span> : null}
                  <span className="row">
                    <button
                      className="btn btn--sm"
                      type="button"
                      disabled={disabled}
                      onClick={async () => {
                        setBusy('view');
                        try {
                          onView(v.n, await loadVersion(slug, kind, v.n));
                        } catch (e) {
                          toast(e instanceof Error ? e.message : 'Couldn’t open that version.');
                        } finally {
                          setBusy(null);
                        }
                      }}
                    >
                      View
                    </button>
                    {v.n !== status?.live ? (
                      <button
                        className="btn btn--sm"
                        type="button"
                        disabled={disabled}
                        onClick={() => void run('live', () => makeLive(slug, kind, v.n), `Version ${v.n} is live again`)}
                      >
                        Make live
                      </button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        ) : null}

        {published ? (
          <div className="share-off">
            {status?.active ? (
              <button className="btn btn--sm btn--danger" type="button" disabled={disabled} onClick={() => setConfirmOff(true)}>
                Turn off link
              </button>
            ) : (
              <button className="btn btn--sm" type="button" disabled={disabled} onClick={() => void run('active', () => setLinkActive(slug, kind, true), 'Link is back on')}>
                Turn link back on
              </button>
            )}
          </div>
        ) : null}
      </div>
      {confirmOff ? (
        <ConfirmDialog
          title={`Turn off the ${GUIDE_NAMES[kind]} link?`}
          body="Anyone opening the link will see that the guide isn’t available. Your published versions are kept, and you can turn it back on anytime."
          confirmLabel="Turn off link"
          onConfirm={() => void run('active', () => setLinkActive(slug, kind, false), 'Link turned off')}
          onClose={() => setConfirmOff(false)}
        />
      ) : null}
    </section>
  );
}
