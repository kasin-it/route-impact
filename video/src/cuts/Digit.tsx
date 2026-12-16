import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { loadFont } from '@remotion/google-fonts/InstrumentSerif';
import { ease } from '../motion';
import { center, code, ink, Mark, paper, progress, red, Rise, row, Signoff, Stage, zoom } from './shared';

const serif = loadFont('normal', { weights: ['400'], subsets: ['latin'] }).fontFamily;
loadFont('italic', { weights: ['400'], subsets: ['latin'] });
const title: React.CSSProperties = { fontFamily: serif, fontWeight: 400, letterSpacing: '-.049em', lineHeight: 1 };
const texture = 'radial-gradient(#493e2b33 1.1px, transparent 1.3px)';
function Type() {
  const f = useCurrentFrame(),
    n = zoom(f, 44, 16),
    macro = zoom(f, 84, 21);
  return (
    <AbsoluteFill
      style={{
        ...center,
        transformOrigin: '68% 65%',
        transform: 'scale(' + (1 + 0.037 * progress(f, 0, 90) + macro * 6) + ')',
      }}
    >
      <div style={{ ...title, fontSize: 220, transform: 'translateY(' + (-55 + 15 * ease(f, 0, 22)) + 'px)' }}>
        One <i>digit.</i>
      </div>
      <div style={{ ...code, ...row, fontSize: 118, fontWeight: 500, marginTop: 24 }}>
        toFixed(
        <div
          style={{
            background: red,
            color: paper,
            overflow: 'hidden',
            height: 157,
            width: 115,
            borderRadius: 12,
            margin: '0 10px',
            transform: 'rotate(' + -4 * Math.sin(n * Math.PI) + 'deg)',
          }}
        >
          <div style={{ lineHeight: '157px', textAlign: 'center', transform: 'translateY(' + -n * 157 + 'px)' }}>
            3<br />2
          </div>
        </div>
        )
      </div>
      <svg width="320" height="90" style={{ marginLeft: 520, marginTop: 16 }}>
        <path
          d="M25 29Q137 16 274 23Q190 27 66 40"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - ease(f, 59, 80)}
          strokeWidth={8}
          strokeLinecap="round"
          fill="none"
          stroke={red}
        />
      </svg>
    </AbsoluteFill>
  );
}
function Ticket({ index }: { index: number }) {
  const f = useCurrentFrame(),
    show = ease(f, 105 + index * 11, 137 + index * 11),
    d = zoom(f, 148 + index * 14, 12),
    rot = index ? 1 : -1;
  const top = Array.from({ length: 37 }, (_, i) => (i * 100) / 36 + '% ' + (i % 2 ? 14 : 0) + 'px');
  const bottom = Array.from(
    { length: 37 },
    (_, i) => ((36 - i) * 100) / 36 + '% calc(100% - ' + (i % 2 ? 14 : 0) + 'px)',
  );
  const out = zoom(f, 206 + index * 3, 16);
  const price = index ? '12.99' : '49.99';
  return (
    <div
      style={{
        filter: 'drop-shadow(12px 25px 20px #641a0d66)',
        position: 'absolute',
        top: 292,
        left: index ? 835 : 184,
        transform:
          'perspective(1700px) translateY(' +
          ((1 - show) * 960 - out * 1130) +
          'px) rotate(' +
          rot * (4 + 16 * (1 - show) - out * 6) +
          'deg) rotateX(' +
          -25 * (1 - show) +
          'deg)',
      }}
    >
      <div
        style={{
          clipPath: 'polygon(' + [...top, ...bottom].join(',') + ')',
          width: 580,
          height: 614,
          background: 'linear-gradient(179deg,transparent 30%,#715d3810 47%,#fff9 50%,transparent 55%),' + paper,
          padding: '55px 46px',
          ...code,
        }}
      >
        <div style={{ ...row, justifyContent: 'space-between', fontSize: 26, letterSpacing: 2 }}>
          <span>SHARED JS</span> <span>0{index + 1} / 02</span>
        </div>
        <div style={{ fontWeight: 700, fontSize: 68, padding: '15px 0 23px', borderBottom: '3px dashed #14141866' }}>
          {index ? '/shop' : '/checkout'}
        </div>
        <div style={{ ...row, justifyContent: 'space-between', height: 100, fontSize: 33, color: '#57564d' }}>
          <span>{index ? 'Mug' : 'Total'}</span>
          <span style={{ textDecoration: d > 0.5 ? 'line-through' : 'none' }}>${price}0</span>
        </div>
        <div style={{ height: 158, overflow: 'hidden', borderBottom: '3px dashed #14141866' }}>
          <div
            style={{
              fontSize: 99,
              letterSpacing: '-.084em',
              fontWeight: 700,
              textAlign: 'right',
              lineHeight: '147px',
              transform: 'translateY(' + -147 * d + 'px)',
            }}
          >
            <div>${price}0</div>
            <div style={{ color: '#bf321c' }}>${price}</div>
          </div>
        </div>
        <div style={{ ...row, marginTop: 36, justifyContent: 'space-between' }}>
          <div
            style={{
              width: 268,
              height: 56,
              background:
                'repeating-linear-gradient(90deg,#222 0 3px,transparent 3px 7px,#222 7px 12px,transparent 12px 15px,#222 15px 17px,transparent 17px 21px,#222 21px 30px, transparent 30px 34px)',
            }}
          />{' '}
          <span style={{ fontSize: 30 }}>price.js</span>
        </div>
      </div>
    </div>
  );
}
function Evidence() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ ...center }}>
      <div
        style={{
          width: 1300,
          transform:
            'rotate(' + (-3 + 3 * ease(f, 225, 249)) + 'deg) scale(' + (1 + 0.04 * progress(f, 225, 345)) + ')',
        }}
      >
        {['Git shows files.', 'route-impact shows pages.'].map((line, i) => {
          const start = i ? 270 : 225;
          return (
            <div
              key={line}
              style={{
                opacity: ease(f, start, start + 12),
                transform: 'translateY(' + (1 - ease(f, start, start + 22)) * 65 + 'px)',
                padding: '42px 0',
                borderTop: '3px solid ' + ink,
              }}
            >
              <div style={{ ...row, justifyContent: 'space-between' }}>
                <div style={{ ...title, fontSize: 112 }}>
                  {i ? 'route-impact shows ' : 'Git shows '}
                  <i>{i ? 'pages.' : 'files.'}</i>
                </div>
                <span style={{ ...code, fontSize: 40 }}>{i ? '02' : '01'}</span>
              </div>
              <div style={{ ...row, ...code, gap: 50, marginTop: 30, fontSize: 46, color: i ? '#be3018' : ink }}>
                <Mark size={54} accent={i ? '#be3018' : ink} at={start + 4} />
                {i ? (
                  <>
                    <span>/checkout</span>
                    <span>/shop</span>
                  </>
                ) : (
                  <span>price.js</span>
                )}
              </div>
            </div>
          );
        })}
        <div
          style={{
            height: 3,
            background: ink,
            transformOrigin: 'left',
            transform: 'scaleX(' + ease(f, 270, 305) + ')',
          }}
        />
      </div>
    </AbsoluteFill>
  );
}
export function PriceEdit() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ ...center, background: f >= 105 ? red : paper, color: ink }}>
      <Grain />
      {f < 105 ? (
        <Type />
      ) : (
        <>
          <div
            style={{
              ...title,
              fontSize: 173,
              color: paper,
              position: 'absolute',
              top: 46,
              transform: 'translateY(' + -280 * zoom(f, 207, 18) + 'px)',
            }}
          >
            <Rise at={105}>
              Two <i>pages.</i>
            </Rise>
          </div>
          <Ticket index={0} />
          <Ticket index={1} />
        </>
      )}
    </AbsoluteFill>
  );
}

function Grain() {
  return <AbsoluteFill style={{ backgroundImage: texture, backgroundSize: '9px 9px', opacity: 0.68 }} />;
}

export const Digit: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Stage name="digit" bg={paper} color={ink}>
      {f < 225 ? (
        <PriceEdit />
      ) : (
        <>
          <Grain />
          {f < 345 ? (
            <Evidence />
          ) : (
            <Signoff
              at={345}
              color={ink}
              accent="#da3a20"
              line="See which pages your PR changed."
              command="npx route-impact diff --base main"
            />
          )}
        </>
      )}
    </Stage>
  );
};
