import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Wordmark } from '../components/Wordmark';
import { pop, rise } from '../motion';
import { c, mono, sans, display } from '../theme';
import { FRAMEWORKS } from './frameworks';

export const SUPPORT_FRAMES = 160;

const TILE_W = 336;
const TILE_H = 258;
const GAP = 22;

/** The last slide: one tile per supported framework, so viewers can find theirs. */
export const Support: React.FC = () => {
  const frame = useCurrentFrame();
  const head = rise(frame, 4, 22);
  const brand = rise(frame, 46, 24);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 4 * TILE_W + 3 * GAP }}>
        <div
          style={{
            fontFamily: display,
            fontWeight: 700,
            letterSpacing: -2.2,
            fontSize: 66,
            color: c.paper,
            lineHeight: 1,
            opacity: head,
            transform: `translateY(${(1 - head) * 24}px)`,
          }}
        >
          Works with the build you already have.
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: GAP, marginTop: 50 }}>
          {FRAMEWORKS.map((fw, i) => {
            const p = pop(frame, 14 + i * 4);
            return (
              <div
                key={fw.name}
                style={{
                  width: TILE_W,
                  height: TILE_H,
                  boxSizing: 'border-box',
                  padding: '28px 30px',
                  borderRadius: 20,
                  background: c.surface,
                  border: `2px solid ${c.line}`,
                  transform: `translateY(${(1 - p) * 60}px) scale(${0.86 + 0.14 * p})`,
                  opacity: Math.min(1, p * 1.5),
                  position: 'relative',
                }}
              >
                <svg viewBox="0 0 24 24" width={62} height={62} fill={c.paper}>
                  <path d={fw.icon.path} />
                </svg>
                <div
                  style={{
                    fontFamily: sans,
                    fontWeight: 600,
                    fontSize: 38,
                    color: c.paper,
                    letterSpacing: -0.8,
                    marginTop: 20,
                  }}
                >
                  {fw.name}
                </div>
                <div style={{ fontFamily: mono, fontSize: 22, color: c.ok, marginTop: 8 }}>{fw.tested}</div>
                <div style={{ fontFamily: sans, fontSize: 21, color: c.muted, marginTop: 4 }}>{fw.note}</div>
                <span
                  style={{
                    position: 'absolute',
                    right: 22,
                    top: 22,
                    width: 38,
                    height: 38,
                    borderRadius: 38,
                    background: c.ok,
                    color: c.ink,
                    fontFamily: mono,
                    fontWeight: 700,
                    fontSize: 24,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: `scale(${pop(frame, 30 + i * 4)})`,
                  }}
                >
                  ✓
                </span>
              </div>
            );
          })}
          {/* The eighth cell is the name. */}
          <div
            style={{
              width: TILE_W,
              height: TILE_H,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              paddingLeft: 26,
              boxSizing: 'border-box',
              opacity: brand,
            }}
          >
            {frame >= 44 ? <Wordmark size={40} delay={46} /> : null}
            <div style={{ fontFamily: sans, fontSize: 24, color: c.muted, lineHeight: 1.3, marginTop: 6 }}>
              Know which pages your
              <br />
              PR really changed.
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
