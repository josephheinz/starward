// Star map: seeded galaxy generation, system types, traits, anomalies and colony buildings.

export type SysType = "rocky" | "ice" | "gas" | "ocean" | "ruins";
export type Rare = "crystals" | "plasma" | "relics" | "biomass";
export type Res = "alloys" | "science" | Rare;
export const RARES: Rare[] = ["crystals", "plasma", "relics", "biomass"];

export const RES_COLOR: Record<Res, string> = {
  alloys: "#fdba74",
  science: "#5eead4",
  crystals: "#a5f3fc",
  plasma: "#f0abfc",
  relics: "#fcd34d",
  biomass: "#bef264",
};

export const SYS_TYPES: Record<SysType, { name: string; color: string; slots: [number, number]; alloy: number; science: number; weight: number }> = {
  rocky: { name: "Rocky", color: "#d6a77a", slots: [2, 4], alloy: 1.5, science: 1, weight: 4 },
  ice: { name: "Ice", color: "#a5f3fc", slots: [2, 3], alloy: 0.75, science: 1.5, weight: 3 },
  gas: { name: "Gas giant", color: "#fcd34d", slots: [1, 3], alloy: 1.25, science: 1.25, weight: 3 },
  ocean: { name: "Ocean", color: "#60a5fa", slots: [3, 5], alloy: 1, science: 1, weight: 2 },
  ruins: { name: "Ruins", color: "#f472b6", slots: [1, 3], alloy: 0.5, science: 3, weight: 1.5 },
};

// ---------- traits ----------

export type TraitId = "lush" | "barren" | "volcanic" | "archive" | "rich" | "garden" | "storms" | "vault";

export const TRAITS: Record<TraitId, { name: string; desc: string; good: boolean }> = {
  lush: { name: "Lush", desc: "+1 building slot", good: true },
  barren: { name: "Barren", desc: "−1 building slot", good: false },
  volcanic: { name: "Volcanic", desc: "Mines and Foundries ×2", good: true },
  archive: { name: "Frozen Archive", desc: "Labs ×2", good: true },
  rich: { name: "Rich Deposits", desc: "Rare resource output ×2", good: true },
  garden: { name: "Garden World", desc: "Habitats ×2", good: true },
  storms: { name: "Ion Storms", desc: "All output ×1.5, construction ×0.5 speed", good: false },
  vault: { name: "Precursor Vault", desc: "Holds an anomaly", good: true },
};
const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];

// ---------- anomalies ----------

export type AnomalyId = "derelict" | "geode" | "signal" | "cache" | "vault" | "rift" | "lost";

/** payout: [what, seconds of your empire's current income] */
export type AnomalyOption = { label: string; desc: string; payout?: ["alloys" | "science", number] };
export const ANOMALIES: Record<AnomalyId, { name: string; text: string; options: [AnomalyOption, AnomalyOption] }> = {
  derelict: {
    name: "Derelict Hulk",
    text: "A dead warship drifts in a slow orbit.",
    options: [
      { label: "Salvage", desc: "Alloys: 5 min of your income", payout: ["alloys", 300] },
      { label: "Study", desc: "Science: 5 min of your income", payout: ["science", 300] },
    ],
  },
  geode: {
    name: "Crystal Geode",
    text: "A moon-sized geode, split open by an old impact.",
    options: [
      { label: "Mine it", desc: "+60 crystals" },
      { label: "Preserve", desc: "+1 building slot here" },
    ],
  },
  signal: {
    name: "Repeating Signal",
    text: "A beacon repeats the same prime sequence every 11 seconds.",
    options: [
      { label: "Decode", desc: "Finish half of the current research" },
      { label: "Trace", desc: "Scan every system within 2 jumps" },
    ],
  },
  cache: {
    name: "Pirate Cache",
    text: "Someone stashed weapons here and never came back.",
    options: [
      { label: "Plunder", desc: "3 random level 3 items" },
      { label: "Melt down", desc: "Alloys: 8 min of your income", payout: ["alloys", 480] },
    ],
  },
  vault: {
    name: "Precursor Vault",
    text: "A sealed door, older than the star it orbits.",
    options: [
      { label: "Open", desc: "+50 relics" },
      { label: "Seal", desc: "+5% energy and matter, forever" },
    ],
  },
  rift: {
    name: "Spatial Rift",
    text: "Space folds over itself, leaking hot plasma.",
    options: [
      { label: "Probe", desc: "+60 plasma" },
      { label: "Map", desc: "Science: 10 min of your income", payout: ["science", 600] },
    ],
  },
  lost: {
    name: "Lost Colony",
    text: "Survivors of an earlier expedition, still holding on.",
    options: [
      { label: "Welcome", desc: "Join your empire with a Habitat" },
      { label: "Supply", desc: "+60 biomass" },
    ],
  },
};
const ANOMALY_IDS = (Object.keys(ANOMALIES) as AnomalyId[]).filter((a) => a !== "vault");
const ANOMALY_CHANCE = 0.25;

