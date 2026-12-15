import React from 'react';
import { interpolateColors, useCurrentFrame } from 'remotion';
import { ease } from '../motion';
import { c, display, mono, sans } from '../theme';
import { SESSION } from './script';

// What the viewer does, in order. Each step starts at a mark in the script.
const STEPS: { from: string; title: string; detail: string }[] = [
  { from: 'diff', title: 'Open a pull request', detail: 'It should only change /checkout.' },
  { from: 'build', title: 'Build your branch', detail: 'Keep a build of main next to it.' },
  { from: 'verify', title: 'Compare the builds', detail: 'Name the pages you meant to change.' },
  { from: 'fix', title: 'Fix it, build again', detail: 'Move the shared change to its own PR.' },
  { from: 'again', title: 'Run the same check', detail: 'Same command, new build.' },
];

const ROW = 90;
const OPEN = 158;

/** The steps as a list beside the terminal: done, current, still to come. */
export const Sidebar: React.FC = () => {
  const frame = useCurrentFrame();
  const starts = STEPS.map((s) => SESSION.marks[s.from] ?? 0);
  return (
    <div style={{ width: 400 }}>
      <div
        style={{ fontFamily: mono, fontWeight: 700, fontSize: 30, letterSpacing: -1, color: c.paper, marginBottom: 44 }}
      >
        route<span style={{ color: c.ok }}>-</span>impact
      </div>
      {STEPS.map((step, i) => {
        const start = starts[i]!;
        const end = starts[i + 1] ?? Infinity;
        // 0 = to come, 1 = current, and `done` once the next step starts.
        const on = ease(frame, start, start + 12);
        const done = Number.isFinite(end) ? ease(frame, end, end + 12) : 0;
        const open = on * (1 - done);
        const last = i === STEPS.length - 1;
        const ring = interpolateColors(on, [0, 1], [c.line, c.ok]);
        return (
          <div key={step.from} style={{ position: 'relative', height: ROW + (OPEN - ROW) * open, paddingLeft: 66 }}>
            {!last ? (
              <span
                style={{
                  position: 'absolute',
                  left: 21,
                  top: 46,
                  bottom: -2,
                  width: 3,
                  borderRadius: 3,
                  background: interpolateColors(done, [0, 1], [c.line, c.ok]),
                }}
              />
            ) : null}
            <span
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 44,
                height: 44,
                borderRadius: 44,
                boxSizing: 'border-box',
                border: `3px solid ${ring}`,
                background: interpolateColors(open, [0, 1], [c.ink, c.ok]),
                color: interpolateColors(open, [0, 1], [done > 0.5 ? c.ok : c.dim, c.ink]),
                fontFamily: mono,
                fontWeight: 700,
                fontSize: 22,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {done > 0.5 ? '✓' : i + 1}
            </span>
            <div
              style={{
                fontFamily: display,
                fontWeight: 700,
                fontSize: 33,
                letterSpacing: -1.1,
                lineHeight: '44px',
                whiteSpace: 'nowrap',
                color: interpolateColors(open, [0, 1], [on > 0.5 ? c.muted : c.dim, c.paper]),
              }}
            >
              {step.title}
            </div>
            <div
              style={{
                fontFamily: sans,
                fontSize: 25,
                lineHeight: 1.3,
                color: c.muted,
                marginTop: 4,
                opacity: open,
                transform: `translateY(${(1 - open) * -8}px)`,
              }}
            >
              {step.detail}
            </div>
          </div>
        );
      })}
    </div>
  );
};

type Part = string | { code: string; tone?: 'ok' | 'bad' };

// While the terminal is full screen the sidebar is away, so the result gets one line of its own.
const RESULTS: { from: string; until: string | null; parts: Part[] }[] = [
  { from: 'result', until: 'fail', parts: ['It lists every page whose output changed, and why.'] },
  {
    from: 'fail',
    until: 'fix',
    parts: [{ code: '/shop', tone: 'bad' }, ' changed too. It shares the Price component.'],
  },
  { from: 'pass', until: null, parts: ['Only ', { code: '/checkout', tone: 'ok' }, ' changed. Safe to merge.'] },
];

/** One line under the full-screen output saying what the result means. */
export const ResultCaption: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      {RESULTS.map((r) => {
        const start = (SESSION.marks[r.from] ?? 0) + 6;
        const end = r.until ? (SESSION.marks[r.until] ?? SESSION.total) : SESSION.total + 30;
        if (frame < start || frame >= end) return null;
        const enter = ease(frame, start, start + 12);
        const leave = r.until ? ease(frame, end - 7, end) : 0;
        return (
          <div
            key={r.from}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 44,
              textAlign: 'center',
              fontFamily: display,
              fontWeight: 500,
              fontSize: 42,
              letterSpacing: -0.8,
              color: c.paper,
              whiteSpace: 'nowrap',
              opacity: enter * (1 - leave),
              transform: `translateY(${(1 - enter) * 18}px)`,
            }}
          >
            {r.parts.map((part, j) =>
              typeof part === 'string' ? (
                <React.Fragment key={j}>{part}</React.Fragment>
              ) : (
                <span
                  key={j}
                  style={{
                    fontFamily: mono,
                    fontWeight: 700,
                    fontSize: 31,
                    letterSpacing: 0,
                    color: part.tone === 'bad' ? c.bad : c.ok,
                    background: c.raised,
                    border: `2px solid ${c.line}`,
                    borderRadius: 10,
                    padding: '2px 12px 4px',
                    verticalAlign: '3px',
                  }}
                >
                  {part.code}
                </span>
              ),
            )}
          </div>
        );
      })}
    </>
  );
};
