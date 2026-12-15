import { siAngular, siAstro, siHtml5, siNextdotjs, siNuxt, siReactrouter, siSvelte } from 'simple-icons';

export interface Framework {
  name: string;
  /** SVG path of the logo (24×24 view box), from Simple Icons. */
  icon: string;
  tested: string;
  folder: string;
  /** May contain <code>. */
  notes: string;
}

// Keep in step with the table in the main README.
export const frameworks: Framework[] = [
  {
    name: 'Next.js',
    icon: siNextdotjs.path,
    tested: '16.5',
    folder: '.next/',
    notes: 'Turbopack and webpack, App Router and Pages Router',
  },
  {
    name: 'SvelteKit',
    icon: siSvelte.path,
    tested: '3.5',
    folder: '.svelte-kit/output/',
    notes: 'Server-rendered and prerendered pages',
  },
  {
    name: 'Nuxt',
    icon: siNuxt.path,
    tested: '4.7',
    folder: '.output/',
    notes: 'Server-rendered and prerendered pages',
  },
  { name: 'React Router', icon: siReactrouter.path, tested: '8.5', folder: 'build/', notes: 'Framework mode' },
  {
    name: 'Astro',
    icon: siAstro.path,
    tested: '7.5',
    folder: 'dist/',
    notes: 'Static output. This page is built with it.',
  },
  {
    name: 'Angular',
    icon: siAngular.path,
    tested: '22.3',
    folder: 'dist/<app>/',
    notes: 'Application builder; build with <code>--stats-json</code>',
  },
  {
    name: 'Plain HTML',
    icon: siHtml5.path,
    tested: 'any',
    folder: 'any folder',
    notes: 'Every <code>.html</code> file is a page',
  },
];
