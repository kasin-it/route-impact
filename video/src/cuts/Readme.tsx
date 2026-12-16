import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ease } from '../motion';
import { acid, center, code, Mark, row, Stage, zoom } from './shared';

export const coral = '#ff927d';
export const white = '#f6f9f6';
export const muted = '#a4afbc';
const undo = 192;
const apply = 263;
const rerun = 330;

export function Canvas({ children }: { children: React.ReactNode }) {
  return (
    <Stage bg="#090c10" color={white}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 38% 38%, #202c29, #0d1113 52%, #07090b)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(#9ba5a51f 1.4px,transparent 1.6px) 0 0/36px 36px' }} />
      {children}
    </Stage>
  );
}

export function Heading({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        ...row,
        position: 'absolute',
        top: 54,
        gap: 26,
        fontSize: 73,
        fontWeight: 600,
        letterSpacing: '-.056em',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </div>
  );
}

export function Command({ again }: { again: number }) {
  const f = useCurrentFrame();
  const pulse = (start: number) => zoom(f, start, 10) - zoom(f, start + 35, 18);
  const lit = pulse(12) + pulse(again);
  return (
    <div
      style={{
        ...code,
        ...center,
        position: 'absolute',
        top: 625,
        width: 1436,
        height: 115,
        borderRadius: 24,
        fontSize: 43,
        background: '#171e21',
        border: '2px solid #ffffff22',
      }}
    >
      <span style={{ color: acid }}>$&nbsp;</span>npx route-impact verify --base main&nbsp;
      <span
        style={{
          color: acid,
          background: 'rgba(203,250,103,' + lit * 0.13 + ')',
          borderRadius: 8,
          boxShadow: '0 0 0 7px rgba(203,250,103,' + lit * 0.13 + ')',
        }}
      >
        --expect /checkout
      </span>
    </div>
  );
}

type Cue = readonly [frame: number, label: string, text: string, color: string];

export function Feedback({ steps }: { steps: readonly Cue[] }) {
  const f = useCurrentFrame();
  const [start, label, text, color] = steps.reduce((current, step) => (step[0] <= f ? step : current));
  const show = start === 0 ? 1 : ease(f, start, start + 10);
  return (
    <div
      style={{
        ...row,
        position: 'absolute',
        bottom: 42,
        gap: 25,
        opacity: show,
        transform: `translateY(${12 * (1 - show)}px)`,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          background: color + '1a',
          color,
          padding: '7px 25px',
          fontSize: 39,
          borderRadius: 40,
          fontWeight: 600,
        }}
      >
        {label}
      </span>
      <span style={{ color, fontSize: 49, letterSpacing: '-.04em' }}>{text}</span>
    </div>
  );
}

function PriceDiff() {
  const f = useCurrentFrame();
  const move = zoom(f, 37, 19);
  const restored = zoom(f, undo - 10, 20);
  const fixed = zoom(f, apply - 10, 20);
  const local = fixed >= 0.5;
  return (
    <div
      style={{
        ...code,
        position: 'absolute',
        left: 570 - 488 * move,
        top: 242,
        width: 460,
        border: '2px solid #ffffff36',
        borderRadius: 28,
        overflow: 'hidden',
        background: '#1b2426',
        fontSize: 49,
      }}
    >
      <div style={{ ...row, gap: 23, height: 110, paddingLeft: 32, fontSize: local ? 43 : 52 }}>
        <Mark size={54} at={-30} />
        <span style={{ opacity: Math.abs(1 - 2 * fixed) }}>{local ? 'checkout.js' : 'price.js'}</span>
      </div>
      <div style={{ position: 'relative', height: 188, background: '#11181b' }}>
        <div style={{ opacity: 1 - restored }}>
          {[3, 2].map((digit, i) => (
            <div
              key={digit}
              style={{
                ...row,
                paddingLeft: 40,
                height: 94,
                background: i ? '#203226' : '#312123',
                color: i ? acid : coral,
              }}
            >
              <span style={{ width: 58 }}>{i ? '+' : '−'}</span>.toFixed({digit})
            </div>
          ))}
        </div>
        <AbsoluteFill style={{ ...center, gap: 10, opacity: restored * Math.abs(1 - 2 * fixed) }}>
          <div style={{ color: local ? acid : white }}>.toFixed({local ? 2 : 3})</div>
          <div style={{ color: muted, fontSize: 35 }}>{local ? 'Checkout only' : 'Restored'}</div>
        </AbsoluteFill>
      </div>
    </div>
  );
}

function Branch({ checkout }: { checkout: boolean }) {
  const f = useCurrentFrame();
  const start = checkout ? 52 : 84;
  const draw = zoom(f, start, 17) - zoom(f, undo - 11, 19) + (checkout ? zoom(f, apply - 4, 17) : 0);
  const reveal = ease(f, start + 10, start + 26);
  const restored = f >= undo && (!checkout || f < apply);
  const color = restored ? muted : checkout ? acid : coral;
  const y = checkout ? 292 : 494;
  const fade = (at: number) => Math.abs(1 - 2 * zoom(f, at - 8, 16));
  return (
    <>
      <svg width="1600" height="800" style={{ position: 'absolute', top: 0 }}>
        <path
          d={`M541 393 C658 393 626 ${y} 742 ${y}`}
          stroke={color}
          strokeWidth="6"
          fill="none"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - draw}
        />
      </svg>
      <div
        style={{
          ...row,
          position: 'absolute',
          left: 742 + 32 * (1 - reveal),
          top: y - 70,
          height: 140,
          opacity: reveal,
          gap: 37,
        }}
      >
        <div
          style={{
            ...center,
            ...code,
            width: 415,
            height: 140,
            background: color + '0e',
            color,
            border: '2px solid ' + color + '80',
            borderRadius: 26,
            fontSize: 60,
          }}
        >
          {checkout ? '/checkout' : '/shop'}
        </div>
        <div
          style={{
            ...row,
            color,
            gap: 14,
            fontSize: 49,
            letterSpacing: '-.045em',
            opacity: ease(f, start + 20, start + 33) * fade(undo) * (checkout ? fade(apply) : 1),
          }}
        >
          <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
            <circle cx="23" cy="23" r="21" stroke={color} strokeWidth="3" />
            <path
              d={restored ? 'M13 23h20' : checkout ? 'M12 23l8 8 14-16' : 'M16 16l14 14m0-14L16 30'}
              stroke={color}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {restored ? 'Unchanged' : checkout ? 'Expected' : 'Unexpected'}
        </div>
      </div>
    </>
  );
}

// The expectation stays visible even when the agent undoes its first edit.
export const Readme: React.FC = () => (
  <Canvas>
    <Heading>
      <span
        style={{
          background: acid,
          color: '#111714',
          fontSize: 39,
          letterSpacing: '-.025em',
          padding: '9px 26px',
          borderRadius: 50,
        }}
      >
        You
      </span>
      Fix price formatting on /checkout only.
    </Heading>
    <Branch checkout />
    <Branch checkout={false} />
    <PriceDiff />
    <Command again={rerun} />
    <Feedback
      steps={[
        [0, 'Agent', 'I edited price.js. Let’s check which pages changed.', white],
        [103, 'Failed', '/shop also loads price.js. Both pages changed.', coral],
        [undo - 15, 'Agent', 'I’ll undo my change to the shared formatter.', white],
        [apply - 17, 'Agent', 'I’ll apply the fix in checkout.js instead.', white],
        [rerun - 11, 'Agent', 'Running the same check again…', white],
        [377, 'Passed', 'Only /checkout changed. /shop stayed the same.', acid],
      ]}
    />
  </Canvas>
);
