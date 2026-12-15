import { loadFont } from '@remotion/google-fonts/IBMPlexMono';
import React from 'react';
import { AbsoluteFill, interpolateColors, useCurrentFrame } from 'remotion';
import { ease } from '../motion';
import { Lines, type TermTheme } from './Lines';
import { COLS, ROWS, SESSION } from './script';

const plex = loadFont('normal', { weights: ['400', '500', '700'], subsets: ['latin'] }).fontFamily;

// Identity: a technical drawing. Blueprint blue, hairlines, dimension marks,
// a title block, and a route map along the bottom that lights up with the result.
const b = {
  bg: '#0F2F7A',
  deep: '#0B2460',
  line: '#DCE8FF',
  soft: '#8FB0F2',
  faint: '#5E82CC',
  cyan: '#7CF0FF',
  orange: '#FF9A3D',
  yellow: '#FFE27A',
};

const theme: TermTheme = {
  font: plex,
  fontSize: 23,
  lineHeight: 35,
  roles: {
    fg: { color: b.line },
    dim: { color: b.faint },
    muted: { color: b.soft },
    changed: { color: b.yellow, fontWeight: 700 },
    bad: { color: b.orange, fontWeight: 700 },
    ok: { color: b.cyan, fontWeight: 700 },
    comment: { color: b.soft, fontStyle: 'italic' },
  },
  prompt: '▸ ',
  promptStyle: { color: b.cyan },
  spinner: ['◐', '◓', '◑', '◒'],
  cursor: { background: b.line },
  // A drafting bracket under the line instead of a filled bar.
  mark: (role, p) => ({
    left: 0,
    width: `${p * 100}%`,
    top: 'auto',
    bottom: 1,
    height: 7,
    borderBottom: `2px solid ${role === 'bad' ? b.orange : b.cyan}`,
    borderLeft: `2px solid ${role === 'bad' ? b.orange : b.cyan}`,
    borderRight: `2px solid ${role === 'bad' ? b.orange : b.cyan}`,
  }),
};

const ROUTES = ['/', '/about', '/checkout', '/shop', '/shop/cart'];

/** The route map: one node per page, wired in a row. */
const RouteMap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fail, pass } = SESSION.marks;
  const clear = SESSION.clears[0] ?? 0;
  const failing = frame >= fail + 8 && frame < clear;
  const passing = frame >= pass + 8;
  const heat = failing ? ease(frame, fail + 8, fail + 22) : passing ? ease(frame, pass + 8, pass + 22) : 0;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        fontFamily: plex,
        fontSize: 21,
        color: b.soft,
        height: 62,
        borderTop: `2px solid ${b.line}`,
        padding: '0 26px',
      }}
    >
      <span style={{ letterSpacing: 3, fontSize: 17, marginRight: 26, color: b.soft }}>ROUTE MAP</span>
      {ROUTES.map((route, i) => {
        const expected = route === '/checkout' && (failing || passing);
        const leak = route === '/shop' && failing;
        const tone = leak ? b.orange : b.cyan;
        const on = expected || leak ? heat : 0;
        const blink = leak && Math.floor(frame / 9) % 2 === 0 ? 0.35 : 1;
        return (
          <React.Fragment key={route}>
            {i > 0 ? <span style={{ flex: 1, height: 2, background: b.faint, margin: '0 14px' }} /> : null}
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: interpolateColors(on, [0, 1], [b.soft, tone]),
                fontWeight: on ? 700 : 400,
                opacity: blink,
              }}
            >
              <span
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 18,
                  border: `2px solid ${interpolateColors(on, [0, 1], [b.soft, tone])}`,
                  background: interpolateColors(on, [0, 1], [b.bg, tone]),
                  boxShadow: on ? `0 0 ${18 * on}px ${tone}` : 'none',
                }}
              />
              {route}
              {on ? (
                <span style={{ fontSize: 16, letterSpacing: 2, opacity: on }}>{leak ? 'UNEXPECTED' : 'EXPECTED'}</span>
              ) : null}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const Tick: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <span style={{ position: 'absolute', width: 26, height: 26, ...style }} />
);

export const HeaderBlueprint: React.FC = () => {
  const frame = useCurrentFrame();
  const draw = ease(frame, 0, 26, 0, 1, true);
  const edge = `2px solid ${b.line}`;
  return (
    <AbsoluteFill style={{ backgroundColor: b.bg }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${b.line}14 1px, transparent 1px), linear-gradient(90deg, ${b.line}14 1px, transparent 1px), linear-gradient(${b.line}26 1px, transparent 1px), linear-gradient(90deg, ${b.line}26 1px, transparent 1px)`,
          backgroundSize: '25px 25px, 25px 25px, 125px 125px, 125px 125px',
        }}
      />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 50%, ${b.deep} 100%)` }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'relative' }}>
          {/* dimension marks */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: -40,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              fontFamily: plex,
              fontSize: 17,
              letterSpacing: 3,
              color: b.soft,
              opacity: draw,
            }}
          >
            <span style={{ flex: 1, height: 1, background: b.soft }} />
            {COLS} COLS
            <span style={{ flex: 1, height: 1, background: b.soft }} />
          </div>
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: -44,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
              fontFamily: plex,
              fontSize: 17,
              letterSpacing: 3,
              color: b.soft,
              opacity: draw,
            }}
          >
            <span style={{ flex: 1, width: 1, background: b.soft }} />
            <span style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{ROWS} ROWS</span>
            <span style={{ flex: 1, width: 1, background: b.soft }} />
          </div>
          <Tick style={{ left: -12, top: -12, borderLeft: edge, borderTop: edge }} />
          <Tick style={{ right: -12, top: -12, borderRight: edge, borderTop: edge }} />
          <Tick style={{ left: -12, bottom: -12, borderLeft: edge, borderBottom: edge }} />
          <Tick style={{ right: -12, bottom: -12, borderRight: edge, borderBottom: edge }} />

          <div style={{ border: edge, background: `${b.deep}cc` }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                borderBottom: edge,
                fontFamily: plex,
                fontSize: 18,
                letterSpacing: 3,
                color: b.soft,
                height: 50,
              }}
            >
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 24px',
                  color: b.bg,
                  background: b.line,
                  fontWeight: 700,
                  fontSize: 21,
                  letterSpacing: 2,
                }}
              >
                ROUTE-IMPACT
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 24px',
                  borderRight: `1px solid ${b.faint}`,
                }}
              >
                DWG · VERIFY
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 24px',
                  borderRight: `1px solid ${b.faint}`,
                }}
              >
                PROJECT · SHOP-APP
              </span>
              <span style={{ flex: 1 }} />
              <span
                style={{ display: 'flex', alignItems: 'center', padding: '0 24px', borderLeft: `1px solid ${b.faint}` }}
              >
                SCALE 1:1
              </span>
              <span
                style={{ display: 'flex', alignItems: 'center', padding: '0 24px', borderLeft: `1px solid ${b.faint}` }}
              >
                SHEET 1 / 1
              </span>
            </div>
            <div style={{ padding: '22px 34px 20px' }}>
              <Lines theme={theme} />
            </div>
            <RouteMap />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
