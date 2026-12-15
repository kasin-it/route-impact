import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { FileRow, PrCard } from '../components/PrCard';
import { ease, rise, shake, slam, typed } from '../motion';
import { c, sans } from '../theme';

const CLAIM = 'Only touches /checkout.';
const STAMP_AT = 98;

/** A pull request makes a promise. Somebody approves it. */
export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = rise(frame, 0, 26);
  const claim = typed(CLAIM, frame, 22, 0.7);
  const typing = frame > 16 && claim.length < CLAIM.length;
  const trust = ease(frame, 66, 80);
  const files = ease(frame, 40, 56);
  const stamp = slam(frame, STAMP_AT);
  return (
    <Backdrop glow={c.changed}>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            transform: `translate(${shake(frame, STAMP_AT + 2, 9)}px, ${(1 - enter) * 160 + shake(frame, STAMP_AT + 2, 6)}px) rotate(${-1.6 + (1 - enter) * 3}deg)`,
            opacity: enter,
          }}
        >
          <PrCard
            claim={claim}
            showCursor={typing || (frame > 16 && frame < 66 && Math.floor(frame / 8) % 2 === 0)}
            aside={
              <span
                style={{
                  fontFamily: sans,
                  fontSize: 38,
                  color: '#6d6a5f',
                  opacity: trust,
                  display: 'inline-block',
                  transform: `translateX(${(1 - trust) * -14}px)`,
                }}
              >
                Tiny change. Trust me.
              </span>
            }
            files={
              <div style={{ opacity: files }}>
                <FileRow path="app/routes/checkout.jsx" plus={1} minus={1} />
                <FileRow path="app/components/Price.jsx" plus={1} minus={1} />
              </div>
            }
          >
            <div
              style={{
                position: 'absolute',
                right: 52,
                top: 244,
                fontFamily: sans,
                fontWeight: 700,
                fontSize: 80,
                letterSpacing: 6,
                color: c.okInk,
                border: `9px solid ${c.okInk}`,
                borderRadius: 18,
                padding: '6px 34px',
                transform: `rotate(-11deg) scale(${3 - 2 * stamp})`,
                opacity: frame < STAMP_AT ? 0 : Math.min(1, stamp * 1.4) * 0.88,
                mixBlendMode: 'multiply',
              }}
            >
              LGTM
            </div>
          </PrCard>
        </div>
      </AbsoluteFill>
    </Backdrop>
  );
};
