# route-impact example: Next.js (App Router + one Pages Router page)

A tiny app with a few routes: `/`, `/about`, `/checkout`, `/shop`, `/shop/cart`, `/dashboard/[id]`, `/legacy` (Pages Router).

The `/checkout` and `/shop` pages both show prices through one shared Price component. The demo uses that to show what route-impact catches.

## Run it

From the root of the route-impact repo:

```sh
npm install                  # builds route-impact itself
cd examples/nextjs
npm install
npm run demo                 # scenario "checkout"
npm run demo -- price        # scenario "price"
npm run demo -- css          # scenario "css"
npm run demo -- --list       # list scenarios
```

The demo builds the app once as it is (the "base"), makes one small edit, builds again (the "head"), puts the edit back, and runs route-impact on the two builds. Both builds stay in `.route-impact/base` and `.route-impact/head`, so you can try the CLI on them yourself:

```sh
npx route-impact diff .route-impact/base .route-impact/head
npx route-impact diff .route-impact/base .route-impact/head --format markdown
npx route-impact verify .route-impact/base .route-impact/head --expect /checkout
npx route-impact routes .route-impact/head
```

The base build is reused between runs until you change the sources.

## Scenarios

| Scenario | Edit | What you should see |
| --- | --- | --- |
| `checkout` | `app/checkout/page.js`: "Checkout now" → "Checkout today" | Only `/checkout` changed. `verify --expect /checkout` passes. |
| `price` | `components/Price.js`: `toFixed(4)` → `toFixed(2)` | `/checkout` **and** `/shop` changed. `verify --expect /checkout` fails, and the output names the Price component as the cause. |
| `css` | `app/globals.css`: `margin:1px` → `margin:8px` | Every page changed, because every page loads the global CSS. |

## Notes

Builds with Turbopack (the default). To try webpack instead: `DEMO_BUILD="npx next build --webpack" npm run demo`.

`next.config.js` pins `turbopack.root` and a fixed `generateBuildId`, so two builds of the same code come out the same. Do the same in your own app.
