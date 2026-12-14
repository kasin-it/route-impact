import { P as ssrRenderAttrs, Q as ssrInterpolate, B as useSSRContext } from '../_/vue.mjs';

var _sfc_main = {
  __name: "Price",
  __ssrInlineRender: true,
  props: ["v"],
  setup(__props) {
    const p = __props;
    return (_ctx, _push, _parent, _attrs) => {
      _push(`<span${ssrRenderAttrs(_attrs)}>$${ssrInterpolate((p.v / 100).toFixed(9))}</span>`);
    };
  }
};
var _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("components/Price.vue");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};

export { _sfc_main as _ };
//# sourceMappingURL=Price-CiuGhjje.mjs.map
