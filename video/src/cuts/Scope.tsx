import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ease, pop, typed } from '../motion';
import { acid, center, code, Mark, progress, Rise, row, Signoff, Stage, zoom } from './shared';

const white = '#f7faf6',
  muted = '#a5afaa',
  coral = '#ff8269';
const metal = {
  border: '2px solid #ffffff30',
  background: 'linear-gradient(125deg,#282b2d,#16191c 76%)',
  boxShadow: '0 80px 120px #000b, inset 0 2px 3px #ffffff20',
  borderRadius: 42,
};
export function Prompt({ pricing = false }: { pricing?: boolean }) {
  const f = useCurrentFrame(),
    send = zoom(f, 67, 13),
    reply = ease(f, 90, 110),
    out = zoom(f, 136, 14);
  const click = pop(f, 65) - pop(f, 70);
  const t = typed('/checkout', f, 10, 0.34);
  return (
    <AbsoluteFill
      style={{
        ...center,
        transform:
          'perspective(2300px) rotateY(' +
          (-12 + 12 * ease(f, 0, 70)) +
          'deg) rotateX(' +
          (8 - 8 * ease(f, 0, 80)) +
          'deg) scale(' +
          (1.09 - 0.12 * ease(f, 0, 76) + 0.055 * reply + 0.32 * out) +
          ') translateY(' +
          (-117 * send - 80 * out) +
          'px)',
        opacity: 1 - out,
      }}
    >
      <div style={{ width: 1240 }}>
        <div style={{ ...row, gap: 19, color: muted, fontSize: 34, marginBottom: 26, letterSpacing: '-.03em' }}>
          <svg width="37" height="37" viewBox="0 0 40 40">
            <path d="M4 10L15 20L4 30M19 30H35" fill="none" stroke={acid} strokeWidth={4} />
          </svg>{' '}
          Coding agent
        </div>
        <div style={{ ...metal, ...row, justifyContent: 'space-between', padding: '53px 55px 54px 62px' }}>
          <div style={{ fontSize: 76, letterSpacing: '-.065em', whiteSpace: 'nowrap' }}>
            {pricing && <div>Show prices to two decimals.</div>}
            Only change <span style={{ ...code, color: acid, fontSize: 72 }}>{t}</span>
            <span
              style={{
                display: 'inline-block',
                width: 5,
                height: 74,
                verticalAlign: 'middle',
                background: acid,
                opacity: f < 46 || f % 24 < 12 ? 1 : 0,
              }}
            />
          </div>
          <div
            style={{
              ...center,
              borderRadius: 55,
              background: acid,
              width: 109,
              height: 109,
              transform: 'scale(' + (1 - 0.16 * click) + ')',
            }}
          >
            <svg width="62" height="62" viewBox="0 0 60 60">
              <path
                d="M30 50V10M10 30L30 10L50 30"
                stroke="#111512"
                strokeWidth={5}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
        <svg
          width={74}
          height={90}
          viewBox="0 0 74 90"
          style={{
            position: 'absolute',
            marginLeft: 1060,
            marginTop: pricing ? -134 : -86,
            opacity: ease(f, 43, 52) * (1 - send),
            transform:
              'translate(' +
              250 * (1 - ease(f, 43, 67)) +
              'px,' +
              220 * (1 - ease(f, 43, 67)) +
              'px) scale(' +
              (1 - 0.16 * click) +
              ')',
            filter: 'drop-shadow(0 6px 6px #0009)',
          }}
        >
          <path
            d="M6 4L11 77L31 57L45 84L60 76L45 49L72 46Z"
            stroke="#111"
            strokeWidth={4}
            fill="white"
            strokeLinejoin="round"
          />
        </svg>
        <div
          style={{
            ...row,
            fontSize: 78,
            letterSpacing: '-.06em',
            gap: 32,
            position: 'absolute',
            marginTop: 65,
            transform: 'translateY(' + (1 - reply) * 36 + 'px)',
            opacity: reply,
          }}
        >
          <svg width="77" height="77" viewBox="0 0 76 76">
            <circle cx={38} cy={38} r={36} fill={acid} />
            <path d="M21 39L33 51L55 26" stroke="#111" strokeWidth={6} fill="none" strokeLinecap="round" />
          </svg>
          {pricing ? 'Done. Updated price.js.' : 'Done.'}
        </div>
      </div>
    </AbsoluteFill>
  );
}
export function Terminal() {
  const f = useCurrentFrame(),
    p = ease(f, 150, 178),
    detail = zoom(f, 219, 27),
    out = zoom(f, 285, 15);
  return (
    <AbsoluteFill
      style={{
        ...center,
        opacity: 1 - out,
        transform:
          'perspective(2100px) translateY(' +
          (140 * (1 - p) - 118 * detail - 200 * out) +
          'px) rotateX(' +
          (14 * (1 - p) - 4 * detail) +
          'deg) rotateY(' +
          (10 * (1 - p) + 5 * detail) +
          'deg) scale(' +
          (0.8 + 0.19 * p + 0.21 * detail) +
          ')',
      }}
    >
      <div style={{ fontSize: 74, letterSpacing: '-.06em', marginBottom: 55, opacity: 1 - zoom(f, 218, 10) }}>
        <Rise at={150}>Check the production build.</Rise>
      </div>
      <div
        style={{
          ...metal,
          width: 1300,
          background: 'linear-gradient(125deg,#202427,#101416 76%)',
          padding: '0 60px 46px',
        }}
      >
        <div style={{ ...row, gap: 13, borderBottom: '2px solid #ffffff1a', height: 104 }}>
          {[0, 1, 2].map((n) => (
            <div key={n} style={{ width: 19, height: 19, borderRadius: 20, background: '#73777a' }} />
          ))}
          <span style={{ ...code, fontSize: 29, color: muted, marginLeft: 30 }}>checkout-fix</span>
        </div>
        <div style={{ ...code, fontSize: 37, padding: '35px 0 48px', whiteSpace: 'nowrap' }}>
          <span style={{ color: acid }}>$ </span>npx route-impact verify --base main --expect{' '}
          <span style={{ color: acid }}>/checkout</span>
        </div>
        {['/checkout', '/shop'].map((route, i) => {
          const start = i ? 218 : 190;
          return (
            <div
              key={route}
              style={{
                ...row,
                ...code,
                gap: 59,
                fontSize: 52,
                height: 103,
                opacity: ease(f, start, start + 6),
                transform: 'translateX(' + (1 - ease(f, start, start + 12)) * 32 + 'px)',
                color: i ? coral : white,
              }}
            >
              <span style={{ color: i ? coral : muted, fontSize: 38 }}>CHANGED</span>
              {route}
            </div>
          );
        })}
        <div
          style={{
            ...row,
            gap: 25,
            borderTop: '2px solid #ffffff1f',
            marginTop: 22,
            paddingTop: 33,
            color: coral,
            fontSize: 49,
            letterSpacing: '-.045em',
            opacity: ease(f, 229, 240),
          }}
        >
          <b>×</b> Unexpected change in /shop
        </div>
      </div>
    </AbsoluteFill>
  );
}
function Trace() {
  const f = useCurrentFrame(),
    exit = zoom(f, 407, 13);
  return (
    <AbsoluteFill style={{ opacity: 1 - exit, transform: 'scale(' + (1 + exit * 0.32) + ')' }}>
      <div style={{ textAlign: 'center', fontSize: 88, fontWeight: 500, letterSpacing: '-.07em', marginTop: 128 }}>
        <Rise at={300}>One file reached two pages.</Rise>
      </div>
      <svg width="1600" height="1000" style={{ position: 'absolute', inset: 0 }}>
        {[acid, coral].map((c, i) => {
          const path = 'M550 588 H650 C815 588 748 ' + (432 + i * 312) + ' 906 ' + (432 + i * 312) + ' H1010';
          const t = ease(f, 318 + i * 13, 349 + i * 13);
          const pulse = progress(f, 357 + i * 8, 34);
          return (
            <g key={c} fill="none" stroke={c} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - t}>
              <path d={path} pathLength={1} strokeWidth={28} opacity={0.08} />
              <path d={path} pathLength={1} strokeWidth={6} />
              <path
                d={path}
                pathLength={1}
                strokeWidth={13}
                stroke={white}
                strokeDasharray="0.04 1.1"
                strokeDashoffset={-pulse}
                opacity={Math.sin(pulse * Math.PI)}
              />
            </g>
          );
        })}
      </svg>
      {['price.js', '/checkout', '/shop'].map((label, i) => {
        const t = ease(f, [302, 336, 349][i], [323, 354, 367][i]),
          c = [white, acid, coral][i];
        return (
          <div
            key={label}
            style={{
              ...center,
              ...metal,
              ...code,
              borderColor: c + '66',
              color: c,
              position: 'absolute',
              width: i ? 492 : 414,
              height: 156,
              left: i ? 966 : 162,
              top: [510, 354, 666][i],
              fontSize: 67,
              opacity: t,
              transform: 'scale(' + (0.82 + 0.18 * t) + ')',
            }}
          >
            {i === 0 ? <Mark size={63} at={304} /> : null}
            <span style={{ marginLeft: i ? 0 : 23 }}>{label}</span>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}
export const Scope: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Stage name="scope" bg="#090b0d" color={white}>
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at ' +
            (25 + 48 * progress(f, 0, 540)) +
            '% 45%,#202c29 0%,#0d1113 48%,#07090b 90%)',
        }}
      />
      <AbsoluteFill
        style={{
          opacity: 0.25,
          backgroundImage: 'radial-gradient(#9ba5a566 1.4px,transparent 1.6px)',
          backgroundSize: '36px 36px',
          transform: 'translateY(' + (((f * 0.14) % 36) - 36) + 'px)',
        }}
      />
      {f < 150 ? (
        <Prompt />
      ) : f < 300 ? (
        <Terminal />
      ) : f < 420 ? (
        <Trace />
      ) : (
        <Signoff
          at={420}
          color={white}
          accent={acid}
          line="Catch unexpected changes before you merge."
          command="npm install -D route-impact"
        />
      )}
    </Stage>
  );
};
