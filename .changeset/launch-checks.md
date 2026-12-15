---
"route-impact": patch
---

The e2e selector now discovers newly added tests, joins list entries to reports across targets, and keeps tests when a route mapping is stale or computed styles differ. The reporter accepts the runner's read-only results.

Computed styles can use fully prerendered Angular pages directly. Built-in Next.js error pages no longer make an otherwise stable browser check inconclusive. Plain HTML checkpoints can safely use the project root.

Concrete URLs now match omitted optional parameters, catch-all routes and SvelteKit route groups during verification and test selection.
