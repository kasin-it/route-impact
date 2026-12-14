import * as server from '../entries/pages/checkout/_page.server.js';

export const index = 5;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/checkout/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/checkout/+page.server.js";
export const imports = ["_app/immutable/nodes/5.POpOhPpQ.js","_app/immutable/chunks/9XOTBsMt.js","_app/immutable/chunks/CCcXZpiL.js","_app/immutable/chunks/Cm3nfs6Q.js","_app/immutable/chunks/CcdnOQwV.js"];
export const stylesheets = ["_app/immutable/assets/5.Dmun_tqM.css"];
export const fonts = [];