// ---------- buildings ----------

export type BuildingId =
  | "mine" | "lab" | "habitat"
  | "shipyard" | "outpost" | "foundry" | "extractor" | "siphon" | "digsite" | "farm"
  | "dyson" | "archive" | "ring" | "gate";

export type BuildingDef = {
  name: string;
  desc: string;
  cost: Partial<Record<Res, number>>;
  time: number;
  /** tech that unlocks it */
  tech?: string;
  /** only on this planet type */
  only?: SysType;
  /** one per galaxy, does not grow in cost */
  wonder?: boolean;
};

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  mine: { name: "Mine", desc: "+1 alloy/s × planet yield", cost: { alloys: 20 }, time: 30 },
  lab: { name: "Lab", desc: "+0.5 science/s × planet yield", cost: { alloys: 30 }, time: 45 },
  habitat: { name: "Habitat", desc: "+3% energy and matter", cost: { alloys: 60 }, time: 60 },
  shipyard: { name: "Shipyard", desc: "Fleet attack and hull +15%. Needed to research hulls", cost: { alloys: 300 }, time: 120, tech: "shipyards" },
  outpost: { name: "Research Outpost", desc: "+3 research power", cost: { alloys: 250, science: 100 }, time: 120, tech: "outposts" },
  foundry: { name: "Foundry", desc: "+3 alloys/s × planet yield", cost: { alloys: 400 }, time: 150, tech: "industry", only: "rocky" },
  extractor: { name: "Crystal Extractor", desc: "+0.2 crystals/s", cost: { alloys: 500 }, time: 150, tech: "extraction", only: "ice" },
  siphon: { name: "Gas Siphon", desc: "+0.2 plasma/s", cost: { alloys: 500 }, time: 150, tech: "extraction", only: "gas" },
  digsite: { name: "Dig Site", desc: "+0.3 relics/s", cost: { alloys: 500, science: 200 }, time: 180, tech: "xenobiology", only: "ruins" },
  farm: { name: "Orbital Farm", desc: "+0.2 biomass/s", cost: { alloys: 500 }, time: 150, tech: "xenobiology", only: "ocean" },
  dyson: {
    name: "Dyson Swarm", desc: "Energy and matter ×3", wonder: true, tech: "megaengineering", time: 900,
    cost: { alloys: 4e4, plasma: 4000, crystals: 2000 },
  },
  ring: {
    name: "Orbital Ring", desc: "Construction ×3 faster, +1 slot on every colony", wonder: true, tech: "megaengineering", time: 900,
    cost: { alloys: 3e4, biomass: 3000, crystals: 3000 },
  },
  archive: {
    name: "Galactic Archive", desc: "Science ×2, research ×2 faster", wonder: true, tech: "archives", time: 900,
    cost: { alloys: 3e4, relics: 1500, crystals: 2000 },
  },
  gate: {
    name: "Stellar Gate", desc: "Opens the way to a new galaxy: Ascension", wonder: true, tech: "unification", time: 1800,
    cost: { alloys: 2e5, crystals: 1.5e4, plasma: 1.5e4, relics: 6000, biomass: 1.5e4 },
  },
};
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
/** each building of a kind you own raises the next one's cost */
export const BUILDING_GROWTH = 1.3;

