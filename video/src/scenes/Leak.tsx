import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { Reveal } from '../components/Caption';
import { PageTile, TILE_H, TILE_W } from '../components/PageTile';
import { ease, pop, rise, shake } from '../motion';
import { c, mono, display } from '../theme';

const ROUTES = ['/', '/about', '/checkout', '/shop', '/shop/cart'];
const GAP = 40;
const LEFT = (1920 - (ROUTES.length * TILE_W + (ROUTES.length - 1) * GAP)) / 2;
const TOP = 310;
const centerX = (i: number) => LEFT + i * (TILE_W + GAP) + TILE_W / 2;
const BOTTOM = TOP + TILE_H + 8;
const CHIP_Y = 800;

type Pt = [number, number];
const wires: { from: Pt; to: Pt; tone: string; hit: number }[] = [
  { from: [640, CHIP_Y], to: [centerX(2) - 40, BOTTOM], tone: c.ok, hit: 2 },
  { from: [1230, CHIP_Y], to: [centerX(2) + 40, BOTTOM], tone: c.ok, hit: 2 },
  { from: [1230, CHIP_Y], to: [centerX(3), BOTTOM], tone: c.bad, hit: 3 },
];
const curve = ({ from, to }: { from: Pt; to: Pt }) => {
  const midY = (from[1] + to[1]) / 2;
  return { c1: [from[0], midY] as Pt, c2: [to[0], midY] as Pt };
};
const pointOn = (w: { from: Pt; to: Pt }, t: number): Pt => {
  const { c1, c2 } = curve(w);
  const u = 1 - t;
  const at = (k: 0 | 1) => u * u * u * w.from[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * w.to[k];
  return [at(0), at(1)];
};

const DRAW = 44;
const PULSE = 66;
const LAND = 92;

/** The same change, seen from the pages: it reaches a page nobody mentioned. */
export const Leak: React.FC = () => {
  const frame = useCurrentFrame();
  const draw = ease(frame, DRAW, DRAW + 24, 0, 1, true);
  const travel = ease(frame, PULSE, LAND, 0, 1, true);
  const heat = ease(frame, LAND - 2, LAND + 14);
  const verdict = rise(frame, 132, 22);
  return (
    <Backdrop glow={c.bad}>
      <AbsoluteFill>
        <div
          style={{
            position: 'absolute',
            top: 96,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            gap: 22,
          }}
        >
          <Reveal text="Your diff shows files." at={4} style={{ color: c.muted }} />
          <Reveal text="Users see pages." at={26} />
        </div>

        {ROUTES.map((route, i) => {
          const p = pop(frame, 8 + i * 4);
          const hit = i === 2 || i === 3;
          const tone = i === 3 ? c.bad : c.ok;
          return (
            <div
              key={route}
              style={{
                position: 'absolute',
                left: LEFT + i * (TILE_W + GAP) + (i === 3 ? shake(frame, LAND, 14, 20) : 0),
                top: TOP + (1 - p) * 60,
                opacity: Math.min(1, p * 1.5) * (hit ? 1 : 1 - 0.45 * heat),
              }}
            >
              <PageTile
                route={route}
                heat={hit ? heat : 0}
                tone={tone}
                tag={i === 2 ? 'expected' : i === 3 ? 'not in the PR' : undefined}
                price={hit ? (frame < LAND ? '$49.990' : '$49.99') : undefined}
              />
            </div>
          );
        })}

        <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
          {wires.map((w, i) => {
            const { c1, c2 } = curve(w);
            const d = `M ${w.from[0]} ${w.from[1]} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${w.to[0]} ${w.to[1]}`;
            const [x, y] = pointOn(w, travel);
            const lit = heat;
            return (
              <g key={i}>
                <path
                  d={d}
                  fill="none"
                  stroke={c.line}
                  strokeWidth={4}
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - draw}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={w.tone}
                  strokeWidth={4}
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - travel}
                  opacity={0.35 + 0.65 * lit}
                />
                {travel > 0 && travel < 1 ? (
                  <circle cx={x} cy={y} r={11} fill={w.tone} style={{ filter: `drop-shadow(0 0 14px ${w.tone})` }} />
                ) : null}
              </g>
            );
          })}
        </svg>

        {[
          { x: 640, label: 'app/routes/checkout.jsx', at: 30 },
          { x: 1230, label: 'app/components/Price.jsx', at: 36 },
        ].map((chip) => {
          const p = pop(frame, chip.at);
          return (
            <div
              key={chip.label}
              style={{
                position: 'absolute',
                left: chip.x,
                top: CHIP_Y,
                transform: `translate(-50%, 0) scale(${0.7 + 0.3 * p})`,
                opacity: Math.min(1, p * 1.5),
                fontFamily: mono,
                fontSize: 27,
                color: c.paper,
                background: c.raised,
                border: `2px solid ${c.changed}`,
                borderRadius: 14,
                padding: '12px 22px',
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ color: c.changed }}>M </span>
              {chip.label}
            </div>
          );
        })}

        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 62,
            textAlign: 'center',
            fontFamily: display,
            fontWeight: 700,
            letterSpacing: -2,
            fontSize: 64,
            color: c.paper,
            opacity: verdict,
            transform: `translateY(${(1 - verdict) * 30}px)`,
          }}
        >
          Nobody looked at <span style={{ color: c.bad }}>/shop</span>.
        </div>
      </AbsoluteFill>
    </Backdrop>
  );
};
