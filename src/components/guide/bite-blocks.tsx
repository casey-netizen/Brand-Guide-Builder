'use client';
/**
 * Blocks added for the Bite Guide: labeled items, tables, the cover, studio pages,
 * contents and packages. Labeled items and tables work in the Brand Guide too.
 */
import type { ReactNode } from 'react';
import { fileUrl, previewFile } from '@/lib/assets';
import { biteTemplates } from '@/lib/model/studio-defaults';
import { studioLogo, websiteUrl } from '@/lib/site';
import { publicUrl } from '@/lib/platform';
import type { BlockOf, ContentBlock } from '@/lib/model/types';
import { sectionLabel } from './section-label';
import { richTextToPlain } from '@/lib/richtext';
import { findPageImage, type BrandBundle } from '@/lib/store/selectors';
import { cx } from '@/lib/utils';
import { RichText } from './RichText';

type RenderMode = 'client' | 'canvas';
interface BlockProps<K extends ContentBlock['kind']> {
  block: BlockOf<K>;
  bundle: BrandBundle;
  mode: RenderMode;
}

function Placeholder({ mode, children }: { mode: RenderMode; children: ReactNode }) {
  return mode === 'canvas' ? <div className="g-placeholder">{children}</div> : null;
}
const hasText = (html: string) => !!richTextToPlain(html).trim();

/* ------------------------------ Labeled items ------------------------------ */

export function CardsBlock({ block, bundle, mode }: BlockProps<'cards'>) {
  const { style, intro, outro } = block.data;
  const items = block.data.items.filter((i) => i.title.trim() || hasText(i.text) || i.assetId);
  if (!items.length && !intro.trim()) return <Placeholder mode={mode}>Add items in the inspector</Placeholder>;
  return (
    <div className="g-cards" data-style={style} data-testid="cards">
      {intro.trim() ? <p className="g-cards__intro">{intro}</p> : null}
      <div className="g-cards__list">
        {items.map((item) => {
          const asset = findPageImage(bundle, item.assetId);
          const file = asset ? previewFile(asset) : undefined;
          return (
            <article key={item.id} className="g-card">
              {style === 'grid' ? (
                <div className="g-card__media">
                  {file ? <img src={fileUrl(file)} alt={item.title} loading="lazy" /> : <span className="g-card__name">{item.title}</span>}
                </div>
              ) : null}
              {item.title.trim() && style !== 'grid' ? <h3 className="g-pill">{item.title}</h3> : null}
              {style === 'grid' && file && item.title.trim() ? <h3 className="g-card__title">{item.title}</h3> : null}
              {hasText(item.text) ? <RichText value={item.text} colors={bundle.colors} className="g-card__text g-text" /> : null}
            </article>
          );
        })}
      </div>
      {hasText(outro) ? <RichText value={outro} colors={bundle.colors} className="g-cards__outro g-text" /> : null}
    </div>
  );
}

/* ---------------------------------- Table ---------------------------------- */

