import { i as escape_html } from "./server.js";
// src/lib/Price.svelte
function Price($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { v } = $$props;
		$$renderer.push(`<span>$${escape_html((v / 100).toFixed(3))}</span>`);
	});
}
export { Price as t };

//# sourceMappingURL=Price.js.map