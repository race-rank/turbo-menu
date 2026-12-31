import React from 'react';

const PIECES = 30;
const COLOURS = ['#f5c542', '#ffe7a3', '#e8b4a0', '#d9dde6', '#c9a227'];

// Deterministic "random" spread, so the confetti looks the same on every
// render and in screenshots (same idea as the Christmas snow).
const spread = (i: number, salt: number) => ((i * 9301 + salt * 49297) % 233280) / 233280;

/**
 * Slow gold and silver confetti behind the page. Fixed, at z-index -1 and
 * pointer-events none: it paints over the page background but under every
 * card and button, and never catches a tap. index.css stops the fall for
 * "reduce motion".
 */
export const Confetti: React.FC = () => (
  <div className="nye-confetti pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true" data-testid="nye-confetti">
    {Array.from({ length: PIECES }, (_, i) => {
      const round = spread(i, 7) > 0.7;
      const w = round ? 5 : 4 + Math.round(spread(i, 1) * 3);
      return (
        <span
          key={i}
          className="nye-piece"
          style={{
            left: `${Math.round(spread(i, 2) * 100)}%`,
            top: `${Math.round(spread(i, 5) * 100)}%`,
            width: w,
            height: round ? 5 : w * 2,
            borderRadius: round ? 9999 : 1,
            background: COLOURS[i % COLOURS.length],
            opacity: 0.45 + spread(i, 3) * 0.4,
            animationDuration: `${11 + Math.round(spread(i, 4) * 10)}s`,
            animationDelay: `-${Math.round(spread(i, 6) * 20)}s`,
          }}
        />
      );
    })}
  </div>
);
