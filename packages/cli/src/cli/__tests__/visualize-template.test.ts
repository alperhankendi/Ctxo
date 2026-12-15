import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(resolve(here, '..', '..', '..', 'pages', 'visualize-template.html'), 'utf-8');

/** The text of the script element that starts with `openTag`. */
function script(openTag: string): string {
  const start = template.indexOf(openTag);
  if (start < 0) throw new Error(`script not found: ${openTag}`);
  return template.slice(start + openTag.length, template.indexOf('</script>', start));
}

interface LayoutInput {
  n: number;
  radius: Float32Array;
  group: Int32Array;
  src: Int32Array;
  dst: Int32Array;
}
interface Layout {
  tick(): boolean;
  move(node: number, x: number, y: number): void;
  positions(): Float32Array;
}

const workerSource = script('<script type="text/plain" id="layout-worker">');
const createLayout = new Function('self', `${workerSource}\nreturn createLayout;`)({}) as (input: LayoutInput) => Layout;

function settle(radius: number[], group: number[], edges: [number, number][]): { x: number; y: number }[] {
  const layout = createLayout({
    n: radius.length,
    radius: Float32Array.from(radius),
    group: Int32Array.from(group),
    src: Int32Array.from(edges, (e) => e[0]),
    dst: Int32Array.from(edges, (e) => e[1]),
  });
  for (let i = 0; i < 1000 && !layout.tick(); i++);
  const p = layout.positions();
  return radius.map((_, i) => ({ x: p[i * 2]!, y: p[i * 2 + 1]! }));
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('visualize template', () => {
  it('loads three.js at one pinned version, with an integrity hash for every file', () => {
    const map = JSON.parse(script('<script type="importmap">')) as {
      imports: Record<string, string>;
      integrity: Record<string, string>;
    };
    expect(Object.keys(map.imports).sort()).toEqual(['three/tsl', 'three/webgpu']);
    const urls = Object.keys(map.integrity);
    // three.webgpu.js itself imports three.core.js.
    expect(urls.map((u) => u.split('/').pop()).sort()).toEqual(['three.core.js', 'three.tsl.js', 'three.webgpu.js']);
    for (const url of Object.values(map.imports)) expect(urls).toContain(url);
    for (const url of urls) expect(url).toMatch(/^https:\/\/unpkg\.com\/three@\d+\.\d+\.\d+\/build\//);
    expect(new Set(urls.map((u) => u.split('/')[3])).size).toBe(1);
    for (const hash of Object.values(map.integrity)) expect(hash).toMatch(/^sha384-[A-Za-z0-9+/]{64}$/);
    expect(template).not.toMatch(/<script[^>]+src=/);
  });

  it('has an app script that parses', () => {
    const app = script('<script type="module">');
    expect(() => new Function(`return async function () {${app}\n}`)).not.toThrow();
  });
});

describe('visualize layout worker', () => {
  it('gives finite positions for an empty graph, a lone symbol, a recursive symbol and a cycle', () => {
    expect(settle([], [], [])).toEqual([]);
    for (const p of [
      ...settle([5], [-1], []),
      ...settle([5], [0], [[0, 0]]),
      ...settle([5, 5], [0, 0], [[0, 1], [1, 0], [0, 0]]),
    ]) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    }
  });

  it('keeps two communities apart and their symbols from overlapping', () => {
    // Two dense groups of 20 joined by one edge.
    const edges: [number, number][] = [[0, 20]];
    for (const base of [0, 20]) {
      for (let i = 1; i < 20; i++) edges.push([base + i, base], [base + i, base + (i * 7) % 20]);
    }
    const radius = Array.from({ length: 40 }, (_, i) => (i % 20 === 0 ? 24 : 5));
    const points = settle(radius, radius.map((_, i) => (i < 20 ? 0 : 1)), edges);

    for (let a = 0; a < 40; a++) {
      for (let b = a + 1; b < 40; b++) {
        expect(distance(points[a]!, points[b]!), `${a} and ${b}`).toBeGreaterThan(radius[a]! + radius[b]!);
      }
    }
    const center = (list: { x: number; y: number }[]) => ({
      x: list.reduce((sum, p) => sum + p.x, 0) / list.length,
      y: list.reduce((sum, p) => sum + p.y, 0) / list.length,
    });
    const first = center(points.slice(0, 20));
    const second = center(points.slice(20));
    const own = points.slice(0, 20).filter((p) => distance(p, first) < distance(p, second));
    expect(own.length).toBe(20);
  });

  it('packs symbols without edges around the graph', () => {
    const radius = Array.from({ length: 60 }, () => 5);
    const points = settle(radius, radius.map(() => 0), [[0, 1], [1, 2], [2, 3]]);
    const reach = Math.max(...points.slice(0, 4).map((p) => Math.hypot(p.x, p.y)));
    for (const p of points.slice(4)) expect(Math.hypot(p.x, p.y)).toBeGreaterThan(reach);
  });

  it('leaves a dragged symbol where it was dropped', () => {
    const layout = createLayout({
      n: 3,
      radius: new Float32Array([5, 5, 5]),
      group: new Int32Array([0, 0, 0]),
      src: new Int32Array([0, 1]),
      dst: new Int32Array([1, 2]),
    });
    layout.tick();
    layout.move(1, 400, -300);
    while (!layout.tick());
    expect(Array.from(layout.positions().slice(2, 4))).toEqual([400, -300]);
  });
});
