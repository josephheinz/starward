// Star map: seeded galaxy generation, system types and colony buildings.

export type SysType = "rocky" | "ice" | "gas" | "ocean" | "ruins";

export const SYS_TYPES: Record<SysType, { name: string; color: string; slots: [number, number]; alloy: number; data: number; weight: number }> = {
  rocky: { name: "Rocky", color: "#d6a77a", slots: [2, 4], alloy: 1.5, data: 1, weight: 4 },
  ice: { name: "Ice", color: "#a5f3fc", slots: [2, 3], alloy: 0.75, data: 1.5, weight: 3 },
  gas: { name: "Gas giant", color: "#fcd34d", slots: [1, 3], alloy: 1.25, data: 1.25, weight: 3 },
  ocean: { name: "Ocean", color: "#60a5fa", slots: [3, 5], alloy: 1, data: 1, weight: 2 },
  ruins: { name: "Ruins", color: "#f472b6", slots: [1, 2], alloy: 0.5, data: 3, weight: 1 },
};

export type BuildingId = "mine" | "lab" | "habitat";

export const BUILDINGS: Record<BuildingId, { name: string; desc: string; cost: number; time: number }> = {
  mine: { name: "Mine", desc: "+1 alloy/s × planet yield", cost: 20, time: 30 },
  lab: { name: "Lab", desc: "+0.5 data/s × planet yield", cost: 30, time: 45 },
  habitat: { name: "Habitat", desc: "+3% energy and matter", cost: 60, time: 60 },
};
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
/** each building of a kind you own raises the next one's cost */
export const BUILDING_GROWTH = 1.3;

export const COLONY_TRAVEL_S = 25;

export type StarSystem = {
  id: number;
  name: string;
  /** position inside the map area */
  x: number;
  y: number;
  type: SysType;
  slots: number;
  lanes: number[];
};

export type Galaxy = { systems: StarSystem[]; home: number };

export const MAP_W = 940;
export const MAP_H = 780;
const COUNT = 36;
const MIN_DIST = 95;
const PAD = 40;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SYL_A = ["Ka", "Ve", "Or", "Tal", "Ny", "Sor", "Ix", "Bel", "Cy", "Dra", "Eph", "Lu", "Mor", "Qua", "Ren", "Tho", "Ul", "Zan"];
const SYL_B = ["ris", "ten", "vos", "ma", "lon", "dra", "nix", "ther", "ca", "rel", "phi", "dor", "sa", "gon", "lux", "ra"];
const SUFFIX = ["", "", "", " Prime", " II", " Minor", " Reach", " Deep"];

const cache = new Map<number, Galaxy>();

/** deterministic galaxy for a seed: scattered systems joined by nearest-neighbour hyperlanes, always connected */
export function galaxyFor(seed: number): Galaxy {
  const hit = cache.get(seed);
  if (hit) return hit;
  const r = rng(seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];

  const pts: { x: number; y: number }[] = [];
  for (let tries = 0; pts.length < COUNT && tries < 5000; tries++) {
    const p = { x: PAD + r() * (MAP_W - 2 * PAD), y: PAD + r() * (MAP_H - 2 * PAD) };
    if (pts.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= MIN_DIST)) pts.push(p);
  }

  const types = Object.entries(SYS_TYPES) as [SysType, (typeof SYS_TYPES)[SysType]][];
  const totalW = types.reduce((a, [, t]) => a + t.weight, 0);
  const names = new Set<string>();
  const systems: StarSystem[] = pts.map((p, id) => {
    let roll = r() * totalW;
    let type: SysType = "rocky";
    for (const [k, t] of types) if ((roll -= t.weight) < 0) { type = k; break; }
    const [lo, hi] = SYS_TYPES[type].slots;
    let name = "";
    do name = pick(SYL_A) + pick(SYL_B) + pick(SUFFIX); while (names.has(name));
    names.add(name);
    return { id, name, x: p.x, y: p.y, type, slots: lo + Math.floor(r() * (hi - lo + 1)), lanes: [] };
  });

  const dist = (a: number, b: number) => Math.hypot(systems[a].x - systems[b].x, systems[a].y - systems[b].y);
  const link = (a: number, b: number) => {
    if (a === b || systems[a].lanes.includes(b)) return;
    systems[a].lanes.push(b);
    systems[b].lanes.push(a);
  };
  // two nearest neighbours each
  for (const s of systems) {
    const near = systems.map((o) => o.id).filter((o) => o !== s.id).sort((a, b) => dist(s.id, a) - dist(s.id, b));
    link(s.id, near[0]);
    if (dist(s.id, near[1]) < MIN_DIST * 1.8) link(s.id, near[1]);
  }
  // join any disconnected clusters by their closest pair
  for (;;) {
    const seen = new Set([0]);
    const stack = [0];
    while (stack.length) {
      for (const n of systems[stack.pop()!].lanes) {
        if (!seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    if (seen.size === systems.length) break;
    let best: [number, number] = [0, 0];
    let bd = Infinity;
    for (const a of seen) for (const b of systems) if (!seen.has(b.id) && dist(a, b.id) < bd) [bd, best] = [dist(a, b.id), [a, b.id]];
    link(...best);
  }

  // home: the system nearest the right edge's middle (where the map attaches to the tree)
  const home = systems.reduce((a, b) => (Math.hypot(MAP_W - b.x, MAP_H / 2 - b.y) < Math.hypot(MAP_W - a.x, MAP_H / 2 - a.y) ? b : a)).id;
  systems[home].type = "rocky";
  systems[home].slots = 4;
  systems[home].name = "Cradle";

  const g = { systems, home };
  cache.set(seed, g);
  return g;
}
