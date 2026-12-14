

export const index = 3;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_page.svelte.js')).default;
export const imports = ["_app/immutable/nodes/3.BM6LMPjq.js","_app/immutable/chunks/9XOTBsMt.js","_app/immutable/chunks/CCcXZpiL.js","_app/immutable/chunks/Cm3nfs6Q.js"];
export const stylesheets = [];
export const fonts = [];
