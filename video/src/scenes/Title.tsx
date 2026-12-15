import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { Reveal } from '../components/Caption';
import { Wordmark } from '../components/Wordmark';
import { ease } from '../motion';
import { c } from '../theme';

export const Title: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = ease(frame, 0, 105, 0.96, 1.02);
  return (
    <Backdrop>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 34, transform: `scale(${scale})` }}>
        <Wordmark size={176} delay={6} />
        <Reveal
          text="Compare two builds. See which pages really changed."
          at={36}
          style={{ fontSize: 50, fontWeight: 500, color: c.muted }}
        />
      </AbsoluteFill>
    </Backdrop>
  );
};
