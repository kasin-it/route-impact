# route-impact example: React Router (framework mode)

A tiny app with a few routes: `/`, `/about` (prerendered), `/checkout`, `/shop`, `/shop/cart` (the last two share a layout).

The `/checkout` and `/shop` pages both show prices through one shared Price component. The demo uses that to show what route-impact catches.

## Run it

From the root of the route-impact repo:

```sh
npm install                  # builds route-impact itself
cd examples/react-router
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
| `checkout` | `app/routes/checkout.jsx`: "Checkout now" → "Checkout today" | Only `/checkout` changed. `verify --expect /checkout` passes. |
| `price` | `app/components/Price.jsx`: `toFixed(3)` → `toFixed(2)` | `/checkout` **and** `/shop` changed. `verify --expect /checkout` fails, and the output names the Price component as the cause. |
| `css` | `app/app.css`: `margin:0` → `margin:8px` | Every page changed, because every page loads the global CSS. |

## Notes

The server build is one bundle for all routes. route-impact splits it per module and maps each module back to its route.
