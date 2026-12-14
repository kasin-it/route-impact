
export default {
  bootstrap: () => import('./main.server.mjs').then(m => m.default),
  baseHref: "/",
  criticalCssPlans: [[1,"/styles-QDRWXVLL.css",17,[],[],[[5,"body","{margin:7px}",[0]]]]],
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
    "index.csr.html": {size: 750, hash: "9627c14a5dbe5a3c", text: () => import("./assets-chunks/index.csr.html.mjs").then(m => m.default)},
    "index.server.html": {size: 941, hash: "33365fafddeee374", text: () => import("./assets-chunks/index.server.html.mjs").then(m => m.default)},
    "about/index.html": {size: 22310, hash: "78a85d19687d5cd4", text: () => import("./assets-chunks/about/index.html.mjs").then(m => m.default)},
    "checkout/index.html": {size: 22458, hash: "2c627efe5587b7dd", text: () => import("./assets-chunks/checkout/index.html.mjs").then(m => m.default)},
    "shop/cart/index.html": {size: 22311, hash: "c0958a68e1ab6201", text: () => import("./assets-chunks/shop/cart/index.html.mjs").then(m => m.default)},
    "shop/index.html": {size: 22442, hash: "b3d401742b0c2d68", text: () => import("./assets-chunks/shop/index.html.mjs").then(m => m.default)}
  },
};
