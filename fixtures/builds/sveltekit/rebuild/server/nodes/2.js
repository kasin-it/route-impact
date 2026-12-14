

export const index = 2;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/shop/_layout.svelte.js')).default;
export const imports = ["_app/immutable/nodes/2.B17XDt4a.js","_app/immutable/chunks/9XOTBsMt.js"];
export const stylesheets = [];
export const fonts = [];
