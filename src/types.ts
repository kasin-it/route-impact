import type { StylesResult } from './styles/index.ts';

/**
 * How an asset relates to a route.
 *
 * - `page`: the route's own code (its page/leaf module and what only it uses)
 * - `layout`: a layout segment the route renders inside
 * - `runtime`: framework/runtime code every page loads
 * - `client`: other client JS/CSS the route loads (shared chunks, components)
 * - `css`: stylesheets the route loads
 * - `server`: server-side code that renders or handles the route
 * - `prerender`: prerendered output for the route (HTML, RSC payload, data)
 */
export type AssetRole = 'page' | 'layout' | 'runtime' | 'client' | 'css' | 'server' | 'prerender';

/** One file a route depends on, as reported by a framework adapter. */
export interface RouteAsset {
  /** Path relative to the build directory, POSIX separators. */
  file: string;
  role: AssetRole;
  /** Layout or segment the asset belongs to, when the framework has segments (e.g. `app/shop/layout`). */
  segment?: string;
  /** For prerendered output of a dynamic route: the concrete address it was rendered for (`/blog/hello`). */
  page?: string;
}

export interface RouteInfo {
  /** The route pattern, e.g. `/checkout`, `/blog/[slug]`. */
  route: string;
  kind: 'page' | 'api' | 'other';
  assets: RouteAsset[];
}

/**
 * A file shared by many routes where the build gives no per-route split,
 * for example React Router's single `server/index.js`. A change to it can't be
 * attributed by file; the diff engine falls back to `//#region` markers and
 * `sourceRoutes` to narrow it down, and otherwise reports `indeterminate`.
 */
export interface OpaqueBundle {
  file: string;
  /** Source module path → routes that use it, for attributing changed `//#region` blocks. */
  sourceRoutes?: Record<string, string[]>;
}

/** What a framework adapter extracts from one build directory. */
export interface BuildModel {
  framework: string;
  frameworkVersion?: string;
  /** Absolute path of the build directory. */
  root: string;
  /** Absolute path of the project the build was made from, when the build records it. */
  projectDir?: string;
  /** Bundler, when known (`webpack`, `turbopack`, `vite`, `esbuild`). */
  bundler?: string;
  routes: RouteInfo[];
  /**
   * Stable names for hashed files, from the framework's manifests: relative
   * path → logical id (usually the source module, e.g. `src/app/checkout/checkout.ts`).
   * Files without one get a name derived by stripping the hash from the file name.
   */
  logicalIds: Map<string, string>;
  /** Strings that differ between otherwise identical builds (build ids, versions); replaced by a token before hashing. */
  volatileTokens: string[];
  /** Regex replacements applied to text files before hashing, for timestamps, random keys and similar. */
  volatilePatterns: Array<{ pattern: RegExp; replacement: string; files?: RegExp }>;
  /** Files to leave out entirely (global manifests whose content is per-build noise). */
  ignore: RegExp[];
  opaque: OpaqueBundle[];
  /** Per-route hashes the framework computed itself (Next.js Turbopack routes-hashes-manifest), used as a cross-check. */
  frameworkRouteHashes?: Record<string, string>;
  notes: string[];
}

export type RouteStatus = 'unchanged' | 'changed' | 'indeterminate' | 'added' | 'removed';

export type ChangeKind = 'modified' | 'added' | 'removed';

export interface AssetChange {
  /** Logical id of the asset (stable across builds). */
  id: string;
  /** File path in the head build (or base build when removed). */
  file: string;
  role: AssetRole;
  segment?: string;
  change: ChangeKind;
  /** Other routes that also load this asset in the head build. */
  sharedWith: string[];
  /** True when every route loads it. */
  global: boolean;
  /** Source modules whose code changed inside this asset, when it could be worked out. */
  sources?: string[];
  /** For prerendered output of a dynamic route: the concrete address (`/blog/hello`). */
  page?: string;
  /** For a stylesheet: the rules that changed, when they could be told apart. */
  rules?: string[];
  /** For opaque bundles: whether the change could be tied to this route. */
  attribution?: 'direct' | 'region' | 'unknown';
}

export interface RouteDiff {
  route: string;
  status: RouteStatus;
  /** Normalized file hashes. An added or removed route has only one side. */
  baseHash?: string;
  headHash?: string;
  /** Computed style hashes, when every sampled page on that side was captured successfully. */
  baseStyleHash?: string;
  headStyleHash?: string;
  /** Human-readable reasons, most specific first. */
  reasons: string[];
  changes: AssetChange[];
  /** For a dynamic route: the prerendered addresses whose output changed (`/blog/hello`). */
  pages?: string[];
  /** With the computed-styles check: whether the route's pages render with the same styles. */
  styles?: 'same' | 'different' | 'unknown';
  /** Framework's own per-route hash agreed / disagreed with our verdict (Next.js Turbopack only). */
  frameworkCheck?: 'agrees' | 'disagrees';
}

export interface DiffResult {
  schema: 'route-impact/diff-1';
  framework: string;
  frameworkVersion?: string;
  base: string;
  head: string;
  routes: RouteDiff[];
  /** Changed files no route references (server entry, middleware, global manifests...). */
  unattributed: Array<{ id: string; file: string; change: ChangeKind }>;
  summary: {
    changed: string[];
    indeterminate: string[];
    added: string[];
    removed: string[];
    unchanged: number;
  };
  notes: string[];
  /** The computed-styles check, when it was asked for (`--styles`). */
  styles?: StylesResult;
}
