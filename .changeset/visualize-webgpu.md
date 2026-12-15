---
"@ctxo/cli": minor
---

`ctxo visualize` draws the graph on the GPU with three.js (WebGPU, WebGL 2 as the fallback) instead of vis-network, and its layout runs in a web worker, so graphs of more than 10,000 symbols stay smooth. Every edge ends in an arrowhead at its target, parallel edges and cycles fan out, and arrows move from source to target along the edges of the selected symbol. The page has a new look: lit nodes with a community ring, color clouds behind the larger communities, and reworked panels in both themes. The layer, community, anti-pattern and dead-code filters now combine. three.js is loaded from unpkg at a pinned version with integrity hashes; add `?renderer=webgl` to the address to force WebGL 2.
