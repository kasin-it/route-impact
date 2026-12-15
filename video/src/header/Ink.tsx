import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { ease, pop, rise } from '../motion';
import { c, mono, display } from '../theme';
import { Lines, type TermTheme } from './Lines';
import { SESSION } from './script';
import { ResultCaption, Sidebar } from './Steps';
import { Support } from './Support';

// Identity: ink terminal, lime dash, and paper notes in the display face — the human
// comment stuck on top of what the build says.
const theme: TermTheme = {
  font: mono,
  fontSize: 24,
  lineHeight: 38,
  roles: {
    fg: { color: c.paper },
    dim: { color: c.dim },
    muted: { color: c.muted },
    changed: { color: c.changed, fontWeight: 700 },
    bad: { color: c.bad, fontWeight: 700 },
    ok: { color: c.ok, fontWeight: 700 },
    comment: { color: c.muted, fontStyle: 'italic' },
  },
  prompt: '❯ ',
  promptStyle: { color: c.ok },
  spinner: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
  cursor: { background: c.paper },
  mark: (role, p) => ({
    left: -14,
    width: `calc(${p * 100}% + 28px)`,
    background: `${role === 'bad' ? c.bad : c.ok}2b`,
    borderLeft: `5px solid ${role === 'bad' ? c.bad : c.ok}`,
    borderRadius: 6,
  }),
};

const Note: React.FC<{ at: number; until: number; children: React.ReactNode; tilt: number }> = ({
  at,
  until,
  children,
  tilt,
}) => {
  const frame = useCurrentFrame();
  if (frame < at || frame >= until) return null;
  const p = pop(frame, at);
  return (
    <div
      style={{
        position: 'absolute',
        right: 96,
        top: 118,
        background: c.paper,
        color: c.inkOnPaper,
        fontFamily: display,
        fontWeight: 700,
        letterSpacing: -1.6,
        fontSize: 54,
        lineHeight: 1,
        padding: '26px 40px 34px',
        borderRadius: 8,
        boxShadow: '0 36px 70px rgba(0,0,0,.6)',
        transform: `rotate(${tilt * (2 - p)}deg) scale(${0.5 + 0.5 * p})`,
        opacity: Math.min(1, p * 1.6),
      }}
    >
      {children}
    </div>
  );
};

// Window geometry: beside the sidebar, and full screen.
const SIDE = { left: 500, top: 103, width: 1050, height: 794, radius: 22, pad: 38, scale: 1 };
const FULL = { left: 0, top: 0, width: 1600, height: 1000, radius: 0, pad: 56, scale: 1.1 };

export const HeaderInk: React.FC = () => {
  const frame = useCurrentFrame();
  const clear = SESSION.clears[0] ?? 0;
  // The terminal goes full screen while a result comes in, and back for the next step.
  const full =
    rise(frame, SESSION.marks.result - 4, 20) - rise(frame, clear - 2, 20) + rise(frame, SESSION.marks.result2 - 4, 20);
  const g = (key: keyof typeof SIDE) => SIDE[key] + (FULL[key] - SIDE[key]) * full;
  // The session hands over to the last slide.
  const leave = ease(frame, SESSION.total - 8, SESSION.total + 6, 0, 1, true);
  return (
    <Backdrop>
      <AbsoluteFill style={{ opacity: 1 - leave, transform: `scale(${1 - leave * 0.05})` }}>
        <div
          style={{
            position: 'absolute',
            left: 60,
            top: 140,
            opacity: 1 - full,
            transform: `translateX(${full * -60}px)`,
          }}
        >
          <Sidebar />
        </div>
        <div
          style={{
            position: 'absolute',
            left: g('left'),
            top: g('top'),
            width: g('width'),
            height: g('height'),
            boxSizing: 'border-box',
            borderRadius: g('radius'),
            background: '#0D1211',
            border: `2px solid ${c.line}`,
            boxShadow: '0 60px 120px rgba(0,0,0,.6)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: 54,
              display: 'flex',
              alignItems: 'center',
              padding: '0 22px',
              gap: 10,
              background: c.raised,
              borderBottom: `2px solid ${c.line}`,
            }}
          >
            {['#FF5F57', '#FEBC2E', '#28C840'].map((dot) => (
              <span key={dot} style={{ width: 15, height: 15, borderRadius: 15, background: dot }} />
            ))}
            <span
              style={{ flex: 1, textAlign: 'center', fontFamily: mono, fontSize: 21, color: c.muted, marginRight: 65 }}
            >
              ~/shop-app
            </span>
          </div>
          <div
            style={{ padding: `26px ${g('pad')}px 0`, transform: `scale(${g('scale')})`, transformOrigin: 'top left' }}
          >
            <Lines theme={theme} />
          </div>
          <div style={{ opacity: full }}>
            <ResultCaption />
          </div>
        </div>
        <Note at={SESSION.marks.fail + 26} until={clear} tilt={-3}>
          Caught before merge.
        </Note>
        <Note at={SESSION.marks.pass + 22} until={SESSION.total + 6} tilt={2.5}>
          Now it’s true.
        </Note>
      </AbsoluteFill>
      <Sequence from={SESSION.total - 2} layout="none">
        <Support />
      </Sequence>
    </Backdrop>
  );
};
