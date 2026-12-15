import React from 'react';
import { AbsoluteFill, interpolateColors, random, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { Kicker, Reveal } from '../components/Caption';
import { ease, pop, rise } from '../motion';
import { c, mono, sans } from '../theme';

// [name, base hash, head hash, extension, content really changed?]
const FILES: [string, string, string, string, boolean][] = [
  ['root', 'CdT6jT7a', 'CdT6jT7a', 'js', false],
  ['about', 'mHghW1cv', 'mHghW1cv', 'js', false],
  ['checkout', 'BX12abQ9', 'Kq8Zr3Lw', 'js', false],
  ['shop', 'Dk2l1a9x', 'Tn5Vb0Xe', 'js', false],
  ['Price', 'DHd4mJgh', 'CiuGhjje', 'js', true],
  ['app', '0f3a9b21', '0f3a9b21', 'css', false],
];
const ROW_H = 78;
const TOP = 356;
const STRIP = 62;
const DROP = 112;
const MAP = 150;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghkmnpqrstuvwxyz0123456789';

const Hash: React.FC<{ value: string; seed: string; differs: boolean }> = ({ value, seed, differs }) => {
  const frame = useCurrentFrame();
  const t = ease(frame, STRIP, STRIP + 26, 0, 1, true);
  if (t >= 1) return <span style={{ color: c.dim }}>[hash]</span>;
  if (t <= 0) return <span style={{ color: differs ? c.changed : c.muted }}>{value}</span>;
  const scrambled = value
    .split('')
    .map((ch, i) =>
      i / value.length < t ? ALPHABET[Math.floor(random(`${seed}${i}${Math.floor(frame / 2)}`) * ALPHABET.length)] : ch,
    )
    .join('');
  return <span style={{ color: c.changed }}>{scrambled}</span>;
};

const steps = [
  { at: STRIP - 6, label: 'Strip the hashes' },
  { at: DROP - 6, label: 'Drop what is identical' },
  { at: MAP - 6, label: 'Map what is left to pages' },
];

/** How it works, on six files: hashes are noise, one chunk really changed, two pages load it. */
export const How: React.FC = () => {
  const frame = useCurrentFrame();
  const settle = ease(frame, DROP, DROP + 22);
  const wire = ease(frame, MAP, MAP + 22, 0, 1, true);
  const priceY = TOP + 4 * ROW_H + ROW_H / 2;
  const pills = [
    { route: '/checkout', y: priceY - 110 },
    { route: '/shop', y: priceY + 60 },
  ];
  return (
    <Backdrop glow={c.changed}>
      <AbsoluteFill>
        <div style={{ position: 'absolute', top: 84, left: 150 }}>
          <Kicker at={4}>How it works</Kicker>
          <Reveal text="It reads what you ship. Not your source." at={10} style={{ marginTop: 14, fontSize: 64 }} />
        </div>

        {['base build', 'your branch'].map((label, col) => {
          const p = rise(frame, 22 + col * 5, 20);
          return (
            <div
              key={label}
              style={{
                position: 'absolute',
                left: 150 + col * 640,
                top: TOP - 62,
                fontFamily: sans,
                fontWeight: 600,
                fontSize: 28,
                color: c.muted,
                opacity: p,
              }}
            >
              {label}
            </div>
          );
        })}

        {FILES.map(([name, a, b, ext, changed], i) => {
          const p = rise(frame, 26 + i * 3, 20);
          const differs = a !== b;
          const dim = changed ? 1 : 1 - 0.72 * settle;
          const glow = changed ? settle : 0;
          return (
            <div
              key={name}
              style={{
                position: 'absolute',
                left: 150,
                top: TOP + i * ROW_H,
                opacity: p * dim,
                transform: `translateX(${(1 - p) * -30}px)`,
              }}
            >
              {[a, b].map((hash, col) => (
                <div
                  key={col}
                  style={{
                    position: 'absolute',
                    left: col * 640,
                    width: 540,
                    height: ROW_H - 12,
                    display: 'flex',
                    alignItems: 'center',
                    padding: '0 22px',
                    fontFamily: mono,
                    fontSize: 33,
                    color: c.paper,
                    background: c.surface,
                    border: `2px solid ${interpolateColors(glow, [0, 1], [c.line, c.changed])}`,
                    borderRadius: 12,
                    boxShadow: glow ? `0 0 ${40 * glow}px ${c.changed}44` : 'none',
                    whiteSpace: 'pre',
                  }}
                >
                  {name}-<Hash value={hash} seed={`${name}${col}`} differs={differs} />.{ext}
                </div>
              ))}
              <div
                style={{
                  position: 'absolute',
                  left: 562,
                  width: 56,
                  height: ROW_H - 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: mono,
                  fontWeight: 700,
                  fontSize: 38,
                  color: changed ? c.changed : c.dim,
                  opacity: settle,
                }}
              >
                {changed ? '≠' : '='}
              </div>
            </div>
          );
        })}

        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          {pills.map((pill) => (
            <path
              key={pill.route}
              d={`M 1334 ${priceY - 6} C 1430 ${priceY - 6}, 1420 ${pill.y + 40}, 1510 ${pill.y + 40}`}
              fill="none"
              stroke={c.changed}
              strokeWidth={4}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - wire}
            />
          ))}
        </svg>
        {pills.map((pill, i) => {
          const p = pop(frame, MAP + 16 + i * 5);
          return (
            <div
              key={pill.route}
              style={{
                position: 'absolute',
                left: 1510,
                top: pill.y,
                fontFamily: mono,
                fontWeight: 700,
                fontSize: 40,
                color: c.ink,
                background: c.changed,
                padding: '14px 28px',
                borderRadius: 16,
                transform: `scale(${0.6 + 0.4 * p})`,
                transformOrigin: 'left center',
                opacity: Math.min(1, p * 1.5),
              }}
            >
              {pill.route}
            </div>
          );
        })}

        <div style={{ position: 'absolute', left: 150, bottom: 96, display: 'flex', gap: 22 }}>
          {steps.map((s, i) => {
            const on = ease(frame, s.at, s.at + 12);
            return (
              <div
                key={s.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  fontFamily: sans,
                  fontWeight: 600,
                  fontSize: 32,
                  padding: '14px 26px 14px 16px',
                  borderRadius: 999,
                  color: interpolateColors(on, [0, 1], [c.dim, c.paper]),
                  border: `2px solid ${interpolateColors(on, [0, 1], [c.line, c.ok])}`,
                  background: c.surface,
                }}
              >
                <span
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 42,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 24,
                    fontWeight: 700,
                    background: interpolateColors(on, [0, 1], [c.line, c.ok]),
                    color: c.ink,
                  }}
                >
                  {i + 1}
                </span>
                {s.label}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </Backdrop>
  );
};
