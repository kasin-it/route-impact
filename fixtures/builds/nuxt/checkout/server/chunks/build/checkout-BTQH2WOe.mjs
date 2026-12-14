import { _ as _sfc_main$1 } from './Price-C6aJsYOl.mjs';
import { _ as _sfc_main$2 } from './Counter-D9dy3_yN.mjs';
import { _ as _plugin_vue_export_helper_default } from '../virtual/entry.mjs';
import { P as ssrRenderAttrs, g as ssrRenderComponent, B as useSSRContext } from '../_/vue.mjs';
import '../nitro/nitro.mjs';
import 'unhead/server';
import 'unhead/legacy';
import 'unhead/plugins';
import 'node:http';
import 'node:https';
import 'node:events';
import 'node:buffer';
import 'node:fs';
import 'node:path';
import 'node:crypto';
import 'node:url';
import '../routes/renderer.mjs';
import 'vue-bundle-renderer/runtime';
import 'nostics';
import 'devalue';
import 'nostics/formatters/ansi';
import 'vue-router';
import 'unhead/utils';

var _sfc_main = {};
function _sfc_ssrRender(_ctx, _push, _parent, _attrs) {
  _push(`<main${ssrRenderAttrs(_attrs)} data-v-c1d5d0ae><h1 class="c" data-v-c1d5d0ae>Checkout today</h1>`);
  _push(ssrRenderComponent(_sfc_main$1, { v: 1999 }, null, _parent));
  _push(ssrRenderComponent(_sfc_main$2, null, null, _parent));
  _push(`</main>`);
}
var _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("pages/checkout.vue");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
var checkout_default = /* @__PURE__ */ _plugin_vue_export_helper_default(_sfc_main, [["ssrRender", _sfc_ssrRender], ["__scopeId", "data-v-c1d5d0ae"]]);

export { checkout_default as default };
//# sourceMappingURL=checkout-BTQH2WOe.mjs.map
