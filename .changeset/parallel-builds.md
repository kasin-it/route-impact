---
"route-impact": patch
---

Speed up large CLI comparisons by hashing both builds concurrently on multi-core machines. Reuse build detection work, stop CSS searches once a route matches, and capture independent static sites in parallel.
