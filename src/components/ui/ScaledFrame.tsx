'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Watch an element's size. */
export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * Lays its content out at a true device width (e.g. 1280px desktop) and scales
 * it down to fit the space available, like zooming out in a design tool.
 * The guide's layout therefore matches what a client sees on that device.
 */
export function ScaledFrame({ width, children, className }: { width: number; children: ReactNode; className?: string }) {
  const [outerRef, outer] = useElementSize<HTMLDivElement>();
  const [innerRef, inner] = useElementSize<HTMLDivElement>();
  const scale = outer.width > 0 ? Math.min(1, outer.width / width) : 1;
  return (
    <div ref={outerRef} className="scaled-frame" style={{ height: inner.height ? inner.height * scale : undefined }}>
      <div
        ref={innerRef}
        className={className}
        data-scale={scale.toFixed(3)}
        style={{
          width,
          transform: scale < 1 ? `scale(${scale})` : undefined,
          transformOrigin: 'top left',
          marginLeft: scale >= 1 ? 'auto' : undefined,
          marginRight: scale >= 1 ? 'auto' : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}
