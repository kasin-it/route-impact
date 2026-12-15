import React from 'react';
import { useCurrentFrame } from 'remotion';
import { rise } from '../motion';
import { c, sans } from '../theme';

/** Words rise out of a mask one after another. */
export const Reveal: React.FC<{ text: string; at?: number; stagger?: number; style?: React.CSSProperties }> = ({
  text,
  at = 0,
  stagger = 3,
  style,
}) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        fontFamily: sans,
        fontWeight: 600,
        fontSize: 60,
        color: c.paper,
        letterSpacing: -1.2,
        lineHeight: 1.15,
        ...style,
      }}
    >
      {text.split(' ').map((word, i) => {
        const p = rise(frame, at + i * stagger, 20);
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              overflow: 'hidden',
              verticalAlign: 'bottom',
              paddingBottom: '0.12em',
              marginBottom: '-0.12em',
            }}
          >
            <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 105}%)`, opacity: p }}>
              {word}&nbsp;
            </span>
          </span>
        );
      })}
    </div>
  );
};

/** Small uppercase label above a scene. */
export const Kicker: React.FC<{ children: React.ReactNode; at?: number; color?: string }> = ({
  children,
  at = 0,
  color = c.ok,
}) => {
  const frame = useCurrentFrame();
  const p = rise(frame, at, 18);
  return (
    <div
      style={{
        fontFamily: sans,
        fontWeight: 600,
        fontSize: 26,
        letterSpacing: 4,
        textTransform: 'uppercase',
        color,
        opacity: p,
        transform: `translateY(${(1 - p) * 12}px)`,
      }}
    >
      {children}
    </div>
  );
};
