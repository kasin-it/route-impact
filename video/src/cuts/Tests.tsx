import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ease, pop } from '../motion';
import { acid, blue, center, code, ink, progress, Rise, row, Signoff, Stage, zoom } from './shared';

const ice = '#eff2fa';
function Dot({ pass, scale = 1 }: { pass: boolean; scale?: number }) {
  return (
    <svg width={69} height={69} viewBox="0 0 70 70" style={{ transform: 'scale(' + scale + ')' }}>
      <circle cx="35" cy="35" r="34" fill={pass ? acid : '#dce3f2'} />
      <path
        d={pass ? 'M19 36L31 48L52 23' : 'M22 35H48'}
        fill="none"
        stroke={pass ? ink : '#5c6780'}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Mosaic() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ ...center }}>
      <div
        style={{
          position: 'absolute',
          display: 'grid',
          gridTemplateColumns: 'repeat(16, 104px)',
          gap: 10,
          transform: 'rotate(-7deg) scale(' + (1.02 + 0.06 * progress(f, 0, 90)) + ')',
        }}
      >
        {Array.from({ length: 192 }, (_, n) => {
          const x = (n % 16) - 7.5,
            y = Math.floor(n / 16) - 5.5;
          const r = Math.hypot(x, y * 1.3);
          const a = zoom(f, r * 3.4 - 5, 21),
            b = zoom(f, 63 + (9 - r) * 2, 14);
          const bright = n % 7 === 1 || n % 11 === 5;
          return (
            <div
              key={n}
              style={{
                ...center,
                width: 104,
                height: 104,
                borderRadius: 22,
                background: bright ? acid : '#526cf7',
                transform: 'perspective(350px) rotateY(' + (90 * (1 - a) + 90 * b) + 'deg) scale(' + (1 - b) + ')',
                opacity: Math.min(1, Math.max(0, Math.hypot(x * 0.82, y * 1.5) - 4)),
              }}
            >
              <svg width={60} height={60} viewBox="0 0 60 60">
                <path
                  d={n % 4 ? 'M11 30L23 43L49 16' : 'M15 30H45'}
                  stroke={bright ? blue : '#92a4ff'}
                  fill="none"
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          );
        })}
      </div>
      <div
        style={{
          fontWeight: 600,
          textAlign: 'center',
          letterSpacing: '-.075em',
          fontSize: 119,
          lineHeight: 1.04,
          position: 'relative',
          transform: 'scale(' + (1 + 0.036 * progress(f, 0, 75) - 0.16 * zoom(f, 76, 14)) + ')',
          opacity: 1 - zoom(f, 78, 12),
        }}
      >
        <div>Which tests</div>
        <Rise at={5}>should run?</Rise>
        <Rise at={12} style={{ ...code, fontSize: 51, marginTop: 36, color: acid }}>
          Playwright + e2e
        </Rise>
      </div>
    </AbsoluteFill>
  );
}
function Lane({ index }: { index: number }) {
  const f = useCurrentFrame(),
    names = ['checkout', 'shop', 'about'];
  const start = 95 + index * 9,
    active = index < 2,
    appear = ease(f, start, start + 20);
  const pulse = zoom(f, 195 + index * 15, 14),
    fine = active ? pulse : 0;
  const passed = active ? ease(f, 320 + index * 13, 329 + index * 13) : 0;
  const state =
    f >= 300 && active ? (passed ? 'Passed' : 'Running') : f >= 195 + index * 15 ? (active ? 'Run' : 'Skip') : '';
  const x = zoom(f, 108 + index * 10, 19);
  const leave = zoom(f, 372 + index * 3, 12);
  const bg = fine ? blue : 'white';
  return (
    <div
      style={{
        ...row,
        background: bg,
        borderRadius: 27,
        width: 1360,
        height: 141,
        padding: '0 47px',
        boxShadow: '0 9px 3px #16276a08,0 2px 2px #16276a14',
        color: fine ? 'white' : ink,
        opacity: appear * (1 - leave) * (active ? 1 : 1 - pulse * 0.32),
        transform:
          'translateX(' +
          ((1 - appear) * 280 - leave * 440) +
          'px) scale(' +
          (1 + 0.02 * Math.sin(fine * Math.PI)) +
          ')',
      }}
    >
      <div style={{ ...code, fontSize: 30, width: 89, color: fine ? '#bfccff' : '#636d87' }}>0{index + 1}</div>
      <div style={{ fontSize: 52, letterSpacing: '-.06em', width: 326, textTransform: 'capitalize' }}>
        {names[index]}
      </div>
      <svg width={162} height={60} viewBox="0 0 162 60" fill="none">
        <path
          d="M7 30H150M135 15L150 30L135 45"
          stroke={fine ? acid : blue}
          strokeWidth={4}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - x}
        />
      </svg>
      <div
        style={{
          ...code,
          fontSize: 48,
          paddingLeft: 57,
          flex: 1,
          opacity: x,
          transform: 'translateX(' + (-15 + 15 * x) + 'px)',
        }}
      >
        /{names[index]}
      </div>
      <div style={{ ...row, gap: 23, opacity: pulse, fontSize: 43, letterSpacing: '-.055em' }}>
        {state}
        {passed || !active ? (
          <Dot pass={active} scale={active ? pop(f, 320 + 13 * index) : 1} />
        ) : (
          <svg
            width={69}
            height={69}
            viewBox="0 0 70 70"
            style={{ transform: 'rotate(' + (f >= 300 ? f * 14 : 0) + 'deg)' }}
          >
            <circle
              cx={35}
              cy={35}
              r={31}
              stroke={acid}
              strokeWidth={5}
              fill="none"
              strokeDasharray={f >= 300 ? '118 78' : 'none'}
            />
            <path d="M27 21L49 35L27 49Z" fill={acid} />
          </svg>
        )}
      </div>
    </div>
  );
}
function Console() {
  const f = useCurrentFrame();
  const [start, headline, sub] =
    f < 180
      ? [90, 'Map tests to pages.', 'npx route-impact playwright index']
      : f < 300
        ? [180, 'Shared pricing code changed.', 'npx route-impact diff --base main']
        : [300, 'Run the two affected tests.', 'npx route-impact playwright run'];
  return (
    <AbsoluteFill
      style={{
        ...center,
        color: ink,
        transform: 'scale(' + (0.955 + 0.045 * ease(f, 90, 118) + 0.02 * progress(f, 180, 380)) + ')',
      }}
    >
      <div style={{ fontSize: 89, lineHeight: 1.17, fontWeight: 600, letterSpacing: '-.071em', marginBottom: 36 }}>
        <Rise key={start} at={start}>
          {headline}
        </Rise>
      </div>
      <div style={{ ...code, ...row, color: blue, fontSize: 38, marginBottom: 71 }}>
        <b style={{ marginRight: 22 }}>$</b>
        {sub}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
        {[0, 1, 2].map((n) => (
          <Lane index={n} key={n} />
        ))}
      </div>
    </AbsoluteFill>
  );
}
// The two sample suites have different numbers of tests that only visit /about.
const runners = [
  { name: 'Playwright', command: 'playwright', skipped: 1 },
  { name: 'e2e', command: 'e2e', skipped: 2 },
];

