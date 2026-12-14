export const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	app_dir: "_app",
	app_path: "_app",
	assets: new Set([]),
	mime_types: {},
	client: {start:"_app/immutable/entry/start.CVHl1vbE.js",app:"_app/immutable/entry/app.C_X_kJqi.js",imports:["_app/immutable/entry/start.CVHl1vbE.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/DUTjbZNf.js","_app/immutable/chunks/D0Hyhf_w.js","_app/immutable/chunks/9XOTBsMt.js","_app/immutable/chunks/D3jGOB5q.js","_app/immutable/entry/app.C_X_kJqi.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
	
	nodes: [
		__memo(() => import('./nodes/0.js')),
		__memo(() => import('./nodes/1.js')),
		__memo(() => import('./nodes/2.js')),
		__memo(() => import('./nodes/3.js')),
		__memo(() => import('./nodes/4.js')),
		__memo(() => import('./nodes/5.js')),
		__memo(() => import('./nodes/6.js')),
		__memo(() => import('./nodes/7.js'))
	],
	remotes: {
		
	},
	routes: [
		{
			id: "/",
			pattern: /^\/$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 3 },
			endpoint: null
		},
		{
			id: "/about",
			pattern: /^\/about\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 4 },
			endpoint: null
		},
		{
			id: "/checkout",
			pattern: /^\/checkout\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 5 },
			endpoint: null
		},
		{
			id: "/shop",
			pattern: /^\/shop\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 6 },
			endpoint: null
		},
		{
			id: "/shop/cart",
			pattern: /^\/shop\/cart\/?$/,
			params: [],
			page: { layouts: [0,2,], errors: [1,,], leaf: 7 },
			endpoint: null
		}
	],
	prerendered_routes: new Set([]),
	matchers: async () => {
		return {};
	},
	server_assets: {}
}
})();
