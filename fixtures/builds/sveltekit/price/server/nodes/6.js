

export const index = 6;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/shop/_page.svelte.js')).default;
export const imports = ["_app/immutable/nodes/6.VWNBmqxN.js","_app/immutable/chunks/9XOTBsMt.js","_app/immutable/chunks/CCcXZpiL.js","_app/immutable/chunks/Ba3YzUYq.js"];
export const stylesheets = [];
export const fonts = [];
