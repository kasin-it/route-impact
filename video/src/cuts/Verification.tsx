import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ease } from '../motion';
import { Canvas, Command, coral, Feedback, Heading, muted, Readme, white } from './Readme';
import { acid, center, code, row, zoom } from './shared';

// Values from the checkout total and the first shop item in examples/static-html.
function Receipt({ checkout }: { checkout: boolean }) {
  const f = useCurrentFrame();
  const first = checkout ? 20 : 98;
  const change = zoom(f, first, 16) - zoom(f, 210, 16) + (checkout ? zoom(f, 272, 16) : 0);
  const price = checkout ? '$49.99' : '$12.99';
  const accent = checkout ? acid : coral;
  const color = change > 0.5 ? accent : white;
  const status =
    change > 0.5 ? (checkout ? 'Test passed' : 'Unexpected change') : f < first ? 'Original format' : 'Format restored';
  return (
    <div
      style={{
        width: 690,
        borderRadius: 30,
        border: '2px solid ' + color + '42',
        background: '#141d1f',
        overflow: 'hidden',
      }}
    >
      <div
        style={{ ...row, justifyContent: 'space-between', padding: '28px 42px', borderBottom: '2px dashed #ffffff28' }}
      >
        <span style={{ ...code, fontSize: 47 }}>{checkout ? '/checkout' : '/shop'}</span>
        <span style={{ fontSize: 38, color: muted }}>{checkout ? 'Total' : 'Mug'}</span>
      </div>
      <div style={{ ...center, ...code, fontSize: 104, height: 165, color, transform: `translateX(${change * 29}px)` }}>
        {price}
        <span style={{ opacity: 1 - change, transform: `translateY(${-change * 44}px)` }}>0</span>
      </div>
      <div
        style={{
          ...center,
          fontSize: 41,
          letterSpacing: '-.035em',
          height: 88,
          color: change > 0.5 ? accent : muted,
          background: color + '0b',
        }}
      >
        {status}
      </div>
    </div>
  );
}

export const Prices: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Canvas>
      <Heading>
        {f < 92
          ? 'The agent fixed checkout. Test passed.'
          : f < 190
            ? 'Why did /shop lose a decimal too?'
            : f < 329
              ? 'Keep the fix on checkout only.'
              : 'Two checks. Both passed.'}
      </Heading>
      <div style={{ ...row, position: 'absolute', top: 205, gap: 56 }}>
        <Receipt checkout />
        <Receipt checkout={false} />
      </div>
      <Command again={330} />
      <Feedback
        steps={[
          [0, 'Task', 'Show two decimals on /checkout only.', white],
          [91, 'Failed', 'The agent edited price.js. Both pages use it.', coral],
          [188, 'Agent', 'I’ll restore the shared formatter in price.js.', white],
          [255, 'Agent', 'I’ll format the total in checkout.js and retest.', white],
          [330, 'Passed', 'Checkout shows $49.99. Only /checkout changed.', acid],
        ]}
      />
    </Canvas>
  );
};

function Attempt({ second }: { second: boolean }) {
  const f = useCurrentFrame();
  const show = second ? ease(f, 226, 244) : 1;
  const result = second ? ease(f, 327, 343) : ease(f, 84, 100);
  const color = second ? acid : coral;
  return (
    <div
      style={{
        ...row,
        width: 1436,
        height: 154,
        background: '#151e21',
        borderRadius: 25,
        border: '2px solid ' + (result > 0.5 ? color + '52' : '#ffffff22'),
        padding: '0 40px',
        gap: 38,
        opacity: show,
        transform: `translateY(${(1 - show) * 32}px)`,
      }}
    >
      <div
        style={{
          ...center,
          ...code,
          width: 78,
          height: 78,
          borderRadius: 40,
          color: muted,
          background: '#253034',
          fontSize: 42,
        }}
      >
        {second ? '02' : '01'}
      </div>
      <div style={{ width: 435 }}>
        <div style={{ ...code, fontSize: 49 }}>{second ? 'checkout.js' : 'price.js'}</div>
        <div style={{ fontSize: 35, color: muted, letterSpacing: '-.03em' }}>
          {second ? 'Checkout formatter' : 'Shared formatter'}
        </div>
      </div>
      {result < 1 && (
        <div style={{ position: 'absolute', left: 630, fontSize: 40, color: muted, opacity: 1 - result }}>
          {second && f < 282 ? 'Patch updated' : 'Checking routes…'}
        </div>
      )}
      <div style={{ ...code, width: 530, fontSize: 44, opacity: result }}>
        /checkout{!second && <span style={{ color: coral }}>, /shop</span>}
      </div>
      <div
        style={{
          ...center,
          flex: 1,
          background: color + '17',
          color,
          height: 78,
          borderRadius: 40,
          fontWeight: 600,
          fontSize: 40,
          opacity: result,
        }}
      >
        {second ? 'Passed' : 'Failed'}
      </div>
    </div>
  );
}

export const Gate: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Canvas>
      <Heading>
        {f < 161
          ? 'Only /checkout may change.'
          : f < 329
            ? 'The agent revises the patch.'
            : 'CI passes with the same rule.'}
      </Heading>
      <Comparison label="CI check" />
      <Command again={282} />
      <Feedback
        steps={[
          [0, 'CI', 'Compare the agent’s build with main.', white],
          [82, 'Failed', 'The shared edit reached /shop too.', coral],
          [159, 'Agent', 'I restored price.js so /shop keeps its formatter.', white],
          [226, 'Agent', 'I moved the fix into checkout.js.', white],
          [282, 'CI', 'Rerunning with the original expectation…', white],
          [336, 'Passed', 'The new patch changes only /checkout.', acid],
        ]}
      />
    </Canvas>
  );
};

function Comparison({ label }: { label: string }) {
  return (
    <div style={{ position: 'absolute', top: 187 }}>
      <div style={{ ...row, color: muted, fontSize: 36, height: 64, paddingLeft: 157 }}>
        <span style={{ width: 473 }}>Agent edit</span>
        <span style={{ width: 600 }}>Changed routes</span>
        {label}
      </div>
      <Attempt second={false} />
      <div style={{ height: 20 }} />
      <Attempt second />
    </div>
  );
}

// Keep the command in place as the route diagram gives way to both results.
export const AgentCheck: React.FC = () => {
  const f = useCurrentFrame();
  const summary = zoom(f, 395, 16);
  return (
    <>
      {summary < 1 && <Readme />}
      {summary > 0 && (
        <AbsoluteFill style={{ opacity: summary }}>
          <Canvas>
            <Heading>Only /checkout may change.</Heading>
            <Comparison label="Verification" />
            <Command again={422} />
            <div
              style={{
                position: 'absolute',
                bottom: 47,
                fontSize: 51,
                letterSpacing: '-.043em',
                whiteSpace: 'nowrap',
                opacity: ease(f, 410, 426),
              }}
            >
              The agent changed its code. <span style={{ color: acid }}>The expectation stayed the same.</span>
            </div>
          </Canvas>
        </AbsoluteFill>
      )}
    </>
  );
};
