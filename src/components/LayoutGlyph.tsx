import type { AnyLayout } from '../features/frames/types';

/** Tiny proportional diagram of a layout's photo slots. */
export function LayoutGlyph({ layout, size = 46 }: { layout: AnyLayout; size?: number }) {
  const ratio = layout.height / layout.width;
  const h = ratio >= 1 ? size : size * ratio;
  const w = Math.max(10, ratio >= 1 ? size / ratio : size);
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      className="layout-glyph"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x={12}
        y={12}
        width={layout.width - 24}
        height={layout.height - 24}
        rx={layout.id === 'custom' ? 16 : 28}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.22}
        strokeWidth={16}
      />
      {layout.slots.map((s, i) => (
        <rect
          key={i}
          x={s.x}
          y={s.y}
          width={s.w}
          height={s.h}
          rx={layout.id === 'custom' ? 6 : 10}
          fill="currentColor"
          fillOpacity={i === 0 ? 0.5 : 0.25}
        />
      ))}
    </svg>
  );
}
