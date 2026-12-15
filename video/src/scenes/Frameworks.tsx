import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Backdrop } from '../components/Backdrop';
import { Kicker, Reveal } from '../components/Caption';
import { pop } from '../motion';
import { c, mono, sans } from '../theme';

const FRAMEWORKS: [string, string][] = [
  ['Next.js', '.next/'],
  ['SvelteKit', '.svelte-kit/output/'],
  ['Nuxt', '.output/'],
  ['React Router', 'build/'],
  ['Astro', 'dist/'],
  ['Angular', 'dist/<app>/'],
  ['Plain HTML', 'any folder'],
];

export const Frameworks: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Backdrop>
      <AbsoluteFill style={{ padding: '96px 150px' }}>
        <Kicker at={4}>Seven build formats, one command</Kicker>
        <Reveal text="Point it at the build you already have." at={10} style={{ marginTop: 14, fontSize: 64 }} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 26, marginTop: 96 }}>
          {FRAMEWORKS.map(([name, dir], i) => {
            const p = pop(frame, 24 + i * 4);
            return (
              <div
                key={name}
                style={{
                  width: 385,
                  padding: '52px 40px 56px',
                  borderRadius: 22,
                  background: c.surface,
                  border: `2px solid ${c.line}`,
                  transform: `translateY(${(1 - p) * 70}px) scale(${0.85 + 0.15 * p})`,
                  opacity: Math.min(1, p * 1.5),
                }}
              >
                <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 58, color: c.paper, letterSpacing: -1 }}>
                  {name}
                </div>
                <div style={{ fontFamily: mono, fontSize: 30, color: c.ok, marginTop: 18 }}>{dir}</div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </Backdrop>
  );
};
