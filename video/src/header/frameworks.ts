import { siAngular, siAstro, siHtml5, siNextdotjs, siNuxt, siReactrouter, siSvelte } from 'simple-icons';

// Supported frameworks and the versions the adapters are tested against
// (the same list as the table in the main README). Logos: Simple Icons.
export const FRAMEWORKS: { name: string; icon: { path: string }; tested: string; note: string }[] = [
  { name: 'Next.js', icon: siNextdotjs, tested: 'tested with 16.5', note: 'Turbopack and webpack' },
  { name: 'SvelteKit', icon: siSvelte, tested: 'tested with 3.5', note: 'SSR and prerendered' },
  { name: 'Nuxt', icon: siNuxt, tested: 'tested with 4.7', note: 'SSR and prerendered' },
  { name: 'React Router', icon: siReactrouter, tested: 'tested with 8.5', note: 'framework mode' },
  { name: 'Astro', icon: siAstro, tested: 'tested with 7.5', note: 'static output' },
  { name: 'Angular', icon: siAngular, tested: 'tested with 22.3', note: 'application builder' },
  { name: 'Plain HTML', icon: siHtml5, tested: 'any version', note: 'any folder of .html files' },
];
