import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { FileRow, PrCard } from '../components/PrCard';
import { Wordmark } from '../components/Wordmark';
import { ease, pop, rise } from '../motion';
import { c, mono, sans, display } from '../theme';

const LEAVE = 78;

/** The promise from the first scene, now checked. Then the name. */
export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = rise(frame, 0, 24);
  const check = pop(frame, 26);
  const leave = ease(frame, LEAVE, LEAVE + 26, 0, 1, true);
  const line = rise(frame, LEAVE + 44, 24);
  const cta = rise(frame, LEAVE + 58, 24);
  return (
    <Backdrop>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            transform: `translateY(${(1 - enter) * 140 - leave * 1100}px) rotate(${-1.2 - leave * 5}deg) scale(0.92)`,
            opacity: enter,
          }}
        >
          <PrCard
            claim="Only touches /checkout."
            aside={<span style={{ fontFamily: sans, fontSize: 38, color: '#6d6a5f' }}>This time it is true.</span>}
            files={<FileRow path="app/routes/checkout.jsx" plus={1} minus={1} />}
            footer={
              <div
                style={{
                  marginTop: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  background: '#DDF1DF',
                  border: `3px solid ${c.okInk}`,
                  borderRadius: 16,
                  padding: '20px 26px',
                  fontFamily: mono,
                  fontSize: 30,
                  color: c.okInk,
                  transform: `scale(${0.9 + 0.1 * check})`,
                  opacity: Math.min(1, check * 1.5),
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 40 }}>✔</span>
                <span>
                  <b>route-impact</b> verified: only /checkout changed
                </span>
              </div>
            }
          />
        </div>

        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 30 }}>
          {frame >= LEAVE + 10 ? <Wordmark size={170} delay={LEAVE + 12} /> : null}
          <div
            style={{
              fontFamily: display,
              fontWeight: 700,
              letterSpacing: -2.2,
              fontSize: 70,
              color: c.paper,
              opacity: line,
              transform: `translateY(${(1 - line) * 24}px)`,
            }}
          >
            Ship what you meant to ship.
          </div>
          <div
            style={{
              marginTop: 26,
              display: 'flex',
              alignItems: 'center',
              gap: 22,
              fontFamily: mono,
              fontSize: 34,
              color: c.paper,
              background: c.surface,
              border: `2px solid ${c.line}`,
              borderRadius: 16,
              padding: '20px 32px',
              opacity: cta,
              transform: `translateY(${(1 - cta) * 24}px)`,
            }}
          >
            <span style={{ color: c.ok }}>❯</span>
            <span>cd examples/nextjs && npm run demo</span>
            <span style={{ fontFamily: sans, fontSize: 28, color: c.muted }}>try it on a real app</span>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </Backdrop>
  );
};