export const COLONY_TRAVEL_S = 25;

// ---------- generation ----------

export type StarSystem = {
  id: number;
  name: string;
  /** position inside the map area */
  x: number;
  y: number;
  type: SysType;
  slots: number;
  lanes: number[];
  traits: TraitId[];
  anomaly?: AnomalyId;
};

export type Galaxy = { systems: StarSystem[]; home: number; w: number; h: number };

export const BASE_SYSTEMS = 36;
const BASE_W = 940;
const BASE_H = 780;
const MIN_DIST = 95;
const PAD = 40;

/** galaxy size grows with each Ascension */
export const systemsFor = (ascensions: number) => Math.min(BASE_SYSTEMS + 10 * ascensions, 86);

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

const cache = new Map<string, Galaxy>();

/** deterministic galaxy for a seed: scattered systems joined by nearest-neighbour hyperlanes, always connected */
export function galaxyFor(seed: number, count = BASE_SYSTEMS): Galaxy {
  const cacheKey = `${seed}:${count}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const r = rng(seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const scale = Math.sqrt(count / BASE_SYSTEMS);
  const w = Math.round(BASE_W * scale);
  const h = Math.round(BASE_H * scale);

  const pts: { x: number; y: number }[] = [];
  for (let tries = 0; pts.length < count && tries < 8000; tries++) {
    const p = { x: PAD + r() * (w - 2 * PAD), y: PAD + r() * (h - 2 * PAD) };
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
    // 0–2 traits; Lush and Barren never together
    const traits: TraitId[] = [];
    const n = r() < 0.5 ? 0 : r() < 0.7 ? 1 : 2;
    while (traits.length < n) {
      const t = pick(TRAIT_IDS);
      if (traits.includes(t) || (t === "lush" && traits.includes("barren")) || (t === "barren" && traits.includes("lush"))) continue;
      traits.push(t);
    }
    const anomaly = traits.includes("vault") ? "vault" : r() < ANOMALY_CHANCE ? pick(ANOMALY_IDS) : undefined;
    return { id, name, x: p.x, y: p.y, type, slots: lo + Math.floor(r() * (hi - lo + 1)), lanes: [], traits, anomaly };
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

  // home: a well-connected system near the right edge's middle (where the map attaches to the tree)
  const homeScore = (b: StarSystem) => Math.hypot(w - b.x, h / 2 - b.y) - 60 * Math.min(b.lanes.length, 3);
  const home = systems.reduce((a, b) => (homeScore(b) < homeScore(a) ? b : a)).id;
  Object.assign(systems[home], { type: "rocky", slots: 4, name: "Cradle", traits: [], anomaly: undefined });

  // every rare resource must be reachable: one of each special planet type within 3 jumps of home
  const hops = new Map([[home, 0]]);
  for (let q = [home]; q.length; ) {
    const next: number[] = [];
    for (const id of q) for (const n of systems[id].lanes) {
        if (hops.has(n)) continue;
        hops.set(n, hops.get(id)! + 1);
        next.push(n);
      }
    q = next;
  }
  const near = systems.filter((x) => x.id !== home && hops.get(x.id)! <= 3);
  const used = new Set<number>();
  for (const type of ["ice", "gas", "ocean", "ruins"] as SysType[]) {
    const have = near.find((x) => x.type === type && !used.has(x.id));
    if (have) {
      used.add(have.id);
      continue;
    }
    const pool = near.filter((x) => !used.has(x.id) && hops.get(x.id)! >= 2);
    const pickSys = pool.length ? pick(pool) : near.find((x) => !used.has(x.id));
    if (!pickSys) continue;
    const [lo, hi] = SYS_TYPES[type].slots;
    Object.assign(pickSys, { type, slots: lo + Math.floor(r() * (hi - lo + 1)) });
    used.add(pickSys.id);
  }

  const g = { systems, home, w, h };
  cache.set(cacheKey, g);
  return g;
}
