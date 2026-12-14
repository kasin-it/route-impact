// The three demo scenarios, with the output the CLI printed for the React Router
// sample app (examples/react-router). Server-bundle and summary lines are left out.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const span = (cls: string) => (s: string) => `<span class="${cls}">${esc(s)}</span>`;
const mu = span('mu');
const dim = span('dim');
const ch = span('ch');
const bad = span('bad');
const ok = span('ok');

const prompt = (cmd: string) => `${span('pr')('❯')} ${esc(cmd)}`;
const header = mu('route-impact · react-router');
const changed = (route: string) => `  ${ch('CHANGED')}    ${esc(route)}`;
const detail = (text: string) => mu(`               - ${text}`);

export interface Case {
  title: string;
  /** Lines of terminal output, as HTML. */
  lines: string[];
  note: string;
  aside?: string;
}

export const cases: Case[] = [
  {
    title: 'A word on the checkout page',
    note: 'Passes. Nothing else moved.',
    lines: [
      prompt('route-impact verify ../main-build build --expect /checkout'),
      header,
      '',
      changed('/checkout'),
      detail('page code changed: route:routes/checkout'),
      dim('  4 route(s) unchanged'),
      '',
      ok('✔ verified: only /checkout changed'),
    ],
  },
  {
    title: 'The shared price display',
    note: 'Fails. The shop page uses it too.',
    aside: 'The command exits with code 1, so CI can stop the merge.',
    lines: [
      prompt('route-impact verify ../main-build build --expect /checkout'),
      header,
      '',
      changed('/checkout'),
      detail('client chunk changed: client/assets/Price-[hash].js — also used by /shop'),
      changed('/shop'),
      detail('client chunk changed: client/assets/Price-[hash].js — also used by /checkout'),
      dim('  3 route(s) unchanged'),
      '',
      `  ${bad('unexpected change in /shop')}: client chunk changed: client/assets/Price-[hash].js`,
      '',
      bad('✘ verification failed'),
    ],
  },
  {
    title: 'The global stylesheet',
    note: 'Every page loads it, so every page changed.',
    lines: [
      prompt('route-impact diff ../main-build build'),
      header,
      '',
      changed('/'),
      detail('layout root changed: client/assets/root-[hash].css — used by every route'),
      changed('/about'),
      changed('/checkout'),
      changed('/shop'),
      changed('/shop/cart'),
      '',
      'Summary: 5 changed, 0 indeterminate, 0 added, 0 removed, 0 unchanged',
    ],
  },
];
