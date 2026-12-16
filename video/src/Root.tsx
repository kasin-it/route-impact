import React from 'react';
import { Composition } from 'remotion';
import { Scope } from './cuts/Scope';
import { Digit } from './cuts/Digit';
import { Tests } from './cuts/Tests';
import { Mixed } from './cuts/Mixed';
import { Guide } from './cuts/Guide';
import { Readme } from './cuts/Readme';
import { AgentCheck, Prices, Gate } from './cuts/Verification';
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
    <Composition id="AgentCheck" component={AgentCheck} durationInFrames={540} fps={FPS} width={1600} height={900} />
    <Composition id="Readme" component={Readme} durationInFrames={450} fps={FPS} width={1600} height={900} />
    <Composition id="Prices" component={Prices} durationInFrames={420} fps={FPS} width={1600} height={900} />
    <Composition id="Gate" component={Gate} durationInFrames={420} fps={FPS} width={1600} height={900} />
    <Composition id="Guide" component={Guide} durationInFrames={1110} fps={FPS} width={1600} height={1000} />
    <Composition id="Mixed" component={Mixed} durationInFrames={960} fps={FPS} width={1600} height={1000} />
    <Composition id="Tests" component={Tests} durationInFrames={630} fps={30} width={1600} height={1000} />
    <Composition id="Digit" component={Digit} durationInFrames={450} fps={30} width={1600} height={1000} />
    <Composition id="Scope" component={Scope} durationInFrames={540} fps={30} width={1600} height={1000} />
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
