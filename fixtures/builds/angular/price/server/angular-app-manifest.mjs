
export default {
  bootstrap: () => import('./main.server.mjs').then(m => m.default),
  baseHref: "/",
  criticalCssPlans: [[1,"/styles-24TWWJDQ.css",17,[],[],[[5,"body","{margin:1px}",[0]]]]],
  locale: undefined,
  routes: [
  {
    "renderMode": 2,
    "preload": [
      "chunk-nX7KlN-P.js",
      "chunk-BTng0PgM.js"
    ],
    "route": "/checkout"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-C37GHync.js"
    ],
    "route": "/about"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-Ntk9KaXU.js",
      "chunk-BTng0PgM.js"
    ],
    "route": "/shop"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-nKFzQvc9.js"
    ],
    "route": "/shop/cart"
  }
],
  entryPointToBrowserMapping: undefined,
  assets: {
    "index.csr.html": {size: 750, hash: "446bb42b5140cb24", text: () => import("./assets-chunks/index.csr.html.mjs").then(m => m.default)},
    "index.server.html": {size: 941, hash: "70617cdc54c16cba", text: () => import("./assets-chunks/index.server.html.mjs").then(m => m.default)},
    "shop/index.html": {size: 22448, hash: "4b6dd7b8f9d293df", text: () => import("./assets-chunks/shop/index.html.mjs").then(m => m.default)},
    "shop/cart/index.html": {size: 22311, hash: "09d89b2bc8e91c60", text: () => import("./assets-chunks/shop/cart/index.html.mjs").then(m => m.default)},
    "about/index.html": {size: 22310, hash: "d21bdc406d2a6e20", text: () => import("./assets-chunks/about/index.html.mjs").then(m => m.default)},
    "checkout/index.html": {size: 22464, hash: "6f7b3d4f2ca5d4f9", text: () => import("./assets-chunks/checkout/index.html.mjs").then(m => m.default)}
  },
};
