import { loadFont } from '@remotion/google-fonts/CourierPrime';
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { slam, shake } from '../motion';
import { Lines, type TermTheme } from './Lines';
import { SESSION } from './script';

loadFont('italic', { weights: ['400'], subsets: ['latin'] });
const courier = loadFont('normal', { weights: ['400', '700'], subsets: ['latin'] }).fontFamily;

// Identity: a printed verification slip. Paper on cobalt, typewriter face,
// and rubber stamps for the verdict.
const r = {
  desk: '#2742E6',
  deskDeep: '#1A2FB8',
  paper: '#F4EFE2',
  ink: '#1A1A18',
  soft: '#6F6A5C',
  faint: '#A39D8C',
  red: '#D5301C',
  green: '#167A44',
};

const theme: TermTheme = {
  font: courier,
  fontSize: 23,
  lineHeight: 35,
  roles: {
    fg: { color: r.ink },
    dim: { color: r.faint },
    muted: { color: r.soft },
    changed: { color: r.ink, fontWeight: 700, borderBottom: `3px solid ${r.ink}` },
    bad: { color: r.red, fontWeight: 700 },
    ok: { color: r.green, fontWeight: 700 },
    comment: { color: r.soft, fontStyle: 'italic' },
  },
  prompt: '$ ',
  promptStyle: { color: r.ink, fontWeight: 700 },
  spinner: ['·  ', '·· ', '···', ' ··', '  ·'],
  cursor: { background: r.ink },
  // A pen stroke under the line.
  mark: (role, p) => ({
    left: 0,
    width: `${p * 100}%`,
    top: 'auto',
    bottom: 2,
    height: 4,
    borderRadius: 4,
    background: role === 'bad' ? r.red : r.green,
    transform: 'rotate(-0.25deg)',
  }),
};

const ZIG = 22;
const zigzag = (width: number, y: number, depth: number) => {
  const points: string[] = [];
  const n = Math.round(width / ZIG);
  for (let i = 0; i <= n; i++) points.push(`${(i / n) * 100}% ${i % 2 === 0 ? y : y + depth}px`);
  return points;
};

const Stamp: React.FC<{
  at: number;
  until: number;
  color: string;
  top: string;
  sub: string;
  tilt: number;
  y: number;
}> = ({ at, until, color, top, sub, tilt, y }) => {
  const frame = useCurrentFrame();
  if (frame < at || frame >= until) return null;
  const p = slam(frame, at);
  return (
    <div
      style={{
        position: 'absolute',
        right: 96,
        top: y,
        border: `9px solid ${color}`,
        borderRadius: 16,
        padding: '10px 34px 12px',
        color,
        fontFamily: courier,
        fontWeight: 700,
        textAlign: 'center',
        transform: `rotate(${tilt}deg) scale(${3 - 2 * p})`,
        opacity: Math.min(1, p * 1.5) * 0.9,
        mixBlendMode: 'multiply',
      }}
    >
      <div style={{ fontSize: 78, letterSpacing: 6, lineHeight: 1 }}>{top}</div>
      <div style={{ fontSize: 30, letterSpacing: 4, borderTop: `4px solid ${color}`, marginTop: 8, paddingTop: 6 }}>
        {sub}
      </div>
    </div>
  );
};

export const HeaderReceipt: React.FC = () => {
  const frame = useCurrentFrame();
  const { fail, pass } = SESSION.marks;
  const clear = SESSION.clears[0] ?? 0;
  const W = 1420;
  const H = 850;
  const thump = shake(frame, fail + 24, 7, 12) + shake(frame, pass + 20, 5, 12);
  const clip = [...zigzag(W, 0, 12), ...zigzag(W, H - 12, 12).reverse()].join(', ');
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at 50% 40%, ${r.desk}, ${r.deskDeep})`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ filter: 'drop-shadow(0 40px 50px rgba(8,14,70,.55))', transform: `translateY(${thump}px)` }}>
        <div
          style={{
            width: W,
            height: H,
            background: r.paper,
            clipPath: `polygon(${clip})`,
            position: 'relative',
            padding: '40px 52px 0',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              fontFamily: courier,
              color: r.ink,
            }}
          >
            <span style={{ fontWeight: 700, fontSize: 44, letterSpacing: 10 }}>ROUTE-IMPACT</span>
            <span style={{ fontSize: 22, letterSpacing: 4, color: r.soft }}>VERIFICATION SLIP · ~/shop-app</span>
          </div>
          <div style={{ borderTop: `3px dashed ${r.ink}`, margin: '16px 0 22px' }} />
          <Lines theme={theme} />
          <Stamp
            at={fail + 22}
            until={clear}
            color={r.red}
            top="FAILED"
            sub="/shop was not expected"
            tilt={-7}
            y={132}
          />
          <Stamp
            at={pass + 18}
            until={SESSION.total}
            color={r.green}
            top="VERIFIED"
            sub="only /checkout changed"
            tilt={6}
            y={500}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
