import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ease, pop, typed } from '../motion';
import { acid, center, code, ink, Mark, progress, row, Signoff, Stage, zoom } from './shared';

const white = '#f6f9f6',
  muted = '#a4afbc',
  warning = '#ff927d';
const routes = ['/checkout', '/shop', '/about'];
const headings = [
  [0, 'Your PR shows one changed file.'],
  [120, 'Two pages load that file.'],
  [240, 'You only meant to fix checkout.'],
  [375, 'Tell route-impact what can change.'],
  [540, 'route-impact compares both builds.'],
  [690, 'Which tests visit those pages?'],
  [840, 'Run the selected tests.'],
] as const;

const at = (x: number, y: number): React.CSSProperties => ({
  position: 'absolute',
  left: x,
  top: y,
  transform: 'translate(-50%, -50%)',
  whiteSpace: 'nowrap',
});

function Heading() {
  const f = useCurrentFrame();
  return (
    <>
      {headings.map(([start, line], i) => {
        const end = headings[i + 1]?.[0] ?? 990;
        if (f < start || f >= end) return null;
        const enter = i === 0 ? 1 : ease(f, start, start + 18),
          leave = zoom(f, end - 11, 11);
        return (
          <div
            key={start}
            style={{
              ...at(800, 148 + (1 - enter) * 38 - 28 * leave),
              opacity: enter * (1 - leave),
              fontSize: i === 3 ? 78 : 84,
              fontWeight: 600,
              letterSpacing: '-.065em',
            }}
          >
            {line}
          </div>
        );
      })}
    </>
  );
}

// The diff is cropped to the changed expression from the static HTML price example.
function PullRequest() {
  const f = useCurrentFrame();
  const close = zoom(f, 103, 23);
  return (
    <div style={{ ...at(800 - 377 * close, 479), opacity: 1 - close }}>
      <div
        style={{
          width: 1150,
          overflow: 'hidden',
          border: '2px solid #ffffff33',
          borderRadius: 31,
          background: '#141b1d',
          transform: 'scale(' + (0.97 + 0.03 * ease(f, 0, 45) - close * 0.57) + ')',
          boxShadow: '0 24px 80px #0005',
        }}
      >
        <div style={{ ...row, height: 118, gap: 23, padding: '0 44px', fontSize: 47, letterSpacing: '-.04em' }}>
          <svg
            width={51}
            height={51}
            viewBox="0 0 48 48"
            fill="none"
            stroke={acid}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10 15V33M37 33V17Q37 10 30 10H23M29 4L23 10L29 16" />
            <circle cx="10" cy="10" r="5" />
            <circle cx="10" cy="38" r="5" />
            <circle cx="37" cy="38" r="5" />
          </svg>
          Fix price formatting on /checkout
        </div>
        <div
          style={{
            ...row,
            justifyContent: 'space-between',
            height: 101,
            borderTop: '2px solid #ffffff1a',
            padding: '0 44px',
            background: '#1c2527',
          }}
        >
          <div style={{ ...row, gap: 15, fontSize: 36, letterSpacing: '-.03em' }}>
            Files changed
            <span
              style={{
                ...center,
                background: acid,
                color: ink,
                borderRadius: 40,
                width: 53,
                height: 53,
                fontWeight: 700,
              }}
            >
              1
            </span>
          </div>
          <div style={{ ...code, fontSize: 42 }}>
            <span style={{ color: muted }}>site/assets/</span>price.js
          </div>
        </div>
        {[3, 2].map((digit, i) => {
          const color = i ? acid : warning;
          const reveal = ease(f, i ? 22 : 3, i ? 35 : 16);
          return (
            <div
              key={digit}
              style={{
                ...row,
                ...code,
                height: 95,
                padding: '0 48px',
                background: i ? '#1f3025' : '#312122',
                color,
                fontSize: 47,
                opacity: reveal,
              }}
            >
              <span style={{ width: 92 }}>{i ? '+' : '−'}</span>
              <span style={{ opacity: 0.76 }}>… / 100).toFixed(</span>
              <span style={{ background: color + '33', padding: '0 10px', borderRadius: 8, fontWeight: 700 }}>
                {digit}
              </span>
              )
            </div>
          );
        })}
      </div>
    </div>
  );
}

