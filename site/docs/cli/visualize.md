---
title: "ctxo visualize"
description: "Generate an interactive dependency graph HTML."
---

# ctxo visualize

Produces a single HTML file showing the project's symbol graph, with
PageRank-weighted node sizing, dead code highlighting, architectural layer
coloring, cyclomatic complexity, and per-file git intent. The file opens in
your default browser by default.

The graph is drawn on the GPU with [three.js](https://threejs.org) (WebGPU,
with WebGL 2 as the fallback) and its layout runs in a web worker, so graphs of
more than 10,000 symbols can be panned, zoomed and filtered smoothly.

## Synopsis

```shell
ctxo visualize [options]
```

## Flags

| Flag | Default | Description |
| --- | --- | --- |
| `--max-nodes <N>` | all | Keep only the top N symbols by PageRank. Useful for very large graphs |
| `--output <path>` | `.ctxo/visualize.html` | Where to write the HTML file |
| `--no-browser` | `false` | Do not open the result in a browser |

## What is in the output

| Dimension | Source |
| --- | --- |
| Node size | PageRank score (`core/importance/pagerank-calculator.ts`) |
| Node color | Architectural layer (`core/overlay/architectural-overlay.ts`) |
| Dead-code badge | `find_dead_code` detector |
| Cyclomatic complexity | Per-symbol complexity stored in the index |
| Anti-pattern flag | Files with revert or churn anti-patterns |
| Edges | `imports`, `calls`, `extends`, `implements`, `uses`, `reads`, `writes`, `executes` |
| Arrows | Point from a symbol to what it depends on |

Each file's commit intent and anti-pattern history are embedded and shown in the
History tab of a selected symbol.

## Reading the graph

- **Direction.** Every edge ends in an arrowhead at its target: `A → B` means A
  depends on B. Arrowheads fade out when the whole of a large graph is in view
  and return as you zoom in.
- **Selection.** Click a symbol to fade everything except the symbol, its
  neighbors and the edges between them. Arrows move along those edges from
  source to target (they stand still when the system asks for reduced motion).
- **Parallel edges.** Several edges between the same two symbols (for example
  `imports` and `calls`, or a cycle) fan out, so each arrow stays visible.
- **Navigation.** Drag to pan, scroll or pinch to zoom, drag a symbol to move
  it. Zooming in names every symbol; the Labels slider decides which ones are
  named from afar.
- **Colors.** A node's fill is its architectural layer and its ring is its
  community; the Color switch shows only one of the two. The soft clouds mark
  the larger communities.
- **Outer ring.** Symbols without any edge are packed in a ring around the
  graph.

## Browser support

The page needs a browser with WebGPU or WebGL 2, and network access to
`unpkg.com`, from which it loads a pinned three.js version. The stats line in the
sidebar names the renderer in use. Add `?renderer=webgl` to the address to force
WebGL 2, for example when a graphics driver misbehaves.

## Examples

::: code-group
```shell [default]
ctxo visualize
```

```shell [large repo]
# Keep only the 200 most central symbols.
ctxo visualize --max-nodes 200
```

```shell [custom path, no browser]
ctxo visualize --output ./reports/graph.html --no-browser
```

```shell [CI artifact]
# Generate the HTML in a CI job; upload it as an artifact.
ctxo visualize --output artifacts/ctxo-graph.html --no-browser
```
:::

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | HTML written |
| `1` | No index found (run `ctxo index` first), or `--max-nodes` is not a positive integer |

## See also

- [`ctxo index`](./index.md) — must run before `visualize` has data.
- [`ctxo status`](./status.md) — verify the index before visualizing.
