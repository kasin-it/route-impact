---
"route-impact": minor
---

Compare normalized file hashes and computed style hashes per route. JSON reports expose hashes for each available side, including added and removed routes. Saved checkpoints reuse validated hashes, and older checkpoints still work.

Speed up build comparisons by scanning for asset extensions first and parsing shared imports once per build.
