import React from 'react';
import { AbsoluteFill, Html5Audio, staticFile, useCurrentFrame } from 'remotion';
import { ease } from '../motion';
import { sans, mono } from '../theme';

export const ink = '#111214',
  paper = '#f6f4eb',
  acid = '#cbfa67',
  blue = '#203feb',
  red = '#fc5231';
export const center: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
export const row: React.CSSProperties = { display: 'flex', alignItems: 'center' };
export const code: React.CSSProperties = { fontFamily: mono, letterSpacing: '-.045em' };
export const progress = (f: number, start: number, len: number) => Math.max(0, Math.min(1, (f - start) / len));
export const zoom = (f: number, at: number, duration = 15) => ease(f, at, at + duration, 0, 1, true);

export function Stage({
  name,
  bg,
  color,
  children,
}: {
  name?: string;
  bg: string;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <AbsoluteFill style={{ ...center, fontFamily: sans, background: bg, color, overflow: 'hidden', fontWeight: 500 }}>
      {name && <Html5Audio src={staticFile('score/' + name + '.wav')} />}
      {children}
    </AbsoluteFill>
  );
}

export function Rise({ at, children, style }: { at: number; children: React.ReactNode; style?: React.CSSProperties }) {
  const frame = useCurrentFrame();
  const p = ease(frame, at, at + 18);
  return (
    <div style={{ overflow: 'hidden', paddingBottom: '.1em', marginBottom: '-.1em', ...style }}>
      <div style={{ transform: 'translateY(' + (1 - p) * 118 + '%)' }}>{children}</div>
    </div>
  );
}

// Three terminals on a single trace. The same geometry becomes the full-frame route diagram.
export function Mark({ size = 106, accent = acid, at = 0 }: { size?: number; accent?: string; at?: number }) {
  const f = useCurrentFrame();
  const p = ease(f, at, at + 19);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" style={{ flexShrink: 0 }}>
      <g stroke={accent} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round">
        <path
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - p}
          d="M12 50 H37 C55 50 49 19 68 19 H85 M37 50 C55 50 49 81 68 81 H85"
        />
      </g>
      {[
        [13, 50],
        [84, 19],
        [84, 81],
      ].map(([x, y], i) => (
        <circle key={y} cx={x} cy={y} r={13 * ease(f, at + i * 4, at + i * 4 + 10)} fill={accent} />
      ))}
    </svg>
  );
}

export function Signoff({
  at,
  color,
  accent,
  line,
  command,
}: {
  at: number;
  color: string;
  accent: string;
  line: string;
  command: string;
}) {
  const f = useCurrentFrame();
  const p = ease(f, at, at + 22);
  return (
    <AbsoluteFill
      style={{ ...center, color, transform: 'scale(' + (1.075 - 0.075 * p + 0.018 * progress(f, at, 110)) + ')' }}
    >
      <div style={{ ...row, gap: 34, fontSize: 156, letterSpacing: '-.082em', lineHeight: 1.16, fontWeight: 600 }}>
        <Mark size={148} accent={accent} at={at} />
        <Rise at={at + 1}>route-impact</Rise>
      </div>
      <Rise at={at + 9} style={{ fontSize: 52, letterSpacing: '-.05em', marginTop: 30 }}>
        {line}
      </Rise>
      <div
        style={{
          ...row,
          ...code,
          fontSize: 34,
          gap: 23,
          marginTop: 92,
          opacity: ease(f, at + 14, at + 27),
          transform: 'translateY(' + (1 - ease(f, at + 14, at + 30)) * 28 + 'px)',
        }}
      >
        <span style={{ color: accent, fontWeight: 700 }}>$</span>
        {command}
        <span style={{ background: accent, width: 17, height: 38, opacity: Math.sin(f * 0.18) > -0.3 ? 1 : 0 }} />
      </div>
    </AbsoluteFill>
  );
}
