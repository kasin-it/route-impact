import React from 'react';
import { Composition } from 'remotion';
import { HeaderBlueprint } from './header/Blueprint';
import { HeaderInk } from './header/Ink';
import { HeaderPhosphor } from './header/Phosphor';
import { HeaderReceipt } from './header/Receipt';
import { HEADER_FRAMES } from './header/script';
import { SUPPORT_FRAMES } from './header/Support';
import { Launch, SCENES, TOTAL_FRAMES } from './Launch';
import { FPS, HEIGHT, WIDTH } from './theme';

export const RemotionRoot: React.FC = () => (
  <>
    {/* README header. `header-ink` is the chosen one, with captions; the other three are the alternatives. */}
    <Composition
      id="header-ink"
      component={HeaderInk}
      durationInFrames={HEADER_FRAMES + SUPPORT_FRAMES}
      fps={FPS}
      width={1600}
      height={1000}
    />
    {[
      ['header-blueprint', HeaderBlueprint],
      ['header-phosphor', HeaderPhosphor],
      ['header-receipt', HeaderReceipt],
    ].map(([id, component]) => (
      <Composition
        key={id as string}
        id={id as string}
        component={component as React.FC}
        durationInFrames={HEADER_FRAMES}
        fps={FPS}
        width={1600}
        height={900}
      />
    ))}
    <Composition
      id="Launch"
      component={Launch}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
    {/* Each scene on its own, for working on one at a time in the studio. */}
    {SCENES.map((scene) => (
      <Composition
        key={scene.id}
        id={`scene-${scene.id}`}
        component={scene.component}
        durationInFrames={scene.frames}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
      />
    ))}
  </>
);
