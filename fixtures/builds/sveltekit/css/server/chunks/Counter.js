import { i as escape_html } from "./server.js";
// src/lib/Counter.svelte
function Counter($$renderer) {
	$$renderer.push(`<button>${escape_html(0)}</button>`);
}
export { Counter as t };

//# sourceMappingURL=Counter.js.map