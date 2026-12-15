import { springTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import React from 'react';
import { Demo } from './scenes/Demo';
import { Frameworks } from './scenes/Frameworks';
import { Hook } from './scenes/Hook';
import { How } from './scenes/How';
import { Leak } from './scenes/Leak';
import { Outro } from './scenes/Outro';
import { Tests } from './scenes/Tests';
import { Title } from './scenes/Title';

export const TRANSITION = 15;

// Story: a promise → what really happened → the tool → proof → how → where → bonus → the promise, kept.
export const SCENES: { id: string; frames: number; component: React.FC; enter?: 'fade' | 'up' | 'left' }[] = [
  { id: 'hook', frames: 150, component: Hook },
  { id: 'leak', frames: 200, component: Leak, enter: 'fade' },
  { id: 'title', frames: 100, component: Title, enter: 'fade' },
  { id: 'demo', frames: 400, component: Demo, enter: 'up' },
  { id: 'how', frames: 215, component: How, enter: 'fade' },
  { id: 'frameworks', frames: 115, component: Frameworks, enter: 'left' },
  { id: 'tests', frames: 160, component: Tests, enter: 'left' },
  { id: 'outro', frames: 170, component: Outro, enter: 'fade' },
];

export const TOTAL_FRAMES = SCENES.reduce((sum, s) => sum + s.frames, 0) - (SCENES.length - 1) * TRANSITION;

const timing = springTiming({ config: { damping: 200 }, durationInFrames: TRANSITION, durationRestThreshold: 0.001 });

export const Launch: React.FC = () => (
  <TransitionSeries>
    {SCENES.flatMap((scene) => {
      const Scene = scene.component;
      const presentation: any =
        scene.enter === 'up'
          ? slide({ direction: 'from-bottom' })
          : scene.enter === 'left'
            ? slide({ direction: 'from-right' })
            : fade();
      return [
        scene.enter ? (
          <TransitionSeries.Transition key={`${scene.id}-in`} presentation={presentation} timing={timing} />
        ) : null,
        <TransitionSeries.Sequence key={scene.id} durationInFrames={scene.frames}>
          <Scene />
        </TransitionSeries.Sequence>,
      ];
    })}
  </TransitionSeries>
);