export function TableBlock({ block, bundle, mode }: BlockProps<'table'>) {
  const { columns, rows, note } = block.data;
  const filled = rows.filter((r) => r.cells.some(hasText));
  if (!filled.length) return <Placeholder mode={mode}>Add rows in the inspector</Placeholder>;
  return (
    <div className="g-table-wrap" data-testid="table">
      <table className="g-table">
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filled.map((r) => (
            <tr key={r.id}>
              {columns.map((c, i) => (
                <td key={i} data-label={c}>
                  <RichText value={r.cells[i] ?? ''} colors={bundle.colors} className="g-text" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {hasText(note) ? <RichText value={note} colors={bundle.colors} className="g-table__note g-text" /> : null}
    </div>
  );
}

/* ------------------------------ Bite Guide cover ------------------------------ */

export function BiteCoverBlock({ block, bundle }: BlockProps<'biteCover'>) {
  const { kicker, preparedFor, date } = block.data;
  return (
    <div className="b-cover" data-testid="bite-cover">
      <h1 className="b-cover__title">
        The Bite <span>Guide</span>
      </h1>
      {kicker.trim() ? <p className="b-cover__kicker">{kicker}</p> : null}
      <div className="b-cover__meta">
        <p>
          Brand strategy &amp; creative direction for
          <br />
          <strong>{preparedFor.trim() || bundle.brand.name}</strong>
        </p>
        {date.trim() ? <p className="b-cover__date">{date}</p> : null}
        <StudioMark name={bundle.studioName} website={bundle.studioWebsite} shape="horizontal" className="b-cover__studio" />
      </div>
      {/* The strawberry and stars are part of the cover background. */}
    </div>
  );
}

/** The studio's logo on a dark page, or its name in the brush font if there's no matching logo. */
function StudioMark({ name, website, shape, className }: { name: string; website: string | null; shape: 'horizontal' | 'vertical'; className: string }) {
  const src = studioLogo(name, 'onDark', shape);
  // eslint-disable-next-line @next/next/no-img-element
  const mark = src ? <img src={src} alt={name} /> : name;
  return (
    <p className={src ? cx(className, 'b-logo', `b-logo--${shape}`) : className}>
      {website ? (
        <a className="b-studio-link" href={website} target="_blank" rel="noopener">
          {mark}
        </a>
      ) : (
        mark
      )}
    </p>
  );
}

/** Contact lines on the closing page: a web address, email or phone number becomes a link. */
function ContactLine({ line }: { line: string }) {
  const t = line.trim();
  if (/^\S+@\S+\.\S+$/.test(t)) return <a href={`mailto:${t}`}>{t}</a>;
  if (/^[+()\d][\d\s().+-]{6,}$/.test(t)) return <a href={`tel:${t.replace(/[^\d+]/g, '')}`}>{t}</a>;
  const web = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t) ? websiteUrl(t) : null;
  return web ? (
    <a href={web} target="_blank" rel="noopener">
      {t}
    </a>
  ) : (
    <>{t}</>
  );
}

/* ------------------------------- Studio pages ------------------------------- */

export function StudioPageBlock({ block, bundle, mode }: BlockProps<'studioPage'>) {
  const t = biteTemplates(bundle.studio);
  if (block.data.page === 'testimonials') {
    const tt = t.testimonials;
    const items = tt.items.filter((x) => x.quote.trim());
    if (!items.length) {
      return (
        <div className="b-testimonials__empty">
          <h2 className="g-heading" data-size="large">
            {tt.title || 'Testimonials'}
          </h2>
          {mode === 'canvas' ? (
            <div className="g-placeholder">Add your testimonials in Settings → Bite Guide templates. This page stays out of client guides until then.</div>
          ) : null}
        </div>
      );
    }
    return (
      <div className="b-testimonials" data-testid="studio-page-testimonials">
        {items.map((x, i) => {
          const image = x.image || (i === 0 ? tt.image : '');
          const highlights = (x.highlights ?? []).filter((h) => h.trim());
          return (
            <article key={x.id} className="b-testimonial" data-side={image ? (x.imageSide ?? 'left') : undefined}>
              {image ? (
                <div className="b-testimonial__media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={publicUrl(image)} alt={x.business ? `${x.business} work by ${bundle.studioName}` : ''} />
                </div>
              ) : null}
              <div className="b-testimonial__text">
                {i === 0 ? (
                  <h2 className="g-heading" data-size="large">
                    {tt.title || 'Testimonials'}
                  </h2>
                ) : null}
                {i === 0 && tt.intro.trim() ? <p className="g-text">{tt.intro}</p> : null}
                {highlights.length ? (
                  <ul className="b-testimonial__highlights" aria-label="Results">
                    {highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                ) : null}
                <figure className="b-testimonial__quote">
                  <blockquote>
                    {x.quote
                      .trim()
                      .split(/\n\s*\n/)
                      .map((para, j, all) => (
                        <p key={j}>
                          {j === 0 ? '“' : ''}
                          {para.trim()}
                          {j === all.length - 1 ? '”' : ''}
                        </p>
                      ))}
                  </blockquote>
                  {x.name.trim() || x.business.trim() ? (
                    <figcaption>
                      <strong>{x.name}</strong>
                      {x.business.trim() ? <span>{x.business}</span> : null}
                    </figcaption>
                  ) : null}
                </figure>
                {x.link?.trim() ? (
                  <a className="b-testimonial__link" href={x.link} target="_blank" rel="noopener noreferrer">
                    Read the case study →
                  </a>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    );
  }
  if (block.data.page === 'closing') {
    const c = t.closing;
    return (
      <div className="b-closing" data-testid="studio-page-closing">
        <div>
          <h2 className="b-brush">{c.title}</h2>
          <RichText value={c.body} colors={[]} className="b-closing__body" />
          {c.signature.trim() ? (
            <p className="b-script b-closing__sign">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="b-heart" src={publicUrl('/studio-assets/heart-coral.webp')} alt="" aria-hidden="true" />
              {c.signature}
            </p>
          ) : null}
        </div>
        <div className="b-closing__studio">
          <StudioMark name={bundle.studioName} website={bundle.studioWebsite} shape="vertical" className="b-brush b-closing__name" />
          {c.contact.trim() ? (
            <p className="b-closing__contact">
              {c.contact
                .split('\n')
                .filter((l) => l.trim())
                .map((l, i) => (
                  <span key={i}>
                    <ContactLine line={l} />
                  </span>
                ))}
            </p>
          ) : null}
        </div>
      </div>
    );
  }
  const intro = t.intro;
  return (
    <div className="b-intro" data-testid="studio-page-intro">
      <h2 className="b-brush">{intro.title}</h2>
      <RichText value={intro.body} colors={[]} columns className="b-intro__body g-text" />
    </div>
  );
}

/* --------------------------------- Contents --------------------------------- */

export function ContentsBlock({ block, bundle }: BlockProps<'contents'>) {
  // Every visible page after the contents page itself, numbered in order.
  const sections = bundle.sections.filter((s) => !s.hidden);
  const self = sections.findIndex((s) => (bundle.blocksBySection.get(s.id) ?? []).some((b) => b.id === block.id));
  const listed = sections.slice(self + 1).filter((s) => !['closing', 'biteCover'].includes(s.type));
  return (
    <nav className="g-contents" aria-label={block.data.title || 'Contents'} data-testid="contents">
      <h2 className="g-contents__title">{block.data.title || 'Contents'}</h2>
      <ol>
        {listed.map((s, i) => (
          <li key={s.id}>
            <a href={`#section-${s.id}`}>
              <span className="g-contents__num">{String(i + 1).padStart(2, '0')}</span>
              {sectionLabel(s, bundle)}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* --------------------------------- Packages --------------------------------- */

export function PackagesBlock({ block, bundle, mode }: BlockProps<'packages'>) {
  const { aside, note, packages, highlightId, highlightLabel } = block.data;
  if (!packages.length) return <Placeholder mode={mode}>Add packages in the inspector</Placeholder>;
  return (
    <div className="g-packages" data-testid="packages">
      {hasText(aside) || note.trim() ? (
        <aside className="g-packages__aside">
          {hasText(aside) ? <RichText value={aside} colors={bundle.colors} className="g-text" /> : null}
          {note.trim() ? <p className="g-packages__note">{note}</p> : null}
        </aside>
      ) : null}
      <div className="g-packages__list">
        {packages.map((p) => (
          <article key={p.id} className={cx('g-package', p.id === highlightId && 'g-package--highlight')} data-testid="package">
            <div className="g-package__head">
              <h3 className="g-pill g-package__name">
                {p.name}
                {p.price.trim() ? `: ${p.price}` : ''}
              </h3>
              {p.id === highlightId && highlightLabel.trim() ? <span className="g-package__flag b-script">{highlightLabel}</span> : null}
            </div>
            {p.subtitle.trim() ? <p className="g-package__subtitle">{p.subtitle}</p> : null}
            {p.summary.trim() ? <p className="g-package__summary">{p.summary}</p> : null}
            {hasText(p.includes) ? <RichText value={p.includes} colors={bundle.colors} className="g-package__includes g-text" /> : null}
          </article>
        ))}
      </div>
    </div>
  );
}
