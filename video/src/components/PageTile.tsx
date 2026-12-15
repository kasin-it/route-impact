import React from 'react';
import { interpolateColors } from 'remotion';
import { c, mono, sans } from '../theme';

export const TILE_W = 300;
export const TILE_H = 236;

/** A page as a tiny browser window. `heat` 0→1 tints it with `tone`. */
export const PageTile: React.FC<{
  route: string;
  heat?: number;
  tone?: string;
  tag?: string;
  price?: string;
  style?: React.CSSProperties;
}> = ({ route, heat = 0, tone = c.ok, tag, price, style }) => {
  const border = interpolateColors(heat, [0, 1], [c.line, tone]);
  return (
    <div
      style={{
        width: TILE_W,
        height: TILE_H,
        borderRadius: 18,
        background: c.surface,
        border: `3px solid ${border}`,
        boxShadow: heat > 0 ? `0 0 ${60 * heat}px ${tone}55` : 'none',
        overflow: 'hidden',
        position: 'relative',
        ...style,
      }}
    >
      <div
        style={{
          height: 44,
          background: c.raised,
          display: 'flex',
          alignItems: 'center',
          gap: 7,
          padding: '0 14px',
          borderBottom: `2px solid ${c.line}`,
        }}
      >
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ width: 9, height: 9, borderRadius: 9, background: c.dim }} />
        ))}
        <span style={{ fontFamily: mono, fontSize: 21, color: c.paper, marginLeft: 8 }}>{route}</span>
      </div>
      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ height: 14, width: '62%', borderRadius: 7, background: c.line }} />
        <span style={{ height: 10, width: '88%', borderRadius: 5, background: c.raised }} />
        <span style={{ height: 10, width: '74%', borderRadius: 5, background: c.raised }} />
        {price ? (
          <span
            style={{
              fontFamily: mono,
              fontWeight: 700,
              fontSize: 30,
              color: interpolateColors(heat, [0, 1], [c.muted, tone]),
              marginTop: 4,
            }}
          >
            {price}
          </span>
        ) : (
          <span style={{ height: 10, width: '50%', borderRadius: 5, background: c.raised }} />
        )}
      </div>
      {tag ? (
        <span
          style={{
            position: 'absolute',
            right: 12,
            bottom: 12,
            fontFamily: sans,
            fontWeight: 600,
            fontSize: 19,
            padding: '4px 12px',
            borderRadius: 999,
            background: tone,
            color: c.ink,
            opacity: heat,
            transform: `scale(${0.6 + 0.4 * heat})`,
          }}
        >
          {tag}
        </span>
      ) : null}
    </div>
  );
};
