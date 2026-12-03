/** Hand-drawn 16px stroke icon set — no icon library dependency. */
const PATHS = {
  plus: 'M8 3v10M3 8h10',
  close: 'M4 4l8 8M12 4l-8 8',
  check: 'M3 8.5l3 3 7-7',
  star: 'M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3 4.3 13.3l.8-4.1L2 6.3l4.2-.5z',
  trash: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5',
  copy: 'M5.5 5.5h7v7h-7zM3.5 10.5v-7h7',
  duplicate: 'M5.5 5.5h7v7h-7zM3.5 10.5v-7h7M9 7.5v3M7.5 9h3',
  grip: 'M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01',
  up: 'M4 10l4-4 4 4',
  down: 'M4 6l4 4 4-4',
  right: 'M6 4l4 4-4 4',
  left: 'M10 4L6 8l4 4',
  eye: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 10a2 2 0 100-4 2 2 0 000 4z',
  eyeOff: 'M2 2l12 12M6.6 6.6a2 2 0 002.8 2.8M4.2 4.7C2.6 5.8 1.5 8 1.5 8S4 12.5 8 12.5c1.2 0 2.3-.4 3.2-1M7 3.6c.3 0 .7-.1 1-.1 4 0 6.5 4.5 6.5 4.5s-.5.9-1.4 2',
  download: 'M8 2.5v8M4.5 7L8 10.5 11.5 7M3 13.5h10',
  upload: 'M8 10.5v-8M4.5 6L8 2.5 11.5 6M3 13.5h10',
  arrowLeft: 'M13.5 8h-11M6.5 4l-4 4 4 4',
  external: 'M9.5 2.5h4v4M13.5 2.5L7.5 8.5M11.5 9.5v4h-9v-9h4',
  home: 'M2.5 7.5L8 3l5.5 4.5V13h-11z',
  layers: 'M8 2.5l6 3-6 3-6-3zM2 8.5l6 3 6-3M2 11.5l6 3 6-3',
  palette: 'M8 2a6 6 0 100 12c.8 0 1.2-.6 1-1.3-.3-.9.3-1.7 1.2-1.7H12a2 2 0 002-2A6 6 0 008 2zM5 7h.01M8 5h.01M11 7h.01',
  type: 'M3 4.5V3h10v1.5M8 3v10M6 13h4',
  image: 'M2.5 3.5h11v9h-11zM2.5 10.5l3-3 3 3 2-2 3 3M10.5 6.5h.01',
  grid: 'M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z',
  settings: 'M8 10a2 2 0 100-4 2 2 0 000 4zM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4',
  monitor: 'M2 3h12v8H2zM6 14h4M8 11v3',
  tablet: 'M4 1.5h8v13H4zM7.5 12.5h1',
  phone: 'M5 1.5h6v13H5zM7.5 12.5h1',
  sparkle: 'M8 2l1.5 4.5L14 8l-4.5 1.5L8 14l-1.5-4.5L2 8l4.5-1.5z',
  link: 'M6.5 9.5l3-3M7 4.5l1-1a2.8 2.8 0 014 4l-1 1M9 11.5l-1 1a2.8 2.8 0 01-4-4l1-1',
  lock: 'M4 7.5h8v6H4zM5.5 7.5V5a2.5 2.5 0 015 0v2.5',
  book: 'M3 2.5h7.5a2 2 0 012 2v9H5a2 2 0 01-2-2zM3 11.5a2 2 0 012-2h7.5',
  pen: 'M10.5 2.5l3 3-8 8h-3v-3z',
  menu: 'M2.5 4h11M2.5 8h11M2.5 12h11',
  folder: 'M2 4h4.5l1.5 1.5h6V13H2z',
  file: 'M4 1.5h5.5l3 3V14.5H4zM9.5 1.5v3h3',
  undo: 'M5 3L2 6l3 3M2 6h7.5a4 4 0 010 8H7',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  listBullet: 'M6 4h7.5M6 8h7.5M6 12h7.5M2.75 4h.01M2.75 8h.01M2.75 12h.01',
  listNumber: 'M6.5 4h7M6.5 8h7M6.5 12h7M2.5 3l1-.5V6M2.3 9.2c.3-.4 1.6-.6 1.6.4 0 .7-1.6 1.6-1.6 2.4h1.7',
  swatch: 'M3 3h4v10H3zM7 5.5l3-1.5 3 8-3.2 1.3M7 13h0',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, className, title }: { name: IconName; size?: number; className?: string; title?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      data-icon={name}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'grip' || name === 'more' ? 2.4 : 1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title ? <title>{title}</title> : null}
      <path d={PATHS[name]} />
    </svg>
  );
}
