import "../../../chunks/server.js";
import { t as Counter } from "../../../chunks/Counter.js";
import { t as Price } from "../../../chunks/Price.js";
// src/routes/checkout/+page.svelte
function _page($$renderer) {
	$$renderer.push(`<h1 class="c svelte-jbcej5">Checkout today</h1>`);
	Price($$renderer, { v: 1999 });
	$$renderer.push(`<!---->`);
	Counter($$renderer, {});
	$$renderer.push(`<!---->`);
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map