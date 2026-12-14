import "../../chunks/server.js";
import { t as Counter } from "../../chunks/Counter.js";
// src/routes/+page.svelte
function _page($$renderer) {
	$$renderer.push(`<h1>Home</h1>`);
	Counter($$renderer, {});
	$$renderer.push(`<!---->`);
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map