// All positions are in the same 1600 × 1000 space, so a node keeps its identity as the graph grows.
function Node({
  x,
  y,
  w,
  active = true,
  appear = 1,
  children,
}: {
  x: number;
  y: number;
  w: number;
  active?: boolean;
  appear?: number;
  children: React.ReactNode;
}) {
  return (
    <div style={{ ...at(x, y), opacity: appear }}>
      <div
        style={{
          ...center,
          ...code,
          width: w,
          height: 124,
          borderRadius: 28,
          fontSize: 59,
          transform: 'scale(' + (0.84 + 0.16 * appear) + ')',
          background: active ? '#202c25' : '#151b20',
          color: active ? acid : muted,
          border: '2px solid ' + (active ? '#cbfa6777' : '#ffffff21'),
        }}
      >
        {children}
      </div>
    </div>
  );
}

function Price({ shop }: { shop: boolean }) {
  const f = useCurrentFrame();
  const move = zoom(f, shop ? 300 : 268, 15);
  const amount = shop ? '$12.99' : '$49.99';
  return (
    <div style={{ ...code, ...row, fontSize: 66, color: shop && move > 0.5 ? warning : white }}>
      <span style={{ transform: 'translateX(' + move * 17 + 'px)' }}>{amount}</span>
      <span style={{ opacity: 1 - move, color: muted, transform: 'translateY(' + -60 * move + 'px)' }}>0</span>
    </div>
  );
}

function Arrow({ x, to, y, show, color = acid }: { x: number; to: number; y: number; show: number; color?: string }) {
  return (
    <g stroke={color} strokeWidth={5} opacity={Math.min(1, show * 5)}>
      <path d={'M' + x + ' ' + y + ' H' + (x + (to - x) * show)} />
      <path d={'M' + to + ' ' + y + ' m-18 -18 l18 18 -18 18'} opacity={progress(show, 0.75, 0.25)} />
    </g>
  );
}

