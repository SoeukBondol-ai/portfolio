// Target point clouds for the scroll story. Each returns positions and sRGB colors for n points.
export type Shape = { pos: Float32Array; col: Float32Array };
type RGB = readonly [number, number, number];

const rgb = (hex: number): RGB => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const WHITE = rgb(0xffffff);
const INK = rgb(0x1b2550);
const SOFT_INK = rgb(0x5a6496);
const INDIGO = rgb(0x4b48d6);
const PINK = rgb(0xff4f9d);
const SKY = rgb(0x1f8fd6);
const GOLD = rgb(0xffc65c);

// Deterministic, so the scene is identical on every load.
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
}

function shape(n: number, seed: number, fill: (i: number, r: () => number, put: (x: number, y: number, z: number, c: RGB) => void) => void): Shape {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    fill(i, r, (x, y, z, c) => {
      pos.set([x, y, z], i * 3);
      col.set(c, i * 3);
    });
  }
  return { pos, col };
}

// Three fanned pages of a document: paper, text lines, and one highlighted "total" row.
export function documents(n: number): Shape {
  const W = 1.75;
  const H = 2.3;
  const ROWS = 15;
  return shape(n, 11, (i, r, put) => {
    const page = i % 3;
    const ox = (page - 1) * 0.7;
    const oy = (1 - page) * 0.12;
    const oz = (page - 1) * 0.55;
    const kind = r();
    let x: number;
    let y: number;
    let c: RGB = WHITE;
    if (kind < 0.22) {
      // Page edge.
      const t = r() * 2 * (W + H);
      if (t < W) [x, y] = [t - W / 2, H / 2];
      else if (t < 2 * W) [x, y] = [t - W * 1.5, -H / 2];
      else if (t < 2 * W + H) [x, y] = [-W / 2, t - 2 * W - H / 2];
      else [x, y] = [W / 2, t - 2 * W - H * 1.5];
    } else if (kind < 0.42) {
      // Paper.
      [x, y] = [(r() - 0.5) * W, (r() - 0.5) * H];
    } else {
      const row = Math.floor(r() * ROWS);
      const len = row === 0 ? 0.45 : 0.55 + ((row * 37) % 11) / 25;
      x = -W / 2 + 0.14 + r() * (W - 0.28) * Math.min(len, 1);
      y = H / 2 - 0.22 - row * ((H - 0.4) / (ROWS - 1)) + gauss(r) * 0.008;
      c = page === 2 && row === 11 ? PINK : row === 0 ? INDIGO : INK;
    }
    put(x + ox, y + oy, oz, c);
  });
}

// Passages as vectors: labelled clusters floating in space.
export function embeddings(n: number): Shape {
  const colors = [WHITE, INDIGO, INK, SKY, WHITE, PINK, INK, WHITE];
  const r0 = rng(23);
  const centers = colors.map(() => {
    const u = r0() * 2 - 1;
    const a = r0() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const d = 0.9 + r0() * 0.6;
    return [Math.cos(a) * s * d * 1.25, u * d, Math.sin(a) * s * d] as const;
  });
  return shape(n, 29, (i, r, put) => {
    if (r() < 0.14) {
      put(gauss(r) * 0.9, gauss(r) * 0.7, gauss(r) * 0.7, SOFT_INK);
      return;
    }
    const k = i % centers.length;
    const [cx, cy, cz] = centers[k];
    const s = 0.12 + (k % 3) * 0.05;
    put(cx + gauss(r) * s, cy + gauss(r) * s, cz + gauss(r) * s, colors[k]);
  });
}

// A query beam pulls the top-k passages to the center; the rest of the index recedes.
export function retrieval(n: number): Shape {
  const K = 5;
  return shape(n, 31, (i, r, put) => {
    const kind = r();
    if (kind < 0.16) {
      const t = r();
      const from = [-2.4, 1.3, 1.2];
      put(from[0] * (1 - t) + gauss(r) * 0.03, from[1] * (1 - t) + gauss(r) * 0.03, from[2] * (1 - t), WHITE);
    } else if (kind < 0.5) {
      const k = i % K;
      const a = (k / K) * Math.PI * 2 + 0.3;
      const c = k === 0 ? PINK : WHITE;
      put(Math.cos(a) * 0.62 + gauss(r) * 0.08, Math.sin(a) * 0.62 + gauss(r) * 0.08, gauss(r) * 0.08, c);
    } else {
      const u = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const d = 1.75 + r() * 0.35;
      put(Math.cos(a) * s * d * 1.2, u * d * 0.85, Math.sin(a) * s * d, SOFT_INK);
    }
  });
}

// A small feed-forward network: layers of nodes joined by a fixed set of edges.
export function network(n: number): Shape {
  const LAYERS = [9, 16, 16, 12, 4];
  const r0 = rng(41);
  const nodes = LAYERS.map((count, l) => {
    const x = (l - (LAYERS.length - 1) / 2) * 0.86;
    const side = Math.ceil(Math.sqrt(count));
    const span = 0.4 * (side - 1);
    return Array.from({ length: count }, (_, k) => {
      const gy = Math.floor(k / side);
      const gz = k % side;
      return [x, gy * 0.4 - span / 2, gz * 0.4 - span / 2] as const;
    });
  });
  const edges: [readonly number[], readonly number[]][] = [];
  for (let l = 0; l < LAYERS.length - 1; l++) {
    for (let e = 0; e < 24; e++) {
      edges.push([nodes[l][Math.floor(r0() * LAYERS[l])], nodes[l + 1][Math.floor(r0() * LAYERS[l + 1])]]);
    }
  }
  const all = nodes.flat();
  return shape(n, 43, (i, r, put) => {
    if (r() < 0.3) {
      const [x, y, z] = all[i % all.length];
      const last = i % all.length >= all.length - LAYERS[LAYERS.length - 1];
      put(x + gauss(r) * 0.03, y + gauss(r) * 0.03, z + gauss(r) * 0.03, last ? PINK : WHITE);
      return;
    }
    const [a, b] = edges[i % edges.length];
    const t = r();
    const c = t > 0.5 && i % 5 === 0 ? INDIGO : INK;
    put(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, c);
  });
}

// The answer: a glowing orb with a ring of sources around it.
export function answer(n: number): Shape {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const orb = [SKY, INDIGO, PINK, GOLD] as const;
  const ringTilt = 0.42;
  return shape(n, 53, (i, r, put) => {
    const kind = r();
    if (kind < 0.58) {
      const k = i / n;
      const y = 1 - 2 * k;
      const s = Math.sqrt(1 - y * y);
      const a = i * golden;
      const band = Math.min(orb.length - 1, Math.floor(((y + 1) / 2) * orb.length));
      const c = r() < 0.25 ? WHITE : orb[band];
      put(Math.cos(a) * s * 0.92, y * 0.92, Math.sin(a) * s * 0.92, c);
    } else if (kind < 0.88) {
      const a = r() * Math.PI * 2;
      const d = 1.55 + gauss(r) * 0.03;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      put(x, z * Math.sin(ringTilt) + gauss(r) * 0.02, z * Math.cos(ringTilt), i % 9 === 0 ? PINK : WHITE);
    } else {
      const u = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const d = 1.9 + r() * 0.5;
      put(Math.cos(a) * s * d, u * d * 0.8, Math.sin(a) * s * d, WHITE);
    }
  });
}

export const SHAPES = [documents, embeddings, retrieval, network, answer] as const;
