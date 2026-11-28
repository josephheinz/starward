"use client";

import { useSyncExternalStore } from "react";

/** one parallax layer: a large tile of randomly placed stars; sizes differ so the tiles never line up */
type Layer = { tile: number; stars: number; size: [number, number]; alpha: [number, number]; depth: number };
const LAYERS: Layer[] = [
  { tile: 1031, stars: 320, size: [0.4, 0.9], alpha: [0.15, 0.45], depth: 0.08 },
  { tile: 1409, stars: 110, size: [0.7, 1.2], alpha: [0.35, 0.7], depth: 0.2 },
  { tile: 1777, stars: 28, size: [1.1, 1.7], alpha: [0.65, 0.95], depth: 0.4 },
];
/** sparse planets on huge tiles, between the far and near stars */
type PlanetLayer = { tile: number; planets: number; radius: [number, number]; depth: number };
const PLANETS: PlanetLayer[] = [
  { tile: 2903, planets: 3, radius: [4, 9], depth: 0.12 },
  { tile: 3607, planets: 2, radius: [10, 20], depth: 0.28 },
];
/** parallax depth of every background layer, in background-image order */
export const SKY_DEPTHS = [...LAYERS.map((l) => l.depth), ...PLANETS.map((l) => l.depth)];
const TILES = [...LAYERS.map((l) => l.tile), ...PLANETS.map((l) => l.tile)];

/** small seeded PRNG so the sky is the same every load */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// muted bodies: rocky, icy, rusty, gas
const PALETTE = ["150 140 128", "120 140 160", "160 112 92", "176 160 128", "112 128 120", "140 120 160"];

function paintPlanets(layer: PlanetLayer, seed: number) {
  const c = document.createElement("canvas");
  c.width = c.height = layer.tile;
  const g = c.getContext("2d")!;
  const r = rng(seed);
  for (let i = 0; i < layer.planets; i++) {
    const rad = layer.radius[0] + (layer.radius[1] - layer.radius[0]) * r();
    const x = rad * 3 + r() * (layer.tile - rad * 6), y = rad * 3 + r() * (layer.tile - rad * 6);
    const col = PALETTE[Math.floor(r() * PALETTE.length)];
    const gas = r() < 0.45;
    const ring = gas && r() < 0.35;
    const phase = 0.3 + r() * 0.45;
    const tilt = (r() - 0.5) * 0.8;
    // light from one side: the shadow is the same disc, offset away from it
    const lx = Math.cos(r() * Math.PI * 2), ly = Math.sin(r() * Math.PI * 2);
    const ringPath = (front: boolean) => {
      g.save();
      g.translate(x, y);
      g.rotate(tilt);
      g.strokeStyle = `rgb(${col} / 0.45)`;
      g.lineWidth = Math.max(1, rad * 0.18);
      g.beginPath();
      g.ellipse(0, 0, rad * 1.9, rad * 0.5, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
      g.stroke();
      g.restore();
    };
    if (ring) ringPath(false);
    g.save();
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = `rgb(${col} / 0.85)`;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    if (gas) {
      for (let b = 0; b < 4; b++) {
        g.fillStyle = `rgb(0 0 0 / ${0.08 + r() * 0.1})`;
        g.fillRect(x - rad, y - rad + (b + 0.3 + r() * 0.4) * (rad / 2), rad * 2, rad * (0.12 + r() * 0.15));
      }
    }
    g.fillStyle = "rgb(8 9 14 / 0.82)";
    g.beginPath();
    g.arc(x - lx * rad * phase, y - ly * rad * phase, rad * 1.05, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (ring) ringPath(true);
  }
  return c.toDataURL("image/png");
}

function paint(layer: Layer, seed: number) {
  const c = document.createElement("canvas");
  c.width = c.height = layer.tile;
  const g = c.getContext("2d")!;
  const r = rng(seed);
  const lerp = ([a, b]: [number, number], t: number) => a + (b - a) * t;
  for (let i = 0; i < layer.stars; i++) {
    const x = r() * layer.tile, y = r() * layer.tile;
    // most stars are faint; a few are bright
    const t = r() ** 2.5;
    const tint = r();
    const rgb = tint < 0.15 ? "255 228 200" : tint < 0.35 ? "205 220 255" : "255 255 255";
    g.fillStyle = `rgb(${rgb} / ${lerp(layer.alpha, t)})`;
    g.beginPath();
    g.arc(x, y, lerp(layer.size, t), 0, Math.PI * 2);
    g.fill();
  }
  return c.toDataURL("image/png");
}

type Sky = { image: string };

/** background size and position for a camera: anchored on the world point at screen center, so zoom never jumps */
export function skyLayout(view: { x: number; y: number; s: number }, w: number, h: number) {
  const cx = (w / 2 - view.x) / view.s, cy = (h / 2 - view.y) / view.s;
  const scale = SKY_DEPTHS.map((k) => view.s ** k);
  return {
    backgroundSize: TILES.map((t, i) => `${t * scale[i]}px ${t * scale[i]}px`).join(", "),
    backgroundPosition: SKY_DEPTHS.map((k, i) => `${w / 2 - cx * k * scale[i]}px ${h / 2 - cy * k * scale[i]}px`).join(", "),
  };
}
let cached: Sky | null = null;
function getSky(): Sky {
  if (!cached) {
    const urls = [...LAYERS.map((l, i) => paint(l, 7919 * (i + 1))), ...PLANETS.map((l, i) => paintPlanets(l, 104729 * (i + 1)))];
    cached = { image: urls.map((u) => `url(${u})`).join(", ") };
  }
  return cached;
}
const noop = () => () => {};

/** background-image and background-size for the sky, painted once on the client (null while server-rendering) */
export const useStarfield = () => useSyncExternalStore(noop, getSky, () => null);