export function RunnerResults() {
  const f = useCurrentFrame();
  const exit = zoom(f, 527, 13);
  return (
    <AbsoluteFill style={{ ...center, opacity: 1 - exit, transform: 'scale(' + (1 + 0.1 * exit) + ')' }}>
      <Rise at={390} style={{ fontSize: 90, fontWeight: 600, letterSpacing: '-.065em', marginBottom: 68 }}>
        Both ran <span style={{ ...code, color: acid }}>/checkout</span> and{' '}
        <span style={{ ...code, color: acid }}>/shop</span>.
      </Rise>
      {runners.map(({ name, command, skipped }, i) => {
        const start = 398 + 21 * i;
        const show = ease(f, start, start + 21);
        return (
          <div
            key={name}
            style={{
              ...row,
              width: 1370,
              height: 226,
              marginBottom: 26,
              padding: '0 57px',
              color: ink,
              background: 'white',
              borderRadius: 32,
              opacity: show,
              transform: 'translateY(' + 90 * (1 - show) + 'px)',
              boxShadow: '0 12px 0 #152dc1',
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 66, letterSpacing: '-.058em', fontWeight: 600 }}>{name}</div>
              <div style={{ ...code, fontSize: 35, color: blue, marginTop: 8 }}>$ npx route-impact {command} run</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 17 }}>
              <div style={{ ...row, gap: 12 }}>
                {Array.from({ length: 2 + skipped }, (_, n) => (
                  <Dot key={n} pass={n < 2} scale={pop(f, start + 9 + n * 4)} />
                ))}
              </div>
              <div style={{ fontSize: 38, letterSpacing: '-.04em', opacity: ease(f, start + 16, start + 26) }}>
                <b>2 passed</b>
                <span style={{ color: '#55617c' }}> · {skipped} skipped</span>
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

export const Tests: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Stage name="tests" bg={f < 90 || f >= 390 ? blue : ice} color="white">
      {f < 90 ? (
        <Mosaic />
      ) : f < 390 ? (
        <Console />
      ) : f < 540 ? (
        <RunnerResults />
      ) : (
        <Signoff
          at={540}
          accent={acid}
          color="white"
          line="Select tests by route with Playwright or e2e."
          command="npm install -D route-impact"
        />
      )}
    </Stage>
  );
};
