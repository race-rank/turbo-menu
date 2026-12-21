import React from 'react';

/**
 * A swag of pine with lights, repeated across the full width. Sits on the
 * bottom edge of the menu page's sticky header.
 */
export const ChristmasGarland: React.FC = () => (
  <svg
    className="pointer-events-none absolute inset-x-0 -bottom-[13px] h-[18px] w-full"
    aria-hidden="true"
    focusable="false"
    data-testid="christmas-garland"
  >
    <defs>
      <pattern id="xmas-garland" width="132" height="18" patternUnits="userSpaceOnUse">
        {[0, 44, 88].map((x, i) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <path d="M0 2 Q22 15 44 2" stroke="#14532d" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M0 2 Q22 15 44 2" stroke="#22803f" strokeWidth="2.4" fill="none" strokeDasharray="2 2.6" />
            <rect x="20.6" y="7.6" width="2.8" height="2.4" rx="0.6" fill="#8a7a4a" />
            <ellipse cx="22" cy="13" rx="2.8" ry="3.6" fill={['#ef4444', '#facc15', '#60a5fa'][i]} />
            <ellipse cx="21.1" cy="11.8" rx="0.8" ry="1.2" fill="#ffffff" opacity="0.7" />
          </g>
        ))}
      </pattern>
    </defs>
    <rect width="100%" height="18" fill="url(#xmas-garland)" />
  </svg>
);
