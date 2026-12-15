import { Easing, interpolate, spring } from 'remotion';
import { FPS } from './theme';

const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

/** Eased 0→1 (or any range) between two frames, clamped. Never linear. */
export const ease = (frame: number, from: number, to: number, a = 0, b = 1, inOut = false) =>
  interpolate(frame, [from, to], [a, b], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: inOut ? IN_OUT : OUT,
  });

/** A smooth spring with no bounce, starting at `delay`. */
export const rise = (frame: number, delay = 0, durationInFrames?: number) =>
  spring({ frame: frame - delay, fps: FPS, config: { damping: 200 }, durationInFrames });

/** A snappy spring with a little overshoot. */
export const pop = (frame: number, delay = 0) =>
  spring({ frame: frame - delay, fps: FPS, config: { damping: 14, stiffness: 190, mass: 0.7 } });

/** A hard landing: for stamps and impacts. */
export const slam = (frame: number, delay = 0) =>
  spring({ frame: frame - delay, fps: FPS, config: { damping: 13, stiffness: 260, mass: 0.5 } });

/** Characters of `text` visible at `frame` when typing starts at `start`. */
export const typed = (text: string, frame: number, start: number, charsPerFrame = 1) =>
  text.slice(0, Math.max(0, Math.min(text.length, Math.floor((frame - start) * charsPerFrame))));

/** Decaying shake, for the moment something lands or goes wrong. */
export const shake = (frame: number, start: number, strength = 10, length = 16) => {
  const t = frame - start;
  if (t < 0 || t > length) return 0;
  return Math.sin(t * 2.4) * strength * (1 - t / length);
};
