import { PassThrough } from "node:stream";
import { createReadableStreamFromReadable } from "@react-router/node";
import { Links, Meta, Outlet, Scripts, ServerRouter, UNSAFE_withComponentProps } from "react-router";
import { isbot } from "isbot";
import { renderToPipeableStream } from "react-dom/server";
import { jsx, jsxs } from "react/jsx-runtime";
import { useState } from "react";
// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, flags) => {
	let target = Object.setPrototypeOf({}, null);
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return flags & 2 ? target : Object.preventExtensions(target);
};
// node_modules/@react-router/dev/dist/config/defaults/entry.server.node.tsx
var entry_server_node_exports = /* @__PURE__ */ __exportAll({
	default: () => handleRequest,
	streamTimeout: () => streamTimeout
});
var streamTimeout = 5e3;
function handleRequest(request, responseStatusCode, responseHeaders, routerContext, loadContext) {
	if (request.method.toUpperCase() === "HEAD") return new Response(null, {
		status: responseStatusCode,
		headers: responseHeaders
	});
	return new Promise((resolve, reject) => {
		let shellRendered = false;
		let userAgent = request.headers.get("user-agent");
		let readyOption = userAgent && isbot(userAgent) || routerContext.isSpaMode ? "onAllReady" : "onShellReady";
		let timeoutId = setTimeout(() => abort(), 6e3);
		const { pipe, abort } = renderToPipeableStream(/* @__PURE__ */ jsx(ServerRouter, {
			context: routerContext,
			url: request.url
		}), {
			[readyOption]() {
				shellRendered = true;
				const body = new PassThrough({ final(callback) {
					clearTimeout(timeoutId);
					timeoutId = void 0;
					callback();
				} });
				const stream = createReadableStreamFromReadable(body);
				responseHeaders.set("Content-Type", "text/html");
				pipe(body);
				resolve(new Response(stream, {
					headers: responseHeaders,
					status: responseStatusCode
				}));
			},
			onShellError(error) {
				reject(error);
			},
			onError(error) {
				responseStatusCode = 500;
				if (shellRendered) console.error(error);
			}
		});
	});
}
// app/root.jsx
var root_exports = /* @__PURE__ */ __exportAll({ default: () => root_default });
var root_default = UNSAFE_withComponentProps(function Root() {
	return /* @__PURE__ */ jsxs("html", { children: [/* @__PURE__ */ jsxs("head", { children: [/* @__PURE__ */ jsx(Meta, {}), /* @__PURE__ */ jsx(Links, {})] }), /* @__PURE__ */ jsxs("body", { children: [
		/* @__PURE__ */ jsx("nav", { children: "Nav" }),
		/* @__PURE__ */ jsx(Outlet, {}),
		/* @__PURE__ */ jsx(Scripts, {})
	] })] });
});
// app/components/Counter.jsx
function Counter() {
	const [n, s] = useState(0);
	return /* @__PURE__ */ jsx("button", {
		onClick: () => s(n + 1),
		children: n
	});
}
// app/routes/home.jsx
var home_exports = /* @__PURE__ */ __exportAll({ default: () => home_default });
var home_default = UNSAFE_withComponentProps(function Home() {
	return /* @__PURE__ */ jsxs("main", { children: [/* @__PURE__ */ jsx("h1", { children: "Home" }), /* @__PURE__ */ jsx(Counter, {})] });
});
// app/components/Price.jsx
function Price({ v }) {
	return /* @__PURE__ */ jsxs("span", { children: ["$", (v / 100).toFixed(3)] });
}
// app/routes/checkout.jsx
var checkout_exports = /* @__PURE__ */ __exportAll({
	default: () => checkout_default,
	loader: () => loader
});
async function loader() {
	return { total: 1999 };
}
var checkout_default = UNSAFE_withComponentProps(function Checkout({ loaderData }) {
	return /* @__PURE__ */ jsxs("main", { children: [
		/* @__PURE__ */ jsx("h1", { children: "Checkout today" }),
		/* @__PURE__ */ jsx(Price, { v: loaderData.total }),
		/* @__PURE__ */ jsx(Counter, {})
	] });
});
// app/routes/about.jsx
var about_exports = /* @__PURE__ */ __exportAll({ default: () => about_default });
var about_default = UNSAFE_withComponentProps(function About() {
	return /* @__PURE__ */ jsx("main", { children: /* @__PURE__ */ jsx("h1", { children: "About" }) });
});
// app/routes/shop-layout.jsx
var shop_layout_exports = /* @__PURE__ */ __exportAll({ default: () => shop_layout_default });
var shop_layout_default = UNSAFE_withComponentProps(function L() {
	return /* @__PURE__ */ jsxs("section", { children: [/* @__PURE__ */ jsx("h2", { children: "Shop" }), /* @__PURE__ */ jsx(Outlet, {})] });
});
// app/routes/shop.jsx
var shop_exports = /* @__PURE__ */ __exportAll({ default: () => shop_default });
var shop_default = UNSAFE_withComponentProps(function Shop() {
	return /* @__PURE__ */ jsxs("main", { children: ["Shop ", /* @__PURE__ */ jsx(Price, { v: 500 })] });
});
// app/routes/cart.jsx
var cart_exports = /* @__PURE__ */ __exportAll({ default: () => cart_default });
var cart_default = UNSAFE_withComponentProps(function Cart() {
	return /* @__PURE__ */ jsx("main", { children: "Cart" });
});
// \0virtual:react-router/server-manifest
var server_manifest_default = {
	"entry": {
		"module": "/assets/entry.client-mHghW1cv.js",
		"imports": ["/assets/jsx-runtime-BAqRlXkp.js"],
		"css": []
	},
	"routes": {
		"root": {
			"id": "root",
			"parentId": void 0,
			"path": "",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/root-BLN9Pq6s.js",
			"imports": ["/assets/jsx-runtime-BAqRlXkp.js"],
			"css": ["/assets/root-TZrNw7dA.css"],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/home": {
			"id": "routes/home",
			"parentId": "root",
			"path": void 0,
			"index": true,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/home-AFmbNvcp.js",
			"imports": ["/assets/jsx-runtime-BAqRlXkp.js", "/assets/Counter-PXOJc5c6.js"],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/checkout": {
			"id": "routes/checkout",
			"parentId": "root",
			"path": "checkout",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": true,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/checkout-DfEQ4Moq.js",
			"imports": [
				"/assets/jsx-runtime-BAqRlXkp.js",
				"/assets/Counter-PXOJc5c6.js",
				"/assets/Price-DHd4mJgh.js"
			],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/about": {
			"id": "routes/about",
			"parentId": "root",
			"path": "about",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/about-BWnpxJSz.js",
			"imports": ["/assets/jsx-runtime-BAqRlXkp.js"],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/shop-layout": {
			"id": "routes/shop-layout",
			"parentId": "root",
			"path": void 0,
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/shop-layout-CdT6j-T7.js",
			"imports": ["/assets/jsx-runtime-BAqRlXkp.js"],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/shop": {
			"id": "routes/shop",
			"parentId": "routes/shop-layout",
			"path": "shop",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/shop-BLd_XnQt.js",
			"imports": ["/assets/jsx-runtime-BAqRlXkp.js", "/assets/Price-DHd4mJgh.js"],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/cart": {
			"id": "routes/cart",
			"parentId": "routes/shop-layout",
			"path": "shop/cart",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/cart-BXLUxKWc.js",
			"imports": ["/assets/jsx-runtime-BAqRlXkp.js"],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		}
	},
	"url": "/assets/manifest-dd84788f.js",
	"version": "dd84788f",
	"sri": void 0
};
// \0virtual:react-router/server-build
var assetsBuildDirectory = "build/client";
var basename = "/";
var future = {
	"unstable_customRouteDiscovery": false,
	"unstable_enableNodeReadableStream": false,
	"unstable_optimizeDeps": false
};
var ssr = true;
var unstable_apiOnly = false;
var unstable_apiServerOrigin = void 0;
var isSpaMode = false;
var prerender = ["/about"];
var routeDiscovery = {
	"mode": "lazy",
	"manifestPath": "/__manifest"
};
var publicPath = "/";
var entry = { module: entry_server_node_exports };
var routes = {
	"root": {
		id: "root",
		parentId: void 0,
		path: "",
		index: void 0,
		caseSensitive: void 0,
		module: root_exports
	},
	"routes/home": {
		id: "routes/home",
		parentId: "root",
		path: void 0,
		index: true,
		caseSensitive: void 0,
		module: home_exports
	},
	"routes/checkout": {
		id: "routes/checkout",
		parentId: "root",
		path: "checkout",
		index: void 0,
		caseSensitive: void 0,
		module: checkout_exports
	},
	"routes/about": {
		id: "routes/about",
		parentId: "root",
		path: "about",
		index: void 0,
		caseSensitive: void 0,
		module: about_exports
	},
	"routes/shop-layout": {
		id: "routes/shop-layout",
		parentId: "root",
		path: void 0,
		index: void 0,
		caseSensitive: void 0,
		module: shop_layout_exports
	},
	"routes/shop": {
		id: "routes/shop",
		parentId: "routes/shop-layout",
		path: "shop",
		index: void 0,
		caseSensitive: void 0,
		module: shop_exports
	},
	"routes/cart": {
		id: "routes/cart",
		parentId: "routes/shop-layout",
		path: "shop/cart",
		index: void 0,
		caseSensitive: void 0,
		module: cart_exports
	}
};
var allowedActionOrigins = false;
export { allowedActionOrigins, server_manifest_default as assets, assetsBuildDirectory, basename, entry, future, isSpaMode, prerender, publicPath, routeDiscovery, routes, ssr, unstable_apiOnly, unstable_apiServerOrigin };
