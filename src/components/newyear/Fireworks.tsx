import React from 'react';

const SPARKS = 14;

/** Where each burst sits in the banner, its colour and when it goes off. */
const BURSTS = [
  { left: '14%', top: '26%', size: 92, colour: '#f5c542', delay: 0 },
  { left: '84%', top: '22%', size: 104, colour: '#ffe7a3', delay: 1.1 },
  { left: '50%', top: '14%', size: 76, colour: '#e8b4a0', delay: 2.2 },
  { left: '72%', top: '70%', size: 70, colour: '#f5c542', delay: 3.0 },
  { left: '26%', top: '74%', size: 66, colour: '#d9dde6', delay: 3.7 },
];

/**
 * Fireworks behind the welcome text. Lives inside the banner (which clips it)
 * under the text layer. Each burst is a ring of sparks that fly out and fade,
 * on a loop. With "reduce motion" on, index.css holds them as still starbursts.
 */
export const Fireworks: React.FC = () => (
  <div className="pointer-events-none absolute inset-0" aria-hidden="true" data-testid="nye-fireworks">
    {BURSTS.map((b, i) => (
      <div
        key={i}
        className="nye-burst absolute"
        style={{
          left: b.left,
          top: b.top,
          width: b.size,
          height: b.size,
          marginLeft: -b.size / 2,
          marginTop: -b.size / 2,
          ['--r' as string]: `${b.size / 2}px`,
        }}
      >
        {Array.from({ length: SPARKS }, (_, s) => (
          <span
            key={s}
            className="nye-spark"
            style={{
              background: b.colour,
              boxShadow: `0 0 6px ${b.colour}`,
              ['--a' as string]: `${(360 / SPARKS) * s}deg`,
              animationDelay: `${b.delay}s`,
            }}
          />
        ))}
      </div>
    ))}
  </div>
);
