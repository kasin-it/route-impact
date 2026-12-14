import { P as ssrRenderAttrs, Q as ssrInterpolate, u as unref, G as ref, B as useSSRContext } from '../_/vue.mjs';

var _sfc_main = {
  __name: "Counter",
  __ssrInlineRender: true,
  setup(__props) {
    const n = ref(0);
    return (_ctx, _push, _parent, _attrs) => {
      _push(`<button${ssrRenderAttrs(_attrs)}>${ssrInterpolate(unref(n))}</button>`);
    };
  }
};
var _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("components/Counter.vue");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};

export { _sfc_main as _ };
//# sourceMappingURL=Counter-D9dy3_yN.mjs.map
