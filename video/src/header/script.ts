import { compile, type Seg, type Step } from './session';

export const COLS = 94;
export const ROWS = 18;

const changed = (route: string): Seg[] => [['  '], ['CHANGED', 'changed'], ['    '], [route, 'fg']];
const detail = (text: string): Seg[] => [[`               - ${text}`, 'muted']];
const VERIFY = 'route-impact verify ../main-build build --expect /checkout';

// The route-impact output below is what the CLI prints for examples/react-router
// (price and checkout scenarios), with the server-bundle and summary lines left out.
const steps: Step[] = [
  { t: 'cmd', id: 'diff', text: 'git diff main --stat', think: 16 },
  {
    t: 'out',
    lines: [
      [[' app/routes/checkout.jsx   | 2 '], ['+', 'ok'], ['-', 'bad']],
      [[' app/components/Price.jsx  | 2 '], ['+', 'ok'], ['-', 'bad']],
      [[' 2 files changed, 2 insertions(+), 2 deletions(-)', 'muted']],
    ],
  },
  { t: 'cmd', text: '# "only touches /checkout". does it?', comment: true, hold: 14 },
  { t: 'cmd', id: 'build', text: 'npm run build', think: 8, hold: 6 },
  { t: 'spin', label: 'building for production', frames: 46, done: [['✓ built in 4.1s', 'muted']] },
  { t: 'cmd', id: 'verify', text: VERIFY, cps: 1.5, hold: 12 },
  {
    t: 'out',
    id: 'result',
    gap: 4,
    hold: 42,
    lines: [
      [['route-impact · react-router', 'muted']],
      [['']],
      changed('/checkout'),
      detail('client chunk changed: client/assets/Price-[hash].js'),
      changed('/shop'),
      detail('client chunk changed: client/assets/Price-[hash].js — also used by /checkout'),
      [['  3 route(s) unchanged', 'dim']],
    ],
  },
  {
    t: 'out',
    id: 'fail',
    gap: 5,
    hold: 84,
    lines: [
      [['']],
      {
        mark: 'bad',
        segs: [
          ['  '],
          ['unexpected change in /shop', 'bad'],
          [': client chunk changed: client/assets/Price-[hash].js'],
        ],
      },
      [['✘ verification failed', 'bad']],
    ],
  },
  { t: 'clear' },
  {
    t: 'cmd',
    id: 'fix',
    text: '# move the Price change to its own PR, then build again',
    comment: true,
    cps: 1.9,
    hold: 12,
  },
  { t: 'cmd', text: 'git restore -s main app/components/Price.jsx && npm run build', cps: 2.2, think: 8, hold: 6 },
  { t: 'spin', label: 'building for production', frames: 28, done: [['✓ built in 4.0s', 'muted']] },
  { t: 'cmd', id: 'again', text: VERIFY, cps: 5, think: 10, hold: 12 },
  {
    t: 'out',
    id: 'result2',
    gap: 4,
    hold: 10,
    lines: [
      [['route-impact · react-router', 'muted']],
      [['']],
      changed('/checkout'),
      detail('page code changed: route:routes/checkout'),
      [['  4 route(s) unchanged', 'dim']],
    ],
  },
  {
    t: 'out',
    id: 'pass',
    gap: 5,
    hold: 62,
    lines: [[['']], { mark: 'ok', segs: [['✔ verified: only /checkout changed', 'ok']] }],
  },
  {
    t: 'cmd',
    id: 'end',
    text: '# route-impact: know which pages your PR really changed',
    comment: true,
    cps: 1.8,
    hold: 40,
  },
];

export const SESSION = compile(steps);
export const HEADER_FRAMES = SESSION.total;
