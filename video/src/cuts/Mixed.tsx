import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { ease, pop } from '../motion';
import { PriceEdit } from './Digit';
import { Prompt, Terminal } from './Scope';
import { RunnerResults } from './Tests';
import { acid, blue, center, code, ink, Mark, paper, progress, Rise, row, Signoff, Stage, zoom } from './shared';

const routes = ['/checkout', '/shop', '/about'];
const dim = '#a4afbc';

// Follow the shared dependency to its two routes, then use the recorded visits.
function TestMap() {
  const f = useCurrentFrame();
  const exit = zoom(f, 150, 15);
  return (
    <AbsoluteFill style={{ transform: 'scale(' + (1 + 0.03 * progress(f, 0, 165)) + ')', opacity: 1 - exit }}>
      <div style={{ textAlign: 'center', marginTop: 105, fontSize: 82, fontWeight: 600, letterSpacing: '-.065em' }}>
        <Rise at={0}>Which tests visit those pages?</Rise>
      </div>
      <svg width="1600" height="1000" style={{ position: 'absolute', inset: 0 }} fill="none" strokeLinecap="round">
        {routes.map((route, i) => {
          const y = 380 + i * 200;
          const path = 'M470 480 H520 C611 480 571 ' + y + ' 673 ' + y + ' H711';
          const draw = zoom(f, 20 + i * 10, 23);
          const beam = progress(f, 61 + i * 8, 26);
          return (
            <g key={route}>
              {i < 2 && (
                <g stroke={acid}>
                  <path d={path} pathLength={1} strokeWidth={6} strokeDasharray={1} strokeDashoffset={1 - draw} />
                  <path
                    d={path}
                    pathLength={1}
                    strokeWidth={20}
                    strokeDasharray=".01 1.1"
                    strokeDashoffset={-beam}
                    opacity={Math.sin(beam * Math.PI)}
                  />
                </g>
              )}
              <path
                d={'M1100 ' + y + ' h165 m-19 -18 l19 18 -19 18'}
                stroke={i === 2 ? dim : acid}
                strokeWidth={5}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - zoom(f, 75 + i * 9, 19)}
              />
            </g>
          );
        })}
      </svg>
      <div
        style={{
          ...row,
          ...code,
          gap: 22,
          padding: '0 36px',
          position: 'absolute',
          left: 134,
          top: 411,
          height: 138,
          border: '2px solid #ffffff33',
          borderRadius: 32,
          background: '#1c2527',
          fontSize: 56,
          opacity: ease(f, 9, 24),
          transform: 'translateX(' + -60 * (1 - ease(f, 9, 31)) + 'px)',
        }}
      >
        <Mark size={61} at={12} />
        price.js
      </div>
      {routes.map((route, i) => {
        const active = i < 2;
        const show = ease(f, 27 + i * 10, 48 + i * 10);
        return (
          <React.Fragment key={route}>
            <div
              style={{
                ...center,
                ...code,
                position: 'absolute',
                top: 318 + 200 * i,
                left: 680,
                width: 435,
                height: 124,
                borderRadius: 28,
                background: active ? '#202c25' : '#151b20',
                color: active ? acid : dim,
                border: '2px solid ' + (active ? '#cbfa6777' : '#ffffff21'),
                fontSize: 59,
                opacity: show,
                transform: 'scale(' + (0.84 + 0.16 * show) + ')',
              }}
            >
              {route}
            </div>
            <div
              style={{
                ...center,
                position: 'absolute',
                top: 330 + 200 * i,
                left: 1294,
                width: 187,
                height: 100,
                fontSize: 46,
                letterSpacing: '-.04em',
                borderRadius: 55,
                background: active ? acid : '#323943',
                color: active ? ink : '#eff3f9',
                fontWeight: 600,
                transform: 'scale(' + pop(f, 89 + i * 9) + ')',
              }}
            >
              {active ? 'Run' : 'Skip'}
            </div>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
}

export const Mixed: React.FC = () => {
  const f = useCurrentFrame();
  const paperIn = zoom(f, 136, 14);
  const wipe = zoom(f, 360, 15);
  const results = zoom(f, 675, 15);
  return (
    <Stage name="mixed" bg="#090c10" color="#f7faf6">
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 38% 38%, #202c29, #0d1113 52%, #07090b)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(#9ba5a51f 1.4px,transparent 1.6px) 0 0/36px 36px' }} />
      <Sequence name="Checkout request" durationInFrames={150}>
        <Prompt pricing />
        <AbsoluteFill style={{ background: paper, clipPath: 'circle(' + paperIn * 112 + '% at 20% 67%)' }} />
      </Sequence>
      <Sequence name="Shared price formatter" from={150} durationInFrames={225}>
        <AbsoluteFill style={{ transform: 'translateY(' + -100 * wipe + '%)' }}>
          <PriceEdit />
        </AbsoluteFill>
      </Sequence>
      <Sequence name="Scope check" from={375} durationInFrames={150}>
        <Sequence from={-150}>
          <Terminal />
        </Sequence>
      </Sequence>
      <Sequence name="Recorded test visits" from={525} durationInFrames={165}>
        <TestMap />
      </Sequence>
      {f >= 675 && <AbsoluteFill style={{ background: blue, clipPath: 'circle(' + results * 120 + '% at 86% 38%)' }} />}
      <Sequence name="Playwright and e2e" from={690} durationInFrames={150}>
        <Sequence from={-390}>
          <RunnerResults />
        </Sequence>
      </Sequence>
      {f >= 840 && (
        <Signoff
          at={840}
          color="white"
          accent={acid}
          line="See what changed. Run the tests that cover it."
          command="npm install -D route-impact"
        />
      )}
    </Stage>
  );
};
