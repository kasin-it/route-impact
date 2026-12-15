import React from 'react';
import { useCurrentFrame } from 'remotion';
import { ease, typed } from '../motion';
import { c, mono } from '../theme';

export type Seg = [text: string, color?: string, bold?: boolean];
export type TermLine =
  | { kind: 'cmd'; at: number; text: string; speed?: number; note?: string }
  | { kind: 'out'; at: number; segs: Seg[]; markAt?: number; markColor?: string };

export const LINE_H = 45;
const FONT = 27;

/** A terminal window that types commands and reveals output on a frame schedule. */
export const Terminal: React.FC<{ lines: TermLine[]; width: number; height: number; title?: string }> = ({
  lines,
  width,
  height,
  title = 'zsh',
}) => {
  const frame = useCurrentFrame();
  const lastCmd = [...lines].reverse().find((l) => l.kind === 'cmd' && l.at <= frame);
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 22,
        background: '#0D1211',
        border: `2px solid ${c.line}`,
        boxShadow: '0 70px 140px rgba(0,0,0,.6)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          height: 58,
          display: 'flex',
          alignItems: 'center',
          padding: '0 24px',
          gap: 11,
          background: c.raised,
          borderBottom: `2px solid ${c.line}`,
        }}
      >
        {['#FF5F57', '#FEBC2E', '#28C840'].map((dot) => (
          <span key={dot} style={{ width: 16, height: 16, borderRadius: 16, background: dot }} />
        ))}
        <span style={{ flex: 1, textAlign: 'center', fontFamily: mono, fontSize: 22, color: c.muted, marginRight: 70 }}>
          {title}
        </span>
      </div>
      <div
        style={{
          padding: '26px 34px',
          fontFamily: mono,
          fontSize: FONT,
          lineHeight: `${LINE_H}px`,
          color: c.paper,
          whiteSpace: 'pre',
        }}
      >
        {lines.map((line, i) => {
          if (frame < line.at) return null;
          if (line.kind === 'cmd') {
            const speed = line.speed ?? 1;
            const text = typed(line.text, frame, line.at + 4, speed);
            const typing = text.length < line.text.length;
            const active = line === lastCmd;
            const blink = typing || Math.floor(frame / 15) % 2 === 0;
            return (
              <div key={i} style={{ height: LINE_H }}>
                <span style={{ color: c.ok }}>❯ </span>
                {text}
                {active && blink ? (
                  <span
                    style={{
                      display: 'inline-block',
                      width: 15,
                      height: 31,
                      background: c.paper,
                      verticalAlign: '-5px',
                      marginLeft: 2,
                    }}
                  />
                ) : null}
                {!typing && line.note ? (
                  <span style={{ color: c.dim }}>
                    {'  '}
                    {line.note}
                  </span>
                ) : null}
              </div>
            );
          }
          const p = ease(frame, line.at, line.at + 8);
          return (
            <div
              key={i}
              style={{ height: LINE_H, opacity: p, transform: `translateY(${(1 - p) * 10}px)`, position: 'relative' }}
            >
              {line.markAt !== undefined && frame >= line.markAt ? (
                <span
                  style={{
                    position: 'absolute',
                    left: -14,
                    top: 2,
                    bottom: 2,
                    width: `calc(${ease(frame, line.markAt, line.markAt + 16) * 100}% + 28px)`,
                    background: `${line.markColor ?? c.bad}2e`,
                    borderLeft: `5px solid ${line.markColor ?? c.bad}`,
                    borderRadius: 6,
                  }}
                />
              ) : null}
              {line.segs.map(([text, color, bold], j) => (
                <span key={j} style={{ color: color ?? c.paper, fontWeight: bold ? 700 : 400, position: 'relative' }}>
                  {text}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};
