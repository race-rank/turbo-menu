import React from 'react';

const FLAKES = 36;

// Deterministic "random" spread, so the snow looks the same on every render
// and in screenshots.
const spread = (i: number, salt: number) => ((i * 9301 + salt * 49297) % 233280) / 233280;

/**
 * Light snow behind the page. Fixed, at z-index -1 and pointer-events none:
 * it paints over the page background but under every card and button, and
 * never catches a tap. index.css stops the fall for "reduce motion".
 */
export const Snowfall: React.FC = () => (
  <div className="xmas-snow pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
    {Array.from({ length: FLAKES }, (_, i) => {
      const size = 4 + Math.round(spread(i, 1) * 5);
      return (
        <span
          key={i}
          className="xmas-flake"
          style={{
            left: `${Math.round(spread(i, 2) * 100)}%`,
            top: `${Math.round(spread(i, 5) * 100)}%`,
            width: size,
            height: size,
            opacity: 0.5 + spread(i, 3) * 0.45,
            animationDuration: `${9 + Math.round(spread(i, 4) * 10)}s`,
            animationDelay: `-${Math.round(spread(i, 6) * 18)}s`,
          }}
        />
      );
    })}
  </div>
);
