import { loadFont } from '@remotion/google-fonts/VT323';
import React from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import { ease } from '../motion';
import { Lines, type TermTheme } from './Lines';
import { SESSION } from './script';

const vt = loadFont('normal', { weights: ['400'], subsets: ['latin'] }).fontFamily;

// Identity: an amber phosphor tube. One colour only, so status is shown the way
// old terminals did it: brightness and inverse video.
const amber = '#FFB000';
const bright = '#FFD98A';
const low = '#B87A00';
const lower = '#7A5200';
const black = '#0A0600';
const glow = (alpha: number) => ({
  textShadow: `0 0 10px rgba(255,176,0,${alpha}), 0 0 2px rgba(255,200,80,${alpha})`,
});
const inverse = { background: amber, color: black, textShadow: 'none' };

const theme: TermTheme = {
  font: vt,
  fontSize: 39,
  lineHeight: 37,
  roles: {
    fg: { color: amber, ...glow(0.55) },
    dim: { color: lower, ...glow(0.25) },
    muted: { color: low, ...glow(0.35) },
    changed: inverse,
    bad: { color: bright, ...glow(0.9) },
    ok: { color: bright, ...glow(0.9) },
    comment: { color: low, ...glow(0.35) },
  },
  prompt: '> ',
  promptStyle: { color: bright, ...glow(0.9) },
  spinner: ['|', '/', '-', '\\'],
  cursor: { background: amber, boxShadow: `0 0 14px ${amber}` },
  mark: (role, p, frame) => ({
    left: 0,
    width: `${p * 100}%`,
    // A failure blinks; a pass holds steady.
    background: role === 'bad' && p === 1 && Math.floor(frame / 10) % 2 === 1 ? 'transparent' : amber,
    boxShadow: `0 0 18px rgba(255,176,0,.5)`,
  }),
  markText: (role, p, frame) =>
    p < 0.98 || (role === 'bad' && Math.floor(frame / 10) % 2 === 1) ? undefined : { color: black, textShadow: 'none' },
};

export const HeaderPhosphor: React.FC = () => {
  const frame = useCurrentFrame();
  // Power on: the picture opens from a horizontal line.
  const on = ease(frame, 0, 14, 0, 1, true);
  const flicker = 0.965 + random(`flicker${frame}`) * 0.035;
  const fail = SESSION.marks.fail + 8;
  const jolt = frame >= fail && frame < fail + 6 ? (random(`jolt${frame}`) - 0.5) * 14 : 0;
  const roll = (frame * 5) % 1100;
  return (
    <AbsoluteFill style={{ backgroundColor: '#1B1712', alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          width: 1540,
          height: 836,
          borderRadius: 64,
          background: 'radial-gradient(ellipse at 50% 45%, #1C1200 0%, #0C0700 62%, #040200 100%)',
          boxShadow:
            'inset 0 0 120px rgba(0,0,0,.95), 0 0 0 14px #2A241C, 0 0 0 18px #0F0C09, 0 50px 100px rgba(0,0,0,.6)',
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            transform: `translateX(${jolt}px) scaleY(${0.02 + 0.98 * on})`,
            opacity: flicker * (0.3 + 0.7 * on),
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: vt,
              fontSize: 39,
              lineHeight: '37px',
              marginBottom: 14,
            }}
          >
            <span style={inverse}> ROUTE-IMPACT </span>
            <span style={{ color: low, ...glow(0.35) }}>TTY1 · 94x18 · SHOP-APP</span>
          </div>
          <Lines theme={theme} />
        </div>
        {/* scanlines, a slow rolling band, and glass reflection */}
        <AbsoluteFill
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(0,0,0,.34) 0px, rgba(0,0,0,.34) 2px, transparent 2px, transparent 4px)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: roll - 200,
            height: 200,
            background: 'linear-gradient(rgba(255,176,0,0), rgba(255,176,0,.045), rgba(255,176,0,0))',
          }}
        />
        <AbsoluteFill
          style={{ background: 'radial-gradient(ellipse at 30% 0%, rgba(255,255,255,.07), transparent 55%)' }}
        />
        <AbsoluteFill style={{ boxShadow: 'inset 0 0 140px rgba(0,0,0,.9)' }} />
      </div>
    </AbsoluteFill>
  );
};
