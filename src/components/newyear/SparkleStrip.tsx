import React from 'react';

/**
 * A thin gold line with small four-point stars along it, on the bottom edge
 * of the sticky header. The New Year's Eve counterpart of the garland, and
 * shallower, so content below needs less clearance.
 */
export const SparkleStrip: React.FC = () => (
  <svg
    className="pointer-events-none absolute inset-x-0 -bottom-[7px] h-[14px] w-full"
    aria-hidden="true"
    focusable="false"
    data-testid="nye-sparkle-strip"
  >
    <defs>
      <linearGradient id="nye-strip-line" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#c9a227" stopOpacity="0.2" />
        <stop offset="0.5" stopColor="#f5c542" />
        <stop offset="1" stopColor="#c9a227" stopOpacity="0.2" />
      </linearGradient>
      <pattern id="nye-strip-stars" width="96" height="14" patternUnits="userSpaceOnUse">
        {[{ x: 18, r: 5, c: '#ffe7a3' }, { x: 54, r: 3.4, c: '#f5c542' }, { x: 80, r: 4.2, c: '#ffffff' }].map(({ x, r, c }) => (
          <path
            key={x}
            d={`M${x} ${7 - r} Q${x} 7 ${x + r} 7 Q${x} 7 ${x} ${7 + r} Q${x} 7 ${x - r} 7 Q${x} 7 ${x} ${7 - r}Z`}
            fill={c}
          />
        ))}
      </pattern>
    </defs>
    <rect y="6.4" width="100%" height="1.2" fill="url(#nye-strip-line)" />
    <rect width="100%" height="14" fill="url(#nye-strip-stars)" />
  </svg>
);
