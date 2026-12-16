import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const routes = [
  '/',
  '/about',
  '/blog',
  '/cart',
  '/checkout',
  '/help',
  '/pricing',
  '/products',
  '/shop',
  '/wishlist',
];
const css = readFileSync('card.css', 'utf8');
const edits = {
  base: '',
  shared: '.card { padding: 32px; }',
  fixed: '.home .card { padding: 32px; }',
  mine: readFileSync('change.css', 'utf8'),
};

// Identical HTML in every build. The only difference is the rule at the end of card.css.
for (const [name, edit] of Object.entries(edits)) {
  const dir = join('dist', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'card.css'), css + edit);
  for (const route of routes) {
    const home = route === '/';
    writeFileSync(
      join(dir, home ? 'index.html' : route.slice(1) + '.html'),
      `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Card demo · ${route}</title>
<link rel="stylesheet" href="card.css">
<body class="${home ? 'home' : route.slice(1)}">
  <article class="card">
    <h2>Free delivery</h2>
    <p>On orders over $50</p>
  </article>
</body>
</html>
`,
    );
  }
}
