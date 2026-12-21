import React from 'react';

/**
 * Santa in his sleigh behind three reindeer, the lead one red-nosed. Original
 * drawing, flying right. Purely decorative: hidden from screen readers.
 */
const Reindeer: React.FC<{ x: number; y: number; lead?: boolean }> = ({ x, y, lead = false }) => (
  <g transform={`translate(${x} ${y})`}>
    {/* back legs, stretched out behind */}
    <path d="M-9 3 l-9 4 M-7 4 l-10 7" stroke="#6b4129" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    {/* tail */}
    <path d="M-13 -2 q-4 -2 -5 1" stroke="#f3e9dc" strokeWidth="2" strokeLinecap="round" fill="none" />
    {/* body */}
    <ellipse cx="0" cy="0" rx="13.5" ry="6.2" fill="#8d5a3b" />
    <ellipse cx="2" cy="2.4" rx="8" ry="2.6" fill="#b07a52" />
    {/* front legs, tucked mid-leap */}
    <path d="M8 4 l7 4 l1 -3 M6 5 l3 8" stroke="#6b4129" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    {/* neck and head */}
    <path d="M8 -3 L15 -13 L19 -11 L12 -1 Z" fill="#8d5a3b" />
    <ellipse cx="20" cy="-14" rx="5.6" ry="3.4" transform="rotate(-12 20 -14)" fill="#8d5a3b" />
    <ellipse cx="17" cy="-17" rx="1.6" ry="2.6" transform="rotate(-35 17 -17)" fill="#6b4129" />
    {/* antlers */}
    <path d="M17 -17 l-3 -8 m1.2 3 l-3.4 -2 m4.6 -3 l1 -2.6 M20 -17 l1.6 -8 m-0.6 3 l3.4 -1.6 m-2.4 -3.4 l-1.8 -2"
      stroke="#5a3a26" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    <circle cx="21.5" cy="-15" r="0.9" fill="#1a1a1a" />
    {lead ? (
      <>
        <circle cx="25.6" cy="-14.6" r="4.4" fill="#ff5252" opacity="0.35" />
        <circle cx="25.6" cy="-14.6" r="2.1" fill="#e53935" />
      </>
    ) : (
      <circle cx="25.4" cy="-14.6" r="1.4" fill="#2b1a12" />
    )}
    {/* harness */}
    <path d="M-3 -6 q3 6 0 12" stroke="#c9a227" strokeWidth="1.6" fill="none" />
    <circle cx="-1.4" cy="0" r="1" fill="#f6d365" />
  </g>
);

export const SantaSleighArt: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 260 76" aria-hidden="true" focusable="false" {...props}>
    {/* reins, sleigh to the lead reindeer */}
    <path d="M90 36 Q140 40 150 34 T200 28 T238 20" stroke="#c9a227" strokeWidth="1.2" fill="none" />

    {/* sack of presents */}
    <path d="M22 34 Q14 14 30 12 Q44 12 38 32 Z" fill="#7a5230" />
    <rect x="27" y="7" width="8" height="7" rx="1" fill="#2e7d32" />
    <rect x="30.3" y="7" width="1.6" height="7" fill="#f6d365" />

    {/* Santa */}
    <circle cx="56" cy="30" r="12" fill="#c62828" />
    <rect x="45" y="29" width="22" height="3.4" fill="#1f1f1f" />
    <rect x="54" y="28.6" width="4.4" height="4.2" fill="#f6d365" />
    <circle cx="62" cy="15" r="6.2" fill="#f2c6a0" />
    <path d="M56.5 16 Q58 26 63 25 Q69 25 68.6 16 Q65 19 62 18.6 Q59 19 56.5 16 Z" fill="#fafafa" />
    <circle cx="64" cy="13.6" r="0.9" fill="#1a1a1a" />
    <circle cx="66.4" cy="15.8" r="1.3" fill="#e57373" />
    <path d="M55.5 11 Q58 1 69 4 Q73 6 72 9 L68 8 Q66 9 68.6 11 Z" fill="#c62828" />
    <rect x="54.6" y="9.4" width="15" height="3.2" rx="1.6" fill="#fafafa" />
    <circle cx="72.4" cy="9" r="2.2" fill="#fafafa" />
    {/* waving arm */}
    <path d="M64 26 Q74 22 78 14" stroke="#c62828" strokeWidth="4.4" strokeLinecap="round" fill="none" />
    <circle cx="78.6" cy="13" r="2.6" fill="#fafafa" />

    {/* sleigh */}
    <path d="M10 30 L18 52 Q20 56 26 56 H80 Q92 56 95 44 L99 32 Q90 33 86 40 Q84 44 78 44 H28 L24 30 Z"
      fill="#b71c1c" stroke="#f6d365" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M30 49 H76" stroke="#f6d365" strokeWidth="1.2" strokeDasharray="3 3" />
    {/* runner */}
    <path d="M28 56 V64 M74 56 V64" stroke="#f6d365" strokeWidth="2" />
    <path d="M4 64 H86 Q100 64 101 52 Q101 47 97 47" stroke="#f6d365" strokeWidth="2.6" fill="none" strokeLinecap="round" />

    <Reindeer x={128} y={42} />
    <Reindeer x={177} y={35} />
    <Reindeer x={226} y={28} lead />
  </svg>
);
