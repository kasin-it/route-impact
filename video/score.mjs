// Original scores. One quarter note = 15 frames at 30 fps. All events are in frames.
import { mkdirSync, writeFileSync } from 'node:fs';

const rate = 48000;
const tau = 2 * Math.PI;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const samples = (frames) => Math.round((frames * rate) / 30);
mkdirSync('public/score', { recursive: true });

function writeScore(name, frames, key, chords, cues) {
  const size = samples(frames);
  const mix = [new Float32Array(size), new Float32Array(size)];
  let seed = 127;
  function noise() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }
  function sound(at, length, gain, fn, pan = 0) {
    const start = samples(at);
    const n = Math.min(samples(length), size - start);
    const l = gain * Math.sqrt(1 - pan),
      r = gain * Math.sqrt(1 + pan);
    for (let i = 0; i < n; i++) {
      const v = fn(i / rate, i / n) * Math.min(1, (n - i) / 450, i / 38);
      mix[0][start + i] += l * v;
      mix[1][start + i] += r * v;
    }
  }
  function pluck(at, note, gain, pan = 0, len = 32) {
    const w = tau * hz(note);
    sound(
      at,
      len,
      gain,
      (t, p) =>
        Math.exp(-5 * p) *
        (Math.sin(w * t + 1.6 * Math.sin(2 * w * t) * Math.exp(-18 * t)) + 0.17 * Math.sin(3.003 * w * t)),
      pan,
    );
  }
  function click(at, gain, pan = 0) {
    sound(
      at,
      2.4,
      gain,
      (t) => (noise() * 0.65 + Math.sin(t * 9600) + 0.7 * Math.sin(t * 2050)) * Math.exp(-92 * t),
      pan,
    );
  }
  function kick(at, gain) {
    sound(at, 14, gain, (t) => Math.sin(tau * (49 * t + 2.25 * (1 - Math.exp(-45 * t)))) * Math.exp(-10 * t));
  }
  function sweep(to) {
    let last = 0;
    sound(to - 13, 17, 0.19, (t, p) => {
      last += (0.025 + p * 0.2) * (noise() - last);
      return (last + 0.11 * Math.sin(tau * (120 * t + 450 * t * t))) * Math.pow(Math.sin(Math.PI * p ** 2), 3);
    });
  }
  const mixed = name === 'mixed';
  for (let bar = 0; bar < chords.length; bar++) {
    const at = bar * 60,
      root = key + chords[bar][0],
      last = at >= cues.at(-1);
    // Keep a continuous beat in the combined film, changing the arrangement at bar boundaries.
    const rhythm = mixed ? (at < 180 ? 'scope' : at < 360 ? 'digit' : at < 540 ? 'scope' : 'tests') : name;
    const scope = rhythm === 'scope',
      digit = rhythm === 'digit',
      tests = rhythm === 'tests';
    const notes = chords[bar].map((v) => key + v);
    notes.forEach((note, i) => {
      const w = tau * hz(note + 12);
      sound(
        at,
        88,
        scope ? 0.045 : 0.036,
        (t, p) => Math.sin(Math.PI * p) ** 1.4 * (Math.sin(t * w) + 0.5 * Math.sin(t * w * 1.003)),
        (i - 1.5) * 0.28,
      );
    });
    if (last) continue;
    for (const step of scope ? [0, 37.5] : digit ? [0, 22.5, 45] : [0, 15, 30, 45]) {
      kick(at + step, digit ? 0.17 : 0.235);
      pluck(at + step + 0.3, root - 12, 0.16, 0, 18);
    }
    for (let n = 0; n < 8; n++) {
      const when = at + n * 7.5;
      if (n % 2) click(when, 0.046, ((n % 4) - 1.5) * 0.32);
      if (n === 2 || n === 6) sound(when, 6, 0.067, (t) => noise() * Math.exp(-29 * t));
      if ((scope ? [0, 3, 6] : digit ? [0, 2, 3, 5, 7] : [0, 1, 3, 4, 6, 7]).includes(n)) {
        const note = notes[[1, 2, 3, 2, 1, 2, 3, 1][n]] + (scope ? 0 : 12);
        pluck(when, note, 0.064, Math.sin(n) * 0.42, tests ? 12 : 24);
        pluck(when + 11.25, note, 0.022, -0.48, 20);
      }
    }
  }
  for (const t of cues) {
    sweep(t);
    kick(t, 0.32);
    click(t, 0.12);
    pluck(t, key + 12, 0.13, -0.3, 36);
    pluck(t + 3, key + 19, 0.087, 0.4, 35);
  }
  if (name === 'scope' || mixed) {
    for (let i = 0; i < 11; i++) click(12 + i * 2.7, 0.12, i / 15 - 0.4);
    for (const t of mixed ? [68, 91, 415, 443, 565, 575] : [68, 91, 190, 218, 341, 359]) click(t, 0.21);
    const warning = mixed ? 443 : 218;
    pluck(warning, key + 2, 0.135);
    pluck(warning + 4, key + 1, 0.085);
  }
  if (name === 'digit' || mixed) {
    const start = mixed ? 150 : 0;
    for (let i = 0; i < 10; i++) click(start + 44 + i * 1.4, 0.13);
    for (let i = 0; i < 18; i++) click(start + 111 + i * 2.1, 0.08, i % 2 ? 0.48 : -0.48);
    for (const t of mixed ? [152, 166] : [152, 166, 253, 279]) click(start + t, 0.19);
  }
  if (name === 'tests' || mixed) {
    for (const t of mixed
      ? [614, 623, 632, 707, 711, 728, 732]
      : [111, 121, 131, 208, 223, 320, 333, 407, 411, 428, 432]) {
      click(t, 0.13);
      pluck(t, key + (t % 2 ? 24 : 19), 0.115);
    }
  }
  const end = cues.at(-1);
  [12, 19, 24, 28].forEach((v, i) => pluck(end + 3 * i, key + v, 0.13, i * 0.3 - 0.45, 78));
  // Stereo, signed 16-bit PCM. Delay taps feed opposite channels.
  const data = Buffer.alloc(44 + size * 4);
  data.write('RIFF');
  data.writeUInt32LE(data.length - 8, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(size * 4, 40);
  for (let i = 0; i < size; i++)
    for (let ch = 0; ch < 2; ch++) {
      const alt = mix[1 - ch];
      const value = mix[ch][i] + 0.16 * (alt[i - 7133] || 0) + 0.09 * (alt[i - 13049] || 0);
      data.writeInt16LE(
        Math.round(29600 * Math.tanh(value * 1.65) * Math.min(1, (size - i) / 28000)),
        44 + i * 4 + ch * 2,
      );
    }
  writeFileSync('public/score/' + name + '.wav', data);
}
const minor = [0, 7, 15, 22],
  bright = [5, 12, 16, 24],
  open = [-4, 3, 12, 19],
  suspended = [-2, 5, 12, 17];
writeScore(
  'scope',
  540,
  42,
  [minor, open, suspended, minor, open, bright, suspended, minor, minor],
  [90, 150, 300, 420],
);
writeScore('digit', 450, 45, [minor, bright, open, suspended, minor, bright, minor, minor], [60, 105, 225, 345]);
writeScore(
  'tests',
  630,
  43,
  [minor, suspended, open, bright, minor, suspended, open, bright, suspended, minor, minor],
  [90, 180, 300, 390, 540],
);
writeScore(
  'mixed',
  960,
  43,
  [
    minor,
    open,
    suspended,
    bright,
    minor,
    open,
    suspended,
    minor,
    open,
    bright,
    suspended,
    open,
    bright,
    suspended,
    minor,
    minor,
  ],
  [90, 150, 210, 255, 375, 525, 690, 840],
);