function Map() {
  const f = useCurrentFrame();
  const file = zoom(f, 111, 21);
  const pages = zoom(f, 222, 29);
  const third = zoom(f, 687, 32);
  const verdict = zoom(f, 530, 23);
  const tests = f >= 690;
  const routeX = 1080 - 199 * pages - 70 * verdict + 87 * third;
  const firstY = 388 + 66 * verdict - 82 * third;
  const fileX = 338 - 38 * pages - 30 * verdict + 37 * third;
  const fileY = firstY + 100;
  const amountX = 1370;
  const priceOpacity = zoom(f, 242, 14) * (1 - zoom(f, 359, 16));
  const end = zoom(f, 824, 16);
  const statusOpacity = zoom(f, 544, 13) * (1 - zoom(f, 675, 15));
  const command = zoom(f, 369, 20) - verdict;
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - end,
        transform:
          'scale(' + (1 - 0.12 * command - end * 0.06) + ') translate(' + 200 * command + 'px,' + -85 * command + 'px)',
      }}
    >
      <svg width="1600" height="1000" style={{ position: 'absolute', inset: 0 }} strokeLinecap="round" fill="none">
        {routes.map((route, i) => {
          const y = firstY + i * 200;
          const fork =
            'M' +
            (fileX + 146) +
            ' ' +
            fileY +
            ' C' +
            (fileX + 315) +
            ' ' +
            fileY +
            ' ' +
            (routeX - 374) +
            ' ' +
            y +
            ' ' +
            (routeX - 193) +
            ' ' +
            y;
          const draw = zoom(f, i ? 144 : 125, 23);
          const p = progress(f, i ? 166 : 147, 31);
          const active = i < 2;
          return (
            <g key={route}>
              {active && (
                <g stroke={acid}>
                  <path d={fork} pathLength={1} strokeWidth={6} strokeDasharray={1} strokeDashoffset={1 - draw} />
                  <path
                    d={fork}
                    pathLength={1}
                    strokeWidth={16}
                    strokeDasharray=".025 1.1"
                    strokeDashoffset={-p}
                    opacity={Math.sin(p * Math.PI)}
                  />
                  <g opacity={priceOpacity}>
                    <Arrow x={routeX + 221} to={amountX - 167} y={y} show={zoom(f, 242, 16)} />
                  </g>
                  <g opacity={statusOpacity}>
                    <Arrow
                      x={routeX + 220}
                      to={1124}
                      y={y}
                      show={zoom(f, 550 + i * 28, 17)}
                      color={i ? warning : acid}
                    />
                  </g>
                </g>
              )}
              {tests && (
                <Arrow
                  x={routeX + 220}
                  to={1265}
                  y={y}
                  show={zoom(f, 726 + i * 13, 20)}
                  color={active ? acid : muted}
                />
              )}
            </g>
          );
        })}
      </svg>
      <div style={{ ...at(fileX, fileY), opacity: file }}>
        <div
          style={{
            ...row,
            ...code,
            background: '#1c2527',
            border: '2px solid #ffffff33',
            borderRadius: 32,
            height: 138,
            padding: '0 36px',
            gap: 22,
            fontSize: 56,
            transform: 'scale(' + (0.8 + 0.2 * file) + ')',
          }}
        >
          <Mark size={61} at={126} />
          price.js
        </div>
      </div>
      {routes.map((route, i) => {
        const y = firstY + i * 200;
        const show = i === 0 ? ease(f, 137, 155) : i === 1 ? ease(f, 156, 174) : ease(f, 706, 724);
        return (
          <React.Fragment key={route}>
            <Node x={routeX} y={y} w={720 - 285 * pages} active={i < 2} appear={show}>
              <span style={{ opacity: pages }}>{route}</span>
              {pages < 1 && (
                <span style={{ ...at(360 - 142.5 * pages, 62), fontSize: 48, opacity: 1 - zoom(f, 222, 10) }}>
                  {route.slice(1)}/index.html
                </span>
              )}
            </Node>
            {i < 2 && (
              <div style={{ ...at(amountX, y), opacity: priceOpacity }}>
                <Price shop={i === 1} />
              </div>
            )}
            {i < 2 && (
              <div
                style={{
                  ...at(1322, y),
                  opacity: statusOpacity * ease(f, 562 + i * 28, 579 + i * 28),
                  color: i ? warning : acid,
                  fontSize: 49,
                  letterSpacing: '-.05em',
                  fontWeight: 600,
                }}
              >
                {i ? 'Unexpected' : 'Expected'}
              </div>
            )}
            {tests && (
              <div style={{ ...at(1388, y) }}>
                <div
                  style={{
                    ...center,
                    background: i < 2 ? acid : '#323943',
                    color: i < 2 ? ink : white,
                    width: 187,
                    height: 100,
                    fontSize: 46,
                    letterSpacing: '-.04em',
                    borderRadius: 55,
                    fontWeight: 600,
                    transform: 'scale(' + pop(f, 741 + i * 13) + ')',
                  }}
                >
                  {i < 2 ? 'Run' : 'Skip'}
                </div>
              </div>
            )}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
}

function GuideText() {
  const f = useCurrentFrame();
  const notes = [
    [24, 120, 'Which pages does it affect?', white],
    [146, 240, 'Neither HTML file appears in the diff.', white],
    [278, 375, 'The price format changed on /shop too.', white],
    [375, 540, 'Compare your changes with main.', muted],
    [603, 690, 'CI fails because /shop changed too.', warning],
    [690, 840, 'A full test run records which pages each test visits.', muted],
  ] as const;
  return (
    <>
      {notes.map(([start, end, text, color]) => {
        if (f < start || f >= end) return null;
        const show = ease(f, start + 6, start + 24) * (1 - zoom(f, end - 14, 13));
        const y = start === 690 ? 925 : start === 375 ? 848 : 801;
        return (
          <div
            key={start}
            style={{
              ...at(800, y + 22 * (1 - show)),
              fontSize: start === 690 ? 39 : 47,
              letterSpacing: '-.043em',
              color,
              opacity: show,
            }}
          >
            {text}
          </div>
        );
      })}
      {f >= 375 && f < 540 && (
        <div style={{ ...at(800, 708), opacity: ease(f, 375, 393) * (1 - zoom(f, 525, 15)) }}>
          <div
            style={{
              ...row,
              ...code,
              height: 130,
              background: '#171e21',
              borderRadius: 27,
              border: '2px solid #ffffff27',
              padding: '0 45px',
              fontSize: 42,
            }}
          >
            <span style={{ color: acid, marginRight: 22 }}>$</span>npx route-impact verify --base main&nbsp;
            <span style={{ color: acid, width: '10.6em' }}>{typed('--expect /checkout', f, 396, 0.56)}</span>
          </div>
        </div>
      )}
    </>
  );
}

function Runners() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 1 - zoom(f, 973, 17) }}>
      <div
        style={{ ...at(800, 287), fontSize: 45, color: muted, letterSpacing: '-.035em', opacity: ease(f, 844, 864) }}
      >
        Both runners picked <span style={{ color: acid }}>/checkout</span> and{' '}
        <span style={{ color: acid }}>/shop</span>.
      </div>
      {['playwright', 'e2e'].map((runner, i) => {
        const t = 852 + i * 28;
        const enter = ease(f, t, t + 20);
        return (
          <div key={runner} style={{ ...at(800, 485 + i * 183 + 35 * (1 - enter)), opacity: enter }}>
            <div
              style={{
                ...row,
                width: 1320,
                padding: '0 45px',
                height: 144,
                borderRadius: 28,
                border: '2px solid #ffffff26',
                background: '#182124',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ ...code, fontSize: 44 }}>
                <span style={{ color: acid }}>$</span> npx route-impact <span style={{ color: acid }}>{runner}</span>{' '}
                run
              </span>
              <span
                style={{ ...row, gap: 16, fontSize: 42, letterSpacing: '-.05em', opacity: ease(f, t + 20, t + 28) }}
              >
                <svg width={51} height={51} viewBox="0 0 52 52">
                  <circle cx={26} cy={26} r={25} fill={acid} />
                  <path d="M14 26l8 9 16-18" fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" />
                </svg>
                2 passed
              </span>
            </div>
          </div>
        );
      })}
      <div style={{ ...at(800, 856), fontSize: 44, color: muted, letterSpacing: '-.04em', opacity: ease(f, 911, 928) }}>
        Tests that only visited /about were skipped.
      </div>
    </AbsoluteFill>
  );
}

