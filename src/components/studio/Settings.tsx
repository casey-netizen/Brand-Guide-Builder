'use client';
import { useEffect, useRef, useState } from 'react';
import { BiteTemplatesPanel, NotesPanel } from './StudioTemplates';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog, Field, Loading, useToast } from '@/components/ui/primitives';
import { DEFAULT_STUDIO_NAME, GUIDE_HOST, displayHost, websiteUrl } from '@/lib/site';
import { backupFileContents, resetToSampleData, restoreFromBackup, updateStudio } from '@/lib/store/actions';
import { IS_CLOUD, useDatabase } from '@/lib/store/store';
import { useAuth } from '@/lib/cloud/auth';
import { storageUsage } from '@/lib/cloud/files';
import { formatBytes } from '@/lib/utils';

export function Settings() {
  const db = useDatabase();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<string | null>(null);
  const auth = useAuth();
  const where = IS_CLOUD ? 'in your studio' : 'in this browser';
  if (!db) return <Loading />;

  const download = () => {
    const blob = new Blob([backupFileContents(db)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brand-guide-builder-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Studio</p>
          <h1 className="display display--xl">Settings</h1>
        </div>
      </header>
      <div className="settings-grid">
        <section className="panel">
          <div className="panel__head">
            <h2 className="h-section">Studio</h2>
          </div>
          <div className="panel__body">
            <Field label="Studio name" hint="Shown as “Prepared by …” on every client guide. Change it here if the business is renamed.">
              {(id) => (
                <input
                  id={id}
                  className="input"
                  style={{ maxWidth: 420 }}
                  value={db.studios[0]?.name ?? ''}
                  placeholder={DEFAULT_STUDIO_NAME}
                  onChange={(e) => updateStudio({ name: e.target.value })}
                  data-testid="studio-name"
                />
              )}
            </Field>
            <div style={{ marginTop: 14 }}>
              <Field
                label="Website"
                hint={
                  websiteUrl(db.studios[0]?.website)
                    ? `“Prepared by ${db.studios[0]?.name || DEFAULT_STUDIO_NAME}” in every guide links to ${displayHost(websiteUrl(db.studios[0]?.website)!)}.`
                    : db.studios[0]?.website?.trim()
                      ? 'That doesn’t look like a web address yet, e.g. brandstoreystudio.com'
                      : 'Your studio credit in each guide will link here.'
                }
              >
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    style={{ maxWidth: 420 }}
                    inputMode="url"
                    autoComplete="url"
                    placeholder="e.g. brandstoreystudio.com"
                    value={db.studios[0]?.website ?? ''}
                    onChange={(e) => updateStudio({ website: e.target.value })}
                    data-testid="studio-website"
                  />
                )}
              </Field>
            </div>
            <dl className="kv" style={{ maxWidth: 420, marginTop: 16 }}>
              <dt>Guide links</dt>
              <dd className="mono">{GUIDE_HOST}</dd>
              <dt>Brands</dt>
              <dd>{db.brands.length}</dd>
              <dt>Account & sign-in</dt>
              <dd>
                {IS_CLOUD && auth?.status === 'signedIn' ? auth.session.email : <span className="badge badge--soon">Phase 2</span>}
              </dd>
            </dl>
          </div>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2 className="h-section">Data & backups</h2>
            {IS_CLOUD ? <span className="badge">Saved online</span> : <span className="badge badge--draft">Prototype storage</span>}
          </div>
          <div className="panel__body" style={{ display: 'grid', gap: 20 }}>
            <p className="muted" style={{ fontSize: 13.5 }}>
              {IS_CLOUD
                ? 'Everything is saved automatically to your online database and opens on any device you sign in on. The free plan doesn’t keep automatic backups, so download one now and then. Backups hold your text, colors and settings; uploaded files stay in file storage.'
                : 'Everything is saved automatically in this browser on this computer. It isn’t shared with other browsers or devices, and clearing site data erases it. Download a backup to keep a copy.'}
            </p>
            {IS_CLOUD ? <StorageMeter /> : null}
            <div className="row row--wrap">
              <button className="btn btn--primary" type="button" onClick={download}>
                <Icon name="download" /> Download backup
              </button>
              <button className="btn" type="button" onClick={() => fileInput.current?.click()}>
                <Icon name="upload" /> Restore from backup…
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                data-testid="restore-input"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setError(null);
                  setPendingRestore(await file.text());
                }}
              />
            </div>
            {error ? (
              <p className="callout callout--warn" role="alert">
                {error}
              </p>
            ) : null}
            <hr className="divider" style={{ margin: 0 }} />
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div>
                <strong style={{ fontSize: 14 }}>Reset sample data</strong>
                <p className="muted" style={{ fontSize: 13 }}>
                  Replaces everything with the original Uptempo demo.
                </p>
              </div>
              <button className="btn btn--danger" type="button" onClick={() => setConfirmReset(true)}>
                <Icon name="undo" /> Reset
              </button>
            </div>
          </div>
        </section>
        <BiteTemplatesPanel studio={db.studios[0]} />
        <NotesPanel studio={db.studios[0]} />
      </div>

      {confirmReset ? (
        <ConfirmDialog
          title="Reset to sample data?"
          body={`All brands and edits ${where} will be replaced with the original demo. Download a backup first if you want to keep them.`}
          confirmLabel="Reset everything"
          onClose={() => setConfirmReset(false)}
          onConfirm={() => {
            resetToSampleData();
            toast('Sample data restored');
          }}
        />
      ) : null}
      {pendingRestore !== null ? (
        <ConfirmDialog
          title="Restore this backup?"
          body={`Everything ${where} will be replaced with the contents of the backup file.`}
          confirmLabel="Restore backup"
          onClose={() => setPendingRestore(null)}
          onConfirm={() => {
            const result = restoreFromBackup(pendingRestore);
            if (result.ok) toast('Backup restored');
            else setError(result.error);
          }}
        />
      ) : null}
    </div>
  );
}

const FREE_BYTES = 10 * 1024 ** 3;

/** How much of the free 10 GB of file storage is used. */
function StorageMeter() {
  const [use, setUse] = useState<{ bytes: number; files: number } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    storageUsage()
      .then((u) => live && setUse(u))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);
  if (failed) return <p className="subtle">Couldn’t read file storage use right now.</p>;
  const pct = use ? Math.min(100, (use.bytes / FREE_BYTES) * 100) : 0;
  return (
    <div className="storage-meter" data-testid="storage-meter">
      <div className="storage-meter__label">
        <strong>File storage</strong>
        <span className="subtle">{use ? `${formatBytes(use.bytes)} of 10 GB free · ${use.files} ${use.files === 1 ? 'file' : 'files'}` : 'Checking…'}</span>
      </div>
      <div className="storage-meter__bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="File storage used">
        <span style={{ width: `${Math.max(pct, use && use.bytes ? 1 : 0)}%` }} data-warn={pct >= 80 ? 'true' : undefined} />
      </div>
      {pct >= 80 ? <p className="field__hint">Past 10 GB, Cloudflare charges about $0.015 per GB each month.</p> : null}
    </div>
  );
}
