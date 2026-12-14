

export const index = 0;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_layout.svelte.js')).default;
export const imports = ["_app/immutable/nodes/0.BIJyvnIT.js","_app/immutable/chunks/9XOTBsMt.js"];
export const stylesheets = ["_app/immutable/assets/0.CQiD_f7I.css"];
export const fonts = [];
