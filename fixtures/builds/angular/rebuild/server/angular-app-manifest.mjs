
export default {
  bootstrap: () => import('./main.server.mjs').then(m => m.default),
  baseHref: "/",
  criticalCssPlans: [[1,"/styles-24TWWJDQ.css",17,[],[],[[5,"body","{margin:1px}",[0]]]]],
  locale: undefined,
  routes: [
  {
    "renderMode": 2,
    "preload": [
      "chunk-D4rrjJrG.js",
      "chunk-DOiEE25m.js"
    ],
    "route": "/checkout"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-BDLtf732.js"
    ],
    "route": "/about"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-GLC6LYXQ.js",
      "chunk-DOiEE25m.js"
    ],
    "route": "/shop"
  },
  {
    "renderMode": 2,
    "preload": [
      "chunk-BGRCHidL.js"
    ],
    "route": "/shop/cart"
  }
],
  entryPointToBrowserMapping: undefined,
  assets: {
    "index.csr.html": {size: 750, hash: "e06cf55496e62467", text: () => import("./assets-chunks/index.csr.html.mjs").then(m => m.default)},
    "index.server.html": {size: 941, hash: "56b599dc6f1fad94", text: () => import("./assets-chunks/index.server.html.mjs").then(m => m.default)},
    "checkout/index.html": {size: 22458, hash: "5ac58b321c832fb3", text: () => import("./assets-chunks/checkout/index.html.mjs").then(m => m.default)},
    "shop/cart/index.html": {size: 22311, hash: "f6deb2f1cd4a4f5c", text: () => import("./assets-chunks/shop/cart/index.html.mjs").then(m => m.default)},
    "about/index.html": {size: 22310, hash: "131982f3528145ca", text: () => import("./assets-chunks/about/index.html.mjs").then(m => m.default)},
    "shop/index.html": {size: 22442, hash: "d5fc947ef0aef158", text: () => import("./assets-chunks/shop/index.html.mjs").then(m => m.default)}
  },
};
