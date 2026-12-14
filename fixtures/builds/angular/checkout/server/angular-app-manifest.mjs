
export default {
  bootstrap: () => import('./main.server.mjs').then(m => m.default),
  baseHref: "/",
  criticalCssPlans: [[1,"/styles-24TWWJDQ.css",17,[],[],[[5,"body","{margin:1px}",[0]]]]],
  locale: undefined,
  routes: [
  {
    "renderMode": 2,
    "preload": [
      "chunk-DkMmyqQZ.js",
      "chunk-BZEjP_s9.js"
    ],
    "route": "/checkout"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-eDsU1orp.js"
    ],
    "route": "/about"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-MSajLgr_.js",
      "chunk-BZEjP_s9.js"
    ],
    "route": "/shop"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-b0hqb70t.js"
    ],
    "route": "/shop/cart"
  }
],
  entryPointToBrowserMapping: undefined,
  assets: {
    "index.csr.html": {size: 750, hash: "b6729bd2712034eb", text: () => import("./assets-chunks/index.csr.html.mjs").then(m => m.default)},
    "index.server.html": {size: 941, hash: "90f91eeb18d90a34", text: () => import("./assets-chunks/index.server.html.mjs").then(m => m.default)},
    "checkout/index.html": {size: 22460, hash: "cb30746e4bea14cb", text: () => import("./assets-chunks/checkout/index.html.mjs").then(m => m.default)},
    "shop/cart/index.html": {size: 22311, hash: "e9ae815452dddaf4", text: () => import("./assets-chunks/shop/cart/index.html.mjs").then(m => m.default)},
    "shop/index.html": {size: 22442, hash: "1e5534665694adc4", text: () => import("./assets-chunks/shop/index.html.mjs").then(m => m.default)},
    "about/index.html": {size: 22310, hash: "64f95bb9a601e040", text: () => import("./assets-chunks/about/index.html.mjs").then(m => m.default)}
  },
};
