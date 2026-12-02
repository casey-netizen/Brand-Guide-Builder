'use client';
import { Fragment, useMemo, type ReactNode } from 'react';
import { groupBySubheading, parseRichText, type RichNode } from '@/lib/richtext';
import type { BrandColor } from '@/lib/model/types';
import { cx } from '@/lib/utils';

type ColorLookup = (id: string) => string | undefined;

function render(nodes: RichNode[], color: ColorLookup): ReactNode {
  return nodes.map((n, i) => {
    switch (n.type) {
      case 'text':
        return <Fragment key={i}>{n.text}</Fragment>;
      case 'br':
        return <br key={i} />;
      case 'a':
        return (
          <a key={i} href={n.href} target="_blank" rel="noreferrer noopener">
            {render(n.children, color)}
          </a>
        );
      case 'p':
        return <p key={i}>{render(n.children, color)}</p>;
      case 'h3':
        return <h3 key={i}>{render(n.children, color)}</h3>;
      case 'ul':
        return <ul key={i}>{render(n.children, color)}</ul>;
      case 'ol':
        return <ol key={i}>{render(n.children, color)}</ol>;
      case 'li':
        return <li key={i}>{render(n.children, color)}</li>;
      case 'strong':
        return <strong key={i}>{render(n.children, color)}</strong>;
      case 'em':
        return <em key={i}>{render(n.children, color)}</em>;
      case 'color': {
        const hex = color(n.colorId);
        // A deleted brand color just falls back to the normal text color.
        return hex ? (
          <span key={i} style={{ color: hex }}>
            {render(n.children, color)}
          </span>
        ) : (
          <Fragment key={i}>{render(n.children, color)}</Fragment>
        );
      }
    }
  });
}

/**
 * Shows stored rich text as real elements (never raw HTML).
 * `columns`: each subheading and the content under it becomes its own column.
 */
export function RichText({
  value,
  className,
  columns,
  colors = [],
}: {
  value: string;
  className?: string;
  columns?: boolean;
  /** Brand colors, for text colored in the editor. */
  colors?: BrandColor[];
}) {
  const nodes = useMemo(() => parseRichText(value), [value]);
  const color: ColorLookup = (id) => colors.find((c) => c.id === id)?.hex;
  if (columns) {
    const { intro, groups } = groupBySubheading(nodes);
    if (groups.length >= 2) {
      return (
        <div className={cx('g-rich', className)}>
          {intro.length ? render(intro, color) : null}
          <div className="g-rich-cols">
            {groups.map((g, i) => (
              <div key={i} className="g-rich-col">
                {render([g.heading], color)}
                {render(g.body, color)}
              </div>
            ))}
          </div>
        </div>
      );
    }
  }
  return <div className={cx('g-rich', className)}>{render(nodes, color)}</div>;
}
