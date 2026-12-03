'use client';
import { UploadButton } from '@/components/ui/UploadButton';
import { uploadPhoto } from '@/lib/uploads';
import { publicUrl } from '@/lib/platform';
/** Settings panels for what's written once and used everywhere: Bite Guide pages, packages and "why" notes. */
import { PackagesFields } from '@/components/editor/BiteEditors';
import { Field, Segmented } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import { DEFAULT_NOTES, NOTE_LABELS, biteTemplates } from '@/lib/model/studio-defaults';
import { NOTE_TOPICS, type Studio, type Testimonial } from '@/lib/model/types';
import { createId } from '@/lib/utils';
import { updateBiteTemplates, updateNote } from '@/lib/store/actions';

export function BiteTemplatesPanel({ studio }: { studio: Studio | undefined }) {
  const t = biteTemplates(studio);
  return (
    <section className="panel panel--wide" data-testid="bite-templates">
      <div className="panel__head">
        <h2 className="h-section">Bite Guide templates</h2>
        <span className="subtle" style={{ fontSize: 12.5 }}>Used in every Bite Guide</span>
      </div>
      <div className="panel__body settings-templates">
        <div className="settings-templates__col">
          <h3 className="h-sub">Brand with bite (intro page)</h3>
          <Field label="Title">
            {(id) => <input id={id} className="input" value={t.intro.title} onChange={(e) => updateBiteTemplates({ intro: { ...t.intro, title: e.target.value } })} />}
          </Field>
          <Field label="Text" hint="Each subheading starts a new column.">
            {(id) => <RichTextEditor id={id} value={t.intro.body} onChange={(body) => updateBiteTemplates({ intro: { ...t.intro, body } })} minRows={10} testId="intro-template" />}
          </Field>
          <h3 className="h-sub">Closing page</h3>
          <Field label="Title">
            {(id) => <input id={id} className="input" value={t.closing.title} onChange={(e) => updateBiteTemplates({ closing: { ...t.closing, title: e.target.value } })} />}
          </Field>
          <Field label="Message">
            {(id) => <RichTextEditor id={id} value={t.closing.body} onChange={(body) => updateBiteTemplates({ closing: { ...t.closing, body } })} minRows={3} />}
          </Field>
          <div className="grid-2">
            <Field label="Signature">
              {(id) => <input id={id} className="input" value={t.closing.signature} onChange={(e) => updateBiteTemplates({ closing: { ...t.closing, signature: e.target.value } })} />}
            </Field>
            <Field label="Contact details" hint="One per line">
              {(id) => (
                <textarea id={id} className="textarea" rows={3} value={t.closing.contact} onChange={(e) => updateBiteTemplates({ closing: { ...t.closing, contact: e.target.value } })} />
              )}
            </Field>
          </div>
        </div>
        <div className="settings-templates__col">
          <h3 className="h-sub">Testimonials</h3>
          <p className="field__hint">Shown after Let’s Make It Happen in every Bite Guide. The page stays out of client guides until there’s at least one.</p>
          <Field label="Title">
            {(id) => (
              <input id={id} className="input" value={t.testimonials.title} onChange={(e) => updateBiteTemplates({ testimonials: { ...t.testimonials, title: e.target.value } })} />
            )}
          </Field>
          <Field label="Intro (optional)">
            {(id) => (
              <textarea id={id} className="textarea" rows={2} value={t.testimonials.intro} onChange={(e) => updateBiteTemplates({ testimonials: { ...t.testimonials, intro: e.target.value } })} />
            )}
          </Field>
          <div className="stack-sm" data-testid="testimonial-list">
            {t.testimonials.items.map((x, i) => {
              const patch = (p: Partial<Testimonial>) =>
                updateBiteTemplates({ testimonials: { ...t.testimonials, items: t.testimonials.items.map((y) => (y.id === x.id ? { ...y, ...p } : y)) } });
              return (
                <div key={x.id} className="list-card">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <strong>Testimonial {i + 1}</strong>
                    <button
                      className="icon-btn icon-btn--danger"
                      type="button"
                      aria-label={`Remove testimonial ${i + 1}`}
                      onClick={() => updateBiteTemplates({ testimonials: { ...t.testimonials, items: t.testimonials.items.filter((y) => y.id !== x.id) } })}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                  <div className="list-card__body">
                    <Field label="Quote" hint="Leave a blank line between paragraphs.">{(id) => <textarea id={id} className="textarea" rows={8} value={x.quote} onChange={(e) => patch({ quote: e.target.value })} />}</Field>
                    <div className="grid-2">
                      <Field label="Name">{(id) => <input id={id} className="input" value={x.name} onChange={(e) => patch({ name: e.target.value })} />}</Field>
                      <Field label="Business">{(id) => <input id={id} className="input" value={x.business} onChange={(e) => patch({ business: e.target.value })} />}</Field>
                    </div>
                    <Field label="Result bubbles" hint="One per line, e.g. 249 stores in 3 states">
                      {(id) => (
                        <textarea
                          id={id}
                          className="textarea"
                          rows={3}
                          value={(x.highlights ?? []).join('\n')}
                          onChange={(e) => patch({ highlights: e.target.value.split('\n') })}
                        />
                      )}
                    </Field>
                    <Field label="Case study link">
                      {(id) => <input id={id} className="input" type="url" value={x.link ?? ''} onChange={(e) => patch({ link: e.target.value })} />}
                    </Field>
                    <div className="field">
                      <span className="field__label">Photo side</span>
                      <Segmented
                        label="Photo side"
                        value={x.imageSide ?? 'left'}
                        onChange={(imageSide) => patch({ imageSide })}
                        options={[
                          { value: 'left', label: 'Photo left' },
                          { value: 'right', label: 'Photo right' },
                        ]}
                      />
                      <div className="row row--wrap" style={{ marginTop: 10, gap: 10 }}>
                        {x.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="testimonial-thumb" src={publicUrl(x.image)} alt="" />
                        ) : null}
                        <UploadButton
                          small
                          accept="image/*"
                          testId="testimonial-photo"
                          onFiles={async (files) => {
                            patch({ image: await uploadPhoto(files[0]) });
                            return 'Photo updated.';
                          }}
                        >
                          {x.image ? 'Replace photo' : 'Upload photo'}
                        </UploadButton>
                        {x.image ? (
                          <button className="btn btn--sm" type="button" onClick={() => patch({ image: '' })}>
                            Remove photo
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            className="btn btn--sm"
            type="button"
            onClick={() =>
              updateBiteTemplates({ testimonials: { ...t.testimonials, items: [...t.testimonials.items, { id: createId('tst'), quote: '', name: '', business: '' }] } })
            }
          >
            <Icon name="plus" /> Add a testimonial
          </button>

          <h3 className="h-sub">Packages &amp; pricing</h3>
          <p className="field__hint">New Bite Guides start with these. Adjust the deliverables for each client in their guide.</p>
          <PackagesFields value={t.packages} onChange={(patch) => updateBiteTemplates({ packages: { ...t.packages, ...patch } })} />
        </div>
      </div>
    </section>
  );
}

export function NotesPanel({ studio }: { studio: Studio | undefined }) {
  return (
    <section className="panel panel--wide" data-testid="notes-panel">
      <div className="panel__head">
        <h2 className="h-section">“Why this matters” notes</h2>
        <span className="subtle" style={{ fontSize: 12.5 }}>Shown in every Brand Guide</span>
      </div>
      <div className="panel__body">
        <p className="muted" style={{ fontSize: 13.5, marginBottom: 16 }}>
          Short explanations clients can tap to open under each topic. In the PDF they’re collected on a final “The Whys” page. Leave a note empty to use
          the standard wording.
        </p>
        <div className="notes-grid">
          {NOTE_TOPICS.map((topic) => (
            <Field key={topic} label={NOTE_LABELS[topic]}>
              {(id) => (
                <textarea
                  id={id}
                  className="textarea"
                  rows={4}
                  placeholder={DEFAULT_NOTES[topic]}
                  value={studio?.notes?.[topic] ?? ''}
                  onChange={(e) => updateNote(topic, e.target.value)}
                  data-testid={`note-${topic}`}
                />
              )}
            </Field>
          ))}
        </div>
      </div>
    </section>
  );
}
