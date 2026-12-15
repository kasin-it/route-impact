import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { c } from '../theme';

/** Ink background: a dot grid that drifts slowly, a corner glow and a vignette. */
export const Backdrop: React.FC<{ glow?: string; children?: React.ReactNode }> = ({ glow = c.ok, children }) => {
  const frame = useCurrentFrame();
  const drift = (frame * 0.12) % 48;
  return (
    <AbsoluteFill style={{ backgroundColor: c.ink }}>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${c.line} 1.6px, transparent 1.6px)`,
          backgroundSize: '48px 48px',
          backgroundPosition: `${drift}px ${drift}px`,
          opacity: 0.55,
        }}
      />
      <AbsoluteFill style={{ background: `radial-gradient(900px 600px at 12% 0%, ${glow}1f, transparent 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 45%, ${c.ink} 100%)` }} />
      {children}
    </AbsoluteFill>
  );
};
