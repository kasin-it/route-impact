import "../../../chunks/server.js";
import { t as Price } from "../../../chunks/Price.js";
// src/routes/shop/+page.svelte
function _page($$renderer) {
	$$renderer.push(`<!---->Shop `);
	Price($$renderer, { v: 500 });
	$$renderer.push(`<!---->`);
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map