function PlayDemo() {
  return (
    <div
      style={{
        ...at(800, 921),
        ...row,
        gap: 20,
        padding: '18px 38px',
        background: white,
        color: ink,
        fontSize: 41,
        fontWeight: 600,
        letterSpacing: '-.045em',
        borderRadius: 60,
      }}
    >
      <svg width="30" height="34" viewBox="0 0 30 34" fill="currentColor">
        <path d="M2 4Q2 0 6 2L28 15Q31 17 28 19L6 32Q2 34 2 30Z" />
      </svg>
      Play demo
      <span style={{ color: '#52615c', fontVariantNumeric: 'tabular-nums' }}>0:37</span>
    </div>
  );
}

export const Guide: React.FC<{ poster?: boolean }> = ({ poster }) => {
  const f = useCurrentFrame();
  return (
    <Stage bg="#090c10" color={white}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 38% 38%, #202c29, #0d1113 52%, #07090b)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(#9ba5a51f 1.4px,transparent 1.6px) 0 0/36px 36px' }} />
      <Heading />
      {f < 126 && <PullRequest />}
      {f < 840 ? (
        <>
          <Map />
          {poster ? <PlayDemo /> : <GuideText />}
        </>
      ) : f < 990 ? (
        <Runners />
      ) : (
        <Signoff
          at={990}
          color={white}
          accent={acid}
          line="See which pages your PR affects."
          command="npm install -D route-impact"
        />
      )}
    </Stage>
  );
};
