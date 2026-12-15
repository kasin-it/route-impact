import React from 'react';
import { useCurrentFrame } from 'remotion';
import { ease, rise } from '../motion';
import { c, mono } from '../theme';

/** `route-impact`, letters rising out of a mask, with a ripple from the dash. */
export const Wordmark: React.FC<{ size?: number; delay?: number }> = ({ size = 150, delay = 0 }) => {
  const frame = useCurrentFrame();
  const letters = 'route-impact'.split('');
  return (
    <div
      style={{
        display: 'flex',
        fontFamily: mono,
        fontWeight: 700,
        fontSize: size,
        letterSpacing: -size * 0.04,
        color: c.paper,
        lineHeight: 1.1,
      }}
    >
      {letters.map((ch, i) => {
        const p = rise(frame, delay + i * 2, 22);
        const dash = ch === '-';
        return (
          <span
            key={i}
            style={{ display: 'inline-block', overflow: 'hidden', position: 'relative', paddingBottom: size * 0.12 }}
          >
            <span
              style={{
                display: 'inline-block',
                transform: `translateY(${(1 - p) * 110}%)`,
                color: dash ? c.ok : c.paper,
              }}
            >
              {ch}
            </span>
            {dash ? <Ripple size={size} start={delay + 26} /> : null}
          </span>
        );
      })}
    </div>
  );
};

const Ripple: React.FC<{ size: number; start: number }> = ({ size, start }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {[0, 9, 18].map((offset) => {
        const p = ease(frame, start + offset, start + offset + 34);
        return (
          <span
            key={offset}
            style={{
              position: 'absolute',
              left: '50%',
              top: '52%',
              width: size * 0.3,
              height: size * 0.3,
              marginLeft: -size * 0.15,
              marginTop: -size * 0.15,
              borderRadius: '50%',
              border: `${Math.max(2, size * 0.02)}px solid ${c.ok}`,
              transform: `scale(${0.4 + p * 5})`,
              opacity: p === 0 ? 0 : (1 - p) * 0.7,
            }}
          />
        );
      })}
    </>
  );
};
