import React from 'react';
import { AbsoluteFill, interpolateColors, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { Kicker, Reveal } from '../components/Caption';
import { ease, pop, rise } from '../motion';
import { c, mono, sans } from '../theme';

const TESTS: [string, string, boolean][] = [
  ['pay with a saved card', '/checkout', true],
  ['apply a coupon', '/checkout', true],
  ['filter the shop', '/shop', true],
  ['edit cart quantity', '/shop/cart', false],
  ['read the about page', '/about', false],
  ['open a dashboard', '/dashboard/42', false],
  ['land on the home page', '/', false],
];
const ROW_H = 88;
const TOP = 330;
const SCAN = 52;
const SCAN_END = 104;

/** The e2e integration: tests are picked by the pages they visit. */
export const Tests: React.FC = () => {
  const frame = useCurrentFrame();
  const scan = ease(frame, SCAN, SCAN_END, 0, 1, true);
  const scanY = TOP - 10 + scan * (TESTS.length * ROW_H + 10);
  const decided = TESTS.filter((_, i) => scanY > TOP + i * ROW_H + ROW_H / 2);
  const running = decided.filter((t) => t[2]).length;
  const tally = pop(frame, SCAN_END + 4);
  return (
    <Backdrop>
      <AbsoluteFill>
        <div style={{ position: 'absolute', top: 84, left: 150 }}>
          <Kicker at={4}>Works with e2e agent tests</Kicker>
          <Reveal text="Run only the tests that visit changed pages." at={10} style={{ marginTop: 14, fontSize: 64 }} />
        </div>

        <div style={{ position: 'absolute', left: 150, top: TOP }}>
          <div
            style={{ fontFamily: sans, fontWeight: 600, fontSize: 28, color: c.muted, opacity: rise(frame, 22, 18) }}
          >
            changed pages
          </div>
          {['/checkout', '/shop'].map((route, i) => {
            const p = pop(frame, 28 + i * 5);
            return (
              <div
                key={route}
                style={{
                  marginTop: 20,
                  width: 'fit-content',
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
                {route}
              </div>
            );
          })}
          <div
            style={{ marginTop: 70, fontFamily: sans, fontSize: 30, color: c.muted, opacity: tally, lineHeight: 1.2 }}
          >
            <span
              style={{
                fontFamily: mono,
                fontWeight: 700,
                fontSize: 150,
                color: c.ok,
                letterSpacing: -6,
                lineHeight: 1,
              }}
            >
              {running}
              <span style={{ color: c.dim }}>/{TESTS.length}</span>
            </span>
            <br />
            tests to run
          </div>
        </div>

        {TESTS.map(([name, route, run], i) => {
          const p = rise(frame, 30 + i * 3, 20);
          const y = TOP + i * ROW_H;
          const d = ease(scanY, y + ROW_H / 2, y + ROW_H / 2 + 24);
          const tone = run ? c.ok : c.dim;
          return (
            <div
              key={name}
              style={{
                position: 'absolute',
                left: 640,
                top: y,
                width: 1130,
                height: ROW_H - 12,
                display: 'flex',
                alignItems: 'center',
                padding: '0 26px',
                gap: 20,
                borderRadius: 14,
                background: c.surface,
                border: `2px solid ${interpolateColors(d, [0, 1], [c.line, run ? c.ok : c.line])}`,
                opacity: p * (run ? 1 : 1 - 0.6 * d),
                transform: `translateX(${(1 - p) * 40}px)`,
              }}
            >
              <span style={{ fontFamily: sans, fontWeight: 500, fontSize: 36, color: c.paper, flex: 1 }}>{name}</span>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: 30,
                  color: interpolateColors(d, [0, 1], [c.muted, run ? c.changed : c.muted]),
                }}
              >
                {route}
              </span>
              <span
                style={{
                  width: 104,
                  textAlign: 'center',
                  fontFamily: sans,
                  fontWeight: 700,
                  fontSize: 24,
                  padding: '6px 0',
                  borderRadius: 999,
                  color: run ? c.ink : c.muted,
                  background: run ? tone : 'transparent',
                  border: `2px solid ${tone}`,
                  opacity: d,
                }}
              >
                {run ? 'RUN' : 'skip'}
              </span>
            </div>
          );
        })}

        <div
          style={{
            position: 'absolute',
            left: 620,
            width: 1170,
            top: scanY,
            height: 4,
            borderRadius: 4,
            background: c.ok,
            boxShadow: `0 0 30px ${c.ok}`,
            opacity: scan > 0 && scan < 1 ? 1 : 0,
          }}
        />
      </AbsoluteFill>
    </Backdrop>
  );
};
