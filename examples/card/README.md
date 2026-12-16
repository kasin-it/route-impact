# One card on ten pages

Give the free delivery card 32px of padding on the homepage only. All ten pages start at 12px. This standalone example uses the published route-impact 0.2.0 package and Node 22.18 or newer.

## Try it yourself

From this directory, install once with `npm ci`. Then run the check.

```sh
npm run verify
```

**Expect exit 1.** The rule in [change.css](change.css) targets every card. The homepage is allowed, but nine other routes changed too. Open [preview.html](preview.html) in your browser and select `/shop` to see the difference.

Replace the contents of [change.css](change.css) with this rule and run the same command again.

```css
.home .card {
  padding: 32px;
}
```

**Expect exit 0.** Reload the preview. The homepage now has 32px padding and the other nine pages still have 12px. Emptying the file should fail because `--require-change` requires a homepage change.

`npm run styles` also compares browser-computed styles. This needs Chrome, Chromium or Edge. It checks the built pages in `dist/base` and `dist/mine`. No server setup is needed.

## Run all three controls

```sh
npm test
npm test -- --styles
```

These run fixed examples independently of your edits. Each prints the actual CLI verdict. The test command succeeds only if all three outcomes match. Inspect the JSON in `dist/shared.json`, `dist/base.json` and `dist/fixed.json`. The build regenerates `dist/` and leaves `change.css` alone.
