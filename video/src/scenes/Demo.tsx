import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { Terminal, type TermLine } from '../components/Terminal';
import { ease, pop, rise } from '../motion';
import { c, sans, display } from '../theme';

const RUN = 150; // the verify command starts typing
const OUT = RUN + 66; // its output starts
const ZOOM = 300;

// Output as the CLI prints it for the React Router example (server lines left out).
const lines: TermLine[] = [
  { kind: 'cmd', at: 22, text: 'npm run build && mv build ../base', speed: 1.6, note: '# on main' },
  { kind: 'out', at: 52, segs: [['✓ built in 3.9s', c.muted]] },
  { kind: 'cmd', at: 84, text: 'git switch fix/checkout-copy && npm run build', speed: 1.8 },
  { kind: 'out', at: 118, segs: [['✓ built in 4.1s', c.muted]] },
  { kind: 'cmd', at: RUN, text: 'route-impact verify ../base build --expect /checkout', speed: 0.95 },
  { kind: 'out', at: OUT, segs: [['route-impact · react-router', c.muted]] },
  { kind: 'out', at: OUT + 4, segs: [['']] },
  {
    kind: 'out',
    at: OUT + 8,
    segs: [
      ['  CHANGED    ', c.changed, true],
      ['/checkout', c.paper, true],
    ],
  },
  {
    kind: 'out',
    at: OUT + 13,
    segs: [['               - client chunk changed: client/assets/Price-[hash].js', c.muted]],
  },
  {
    kind: 'out',
    at: OUT + 20,
    segs: [
      ['  CHANGED    ', c.changed, true],
      ['/shop', c.paper, true],
    ],
  },
  {
    kind: 'out',
    at: OUT + 25,
    segs: [['               - client chunk changed: client/assets/Price-[hash].js — also used by /checkout', c.muted]],
  },
  { kind: 'out', at: OUT + 32, segs: [['  3 route(s) unchanged', c.dim]] },
  { kind: 'out', at: OUT + 36, segs: [['']] },
  {
    kind: 'out',
    at: OUT + 44,
    markAt: ZOOM + 6,
    segs: [
      ['  unexpected change in /shop', c.bad, true],
      [': client chunk changed: client/assets/Price-[hash].js', c.paper],
    ],
  },
  { kind: 'out', at: OUT + 54, segs: [['✘ verification failed', c.bad, true]] },
];

const steps = [
  { at: 8, until: 78, n: '1', text: 'Build main. Keep the output.' },
  { at: 78, until: 142, n: '2', text: 'Build your branch.' },
  { at: 142, until: ZOOM - 4, n: '3', text: 'Ask what changed. Say what you expected.' },
];

/** The real thing: three commands, and the answer the PR description left out. */
export const Demo: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = rise(frame, 0, 28);
  const zoom = ease(frame, ZOOM, ZOOM + 34, 0, 1, true);
  const note = pop(frame, ZOOM + 34);
  return (
    <Backdrop glow={c.bad}>
      <AbsoluteFill>
        {steps.map((s) => {
          const show = ease(frame, s.at, s.at + 12) * (1 - ease(frame, s.until - 8, s.until));
          return (
            <div
              key={s.n}
              style={{
                position: 'absolute',
                top: 74,
                left: 0,
                right: 0,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 22,
                opacity: show,
                transform: `translateY(${(1 - ease(frame, s.at, s.at + 12)) * 16}px)`,
              }}
            >
              <span
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 60,
                  background: c.ok,
                  color: c.ink,
                  fontFamily: sans,
                  fontWeight: 700,
                  fontSize: 34,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {s.n}
              </span>
              <span style={{ fontFamily: sans, fontWeight: 600, fontSize: 52, color: c.paper, letterSpacing: -1 }}>
                {s.text}
              </span>
            </div>
          );
        })}

        <div
          style={{
            position: 'absolute',
            left: 160,
            top: 190,
            transformOrigin: '10% 100%',
            transform: `perspective(2400px) translateY(${(1 - enter) * 220}px) rotateX(${(1 - enter) * 14}deg) scale(${1 + zoom * 0.14})`,
            opacity: enter,
          }}
        >
          <Terminal lines={lines} width={1600} height={800} title="~/shop-app" />
        </div>

        <div
          style={{
            position: 'absolute',
            right: 110,
            top: 150,
            background: c.paper,
            color: c.inkOnPaper,
            fontFamily: display,
            fontWeight: 700,
            letterSpacing: -1.8,
            fontSize: 62,
            lineHeight: 1,
            padding: '30px 46px 38px',
            borderRadius: 10,
            boxShadow: '0 40px 80px rgba(0,0,0,.6)',
            transform: `rotate(${3 - note * 6}deg) scale(${0.5 + 0.5 * note})`,
            opacity: Math.min(1, note * 1.6),
          }}
        >
          Caught before merge.
        </div>
      </AbsoluteFill>
    </Backdrop>
  );
};
