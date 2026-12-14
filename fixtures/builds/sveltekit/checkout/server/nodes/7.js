

export const index = 7;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/shop/cart/_page.svelte.js')).default;
export const imports = ["_app/immutable/nodes/7.BF_a2DZN.js","_app/immutable/chunks/9XOTBsMt.js","_app/immutable/chunks/CCcXZpiL.js"];
export const stylesheets = [];
export const fonts = [];
