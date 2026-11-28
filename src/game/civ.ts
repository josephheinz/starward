// Civilization: colonies, buildings, tech research, policies, anomalies and Ascension.
import type { GameState } from "./engine";
import { ITEMS, ZONES, itemKey } from "./content";
import {
  BUILDINGS, BUILDING_GROWTH, COLONY_TRAVEL_S, RARES, SYS_TYPES, galaxyFor, systemsFor,
  type BuildingId, type Rare, type Res,
} from "./galaxy";
import { mult as effectMult } from "./sleeper";
import { POLICY_COOLDOWN_S, TECH_MAP, type PolicyId } from "./tech";

export type SysState = {
  scanned?: boolean;
  owned?: boolean;
  buildings?: (BuildingId | null)[];
  /** one construction at a time per colony */
  build?: { slot: number; id: BuildingId; progress: number };
  /** anomaly studied */
  resolved?: boolean;
  /** extra slots from anomalies */
  bonusSlots?: number;
};

/** the civilization: survives Supernova and Black Hole, reset by Ascension */
export type Civ = {
  v: 2;
  seed: number;
  /** number of systems in this galaxy */
  size: number;
  sys: Record<number, SysState>;
  /** colony ships in flight along a hyperlane */
  travel: { from: number; to: number; progress: number }[];
  res: Record<Rare, number>;
  techs: string[];
  /** research queue; the first entry is active */
  queue: string[];
  /** whether the active tech's cost has been paid */
  paid: boolean;
  progress: number;
  policies: PolicyId[];
  policyCd: number;
  /** Precursor Vaults sealed */
  sealed: number;
};

export function newCiv(ascensions = 0): Civ {
  return {
    v: 2, seed: Math.floor(Math.random() * 2 ** 31), size: systemsFor(ascensions), sys: {}, travel: [],
    res: { crystals: 0, plasma: 0, relics: 0, biomass: 0 },
    techs: [], queue: [], paid: false, progress: 0, policies: [], policyCd: 0, sealed: 0,
  };
}

const lv = (s: GameState, id: string) => s.levels[id] ?? 0;

export const galaxy = (s: GameState) => galaxyFor(s.civ.seed, s.civ.size);
export const civUnlocked = (s: GameState) => lv(s, "starcharts") > 0;
export const hasTech = (s: GameState, id: string) => s.civ.techs.includes(id);
export const hasPolicy = (s: GameState, id: PolicyId) => s.civ.policies.includes(id);
export const sysState = (s: GameState, id: number): SysState => s.civ.sys[id] ?? {};
const ownedIds = (s: GameState) => Object.keys(s.civ.sys).map(Number).filter((id) => s.civ.sys[id].owned);

/** finished (or, with building, under construction) buildings of a kind across the empire */
export function buildingCount(s: GameState, id: BuildingId, building = false) {
  let n = 0;
  for (const sid of ownedIds(s)) {
    const st = s.civ.sys[sid];
    for (const b of st.buildings ?? []) if (b === id) n++;
    if (building && st.build?.id === id) n++;
  }
  return n;
}
export const wonderBuilt = (s: GameState, id: BuildingId) => buildingCount(s, id) > 0;

export function slotCount(s: GameState, id: number) {
  const x = galaxy(s).systems[id];
  const extra = lv(s, "districts") + (sysState(s, id).bonusSlots ?? 0) + (wonderBuilt(s, "ring") ? 1 : 0);
  const trait = (x.traits.includes("lush") ? 1 : 0) - (x.traits.includes("barren") ? 1 : 0);
  return Math.max(1, x.slots + extra + trait);
}

/** the home colony appears with a Mine and a Lab once Star Charts is bought */
export function withHome(s: GameState): GameState {
  if (!civUnlocked(s)) return s;
  const home = galaxy(s).home;
  if (s.civ.sys[home]?.owned) return s;
  const buildings: (BuildingId | null)[] = Array(galaxy(s).systems[home].slots).fill(null);
  buildings[0] = "mine";
  buildings[1] = "lab";
  const techs = lv(s, "heritage") ? ["shipyards", "outposts", "civics"] : s.civ.techs;
  return { ...s, civ: { ...s.civ, techs, sys: { ...s.civ.sys, [home]: { scanned: true, owned: true, buildings } } } };
}

/** next to one of your colonies */
export const isFrontier = (s: GameState, id: number) => galaxy(s).systems[id].lanes.some((n) => s.civ.sys[n]?.owned);

// ---------- economy ----------

export function civStats(s: GameState) {
  const g = galaxy(s);
  let alloysPerSec = 0, sciencePerSec = 0, habitatPct = 0, colonies = 0;
  const rares: Record<Rare, number> = { crystals: 0, plasma: 0, relics: 0, biomass: 0 };
  const counts = {} as Record<BuildingId, number>;
  const mercantile = hasPolicy(s, "mercantile");
  for (const id of ownedIds(s)) {
    colonies++;
    const x = g.systems[id];
    const t = SYS_TYPES[x.type];
    const has = (tr: string) => x.traits.includes(tr as never);
    const storm = has("storms") ? 1.5 : 1;
    const rich = has("rich") ? 2 : 1;
    for (const b of s.civ.sys[id].buildings ?? []) {
      if (!b) continue;
      counts[b] = (counts[b] ?? 0) + 1;
      if (b === "mine") alloysPerSec += t.alloy * (has("volcanic") ? 2 : 1) * storm;
      if (b === "foundry") alloysPerSec += 3 * t.alloy * (has("volcanic") ? 2 : 1) * storm;
      if (b === "lab") sciencePerSec += 0.5 * t.science * (has("archive") ? 2 : 1) * storm;
      if (b === "habitat" && !mercantile) habitatPct += 0.03 * (has("garden") ? 2 : 1) * storm;
      if (b === "extractor") rares.crystals += 0.2 * rich * storm;
      if (b === "siphon") rares.plasma += 0.2 * rich * storm;
      if (b === "digsite") rares.relics += 0.3 * rich * storm;
      if (b === "farm") rares.biomass += 0.2 * rich * storm;
    }
  }
  const n = (id: BuildingId) => counts[id] ?? 0;
  alloysPerSec *= (hasPolicy(s, "industrial") ? 1.5 : 1) * (hasPolicy(s, "academic") ? 0.75 : 1) * 1.5 ** lv(s, "elder") * effectMult(s, "alloys");
  sciencePerSec *=
    (hasPolicy(s, "academic") ? 1.5 : 1) * (hasPolicy(s, "industrial") ? 0.75 : 1) * (hasPolicy(s, "militarist") ? 0.8 : 1) *
    (n("archive") ? 2 : 1) * 1.5 ** lv(s, "ancestral") * effectMult(s, "science");
  for (const r of RARES) rares[r] *= mercantile ? 2 : 1;
  if (hasTech(s, "lore")) rares.relics *= 2;

  const perColony = (0.1 + 0.05 * lv(s, "trade") + 0.1 * lv(s, "imperial")) * (hasPolicy(s, "isolation") ? 1.5 : 1);
  const bonus = (1 + colonies * perColony + habitatPct + 0.05 * s.civ.sealed) * (n("dyson") ? 3 : 1);
  return {
    alloysPerSec, sciencePerSec, rares, colonies, counts, bonus,
    fleetMult: (1 + 0.15 * n("shipyard")) * (hasPolicy(s, "militarist") ? 2 : 1),
    power: 3 * n("outpost"),
    researchSpeed: (n("archive") ? 2 : 1) * 1.25 ** lv(s, "swift"),
    buildSpeed: 1.4 ** lv(s, "automation") * (n("ring") ? 3 : 1) * (hasPolicy(s, "expansion") ? 0.67 : 1),
  };
}

// ---------- wallet ----------

export type Cost = Partial<Record<Res, number>>;
export const have = (s: GameState, r: Res) => (r === "alloys" ? s.alloys : r === "science" ? s.science : s.civ.res[r]);
export const canPay = (s: GameState, c: Cost) => Object.entries(c).every(([r, v]) => have(s, r as Res) >= v!);
function add(s: GameState, c: Cost, sign = 1): GameState {
  const res = { ...s.civ.res };
  let { alloys, science } = s;
  for (const [r, v] of Object.entries(c) as [Res, number][]) {
    if (r === "alloys") alloys += sign * v;
    else if (r === "science") science += sign * v;
    else res[r] += sign * v;
  }
  return { ...s, alloys, science, civ: { ...s.civ, res } };
}
export const pay = (s: GameState, c: Cost) => add(s, c, -1);

// ---------- scanning and colonies ----------

export const scanCost = (s: GameState) =>
  Math.ceil(
    5 * 1.45 ** Object.values(s.civ.sys).filter((x) => x.scanned).length * 0.7 ** lv(s, "survey") * (hasTech(s, "deepscan") ? 0.5 : 1),
  );
export const colonyCost = (s: GameState) =>
  Math.ceil(
    40 * 1.7 ** (civStats(s).colonies + s.civ.travel.length) * 0.8 ** lv(s, "prefab") * 0.7 ** lv(s, "routes") *
      (hasPolicy(s, "expansion") ? 0.5 : 1) * (hasPolicy(s, "isolation") ? 2 : 1),
  );

const setSys = (s: GameState, id: number, patch: SysState): GameState => ({
  ...s,
  civ: { ...s.civ, sys: { ...s.civ.sys, [id]: { ...s.civ.sys[id], ...patch } } },
});

export function canScan(s: GameState, id: number) {
  return civUnlocked(s) && !sysState(s, id).scanned && isFrontier(s, id) && s.science >= scanCost(s);
}
export function scan(s: GameState, id: number): GameState {
  if (!canScan(s, id)) return s;
  let next = setSys({ ...s, science: s.science - scanCost(s) }, id, { scanned: true });
  // Deep Scanners reveal the systems beyond too
  if (hasTech(s, "deepscan")) for (const n of galaxy(s).systems[id].lanes) next = setSys(next, n, { scanned: true });
  return next;
}

export const inFlight = (s: GameState, id: number) => s.civ.travel.some((t) => t.to === id);
export function canColonize(s: GameState, id: number) {
  const st = sysState(s, id);
  return !!st.scanned && !st.owned && !inFlight(s, id) && isFrontier(s, id) && s.alloys >= colonyCost(s);
}
/** launch a colony ship from an owned neighbour */
export function colonize(s: GameState, id: number): GameState {
  if (!canColonize(s, id)) return s;
  const from = galaxy(s).systems[id].lanes.find((n) => s.civ.sys[n]?.owned)!;
  const cost = colonyCost(s);
  return { ...s, alloys: s.alloys - cost, civ: { ...s.civ, travel: [...s.civ.travel, { from, to: id, progress: 0 }] } };
}

// ---------- construction ----------

export function buildCost(s: GameState, id: BuildingId): Cost {
  const def = BUILDINGS[id];
  if (def.wonder) return def.cost;
  const k = BUILDING_GROWTH ** buildingCount(s, id, true);
  return Object.fromEntries(Object.entries(def.cost).map(([r, v]) => [r, Math.ceil(v! * k)]));
}
export const buildTime = (s: GameState, sys: number, id: BuildingId) =>
  (BUILDINGS[id].time / civStats(s).buildSpeed) * (galaxy(s).systems[sys].traits.includes("storms") ? 2 : 1);

/** tech, planet type and one-per-galaxy rules; ignores cost */
export function buildable(s: GameState, sys: number, id: BuildingId) {
  const def = BUILDINGS[id];
  if (def.tech && !hasTech(s, def.tech)) return false;
  if (def.only && galaxy(s).systems[sys].type !== def.only) return false;
  if (def.wonder && buildingCount(s, id, true) > 0) return false;
  return true;
}
export function canBuild(s: GameState, sys: number, slot: number, id: BuildingId) {
  const st = sysState(s, sys);
  return (
    !!st.owned && !st.build && !(st.buildings ?? [])[slot] && slot < slotCount(s, sys) && buildable(s, sys, id) && canPay(s, buildCost(s, id))
  );
}
export function startBuild(s: GameState, sys: number, slot: number, id: BuildingId): GameState {
  if (!canBuild(s, sys, slot, id)) return s;
  return setSys(pay(s, buildCost(s, id)), sys, { build: { slot, id, progress: 0 } });
}
/** tear a building down to free its slot; wonders stay */
export function demolish(s: GameState, sys: number, slot: number): GameState {
  const st = sysState(s, sys);
  const b = st.buildings?.[slot];
  if (!b || BUILDINGS[b].wonder) return s;
  return setSys(s, sys, { buildings: st.buildings!.map((x, i) => (i === slot ? null : x)) });
}

// ---------- research ----------

export const techCost = (id: string): Cost => ({ science: TECH_MAP[id].cost, ...TECH_MAP[id].rare });
export const techTime = (s: GameState, id: string) => TECH_MAP[id].time / civStats(s).researchSpeed;

export function canQueue(s: GameState, id: string) {
  const t = TECH_MAP[id];
  const q = s.civ.queue;
  return civUnlocked(s) && !hasTech(s, id) && !q.includes(id) && t.requires.every((r) => hasTech(s, r) || q.includes(r));
}
export function queueTech(s: GameState, id: string): GameState {
  if (!canQueue(s, id)) return s;
  return { ...s, civ: { ...s.civ, queue: [...s.civ.queue, id] } };
}
/** drop a tech and anything queued that needs it; refunds the active one */
export function unqueueTech(s: GameState, id: string): GameState {
  if (!s.civ.queue.includes(id)) return s;
  const drop = new Set([id]);
  for (const q of s.civ.queue) if (TECH_MAP[q].requires.some((r) => drop.has(r))) drop.add(q);
  const activeDropped = drop.has(s.civ.queue[0]);
  let next = s;
  if (activeDropped && s.civ.paid) next = add(next, techCost(s.civ.queue[0]));
  return {
    ...next,
    civ: {
      ...next.civ,
      queue: s.civ.queue.filter((q) => !drop.has(q)),
      ...(activeDropped && { paid: false, progress: 0 }),
    },
  };
}
/** why the active tech isn't progressing */
export function techBlocked(s: GameState, id: string): string | null {
  if (hullBlocked(s, id)) return "Needs a Shipyard";
  if (s.civ.queue[0] === id && s.civ.paid) return null;
  if (!canPay(s, techCost(id))) return "Saving up";
  return null;
}

const hullBlocked = (s: GameState, id: string) => !!TECH_MAP[id].hull && !buildingCount(s, "shipyard");

function tickResearch(s: GameState, dt: number, speed: number): GameState {
  // a tech that can't start yet (no Shipyard, short on resources) steps aside for the next one that can
  const ready = (q: string) => !hullBlocked(s, q) && canPay(s, techCost(q)) && TECH_MAP[q].requires.every((r) => hasTech(s, r));
  if (!s.civ.paid && s.civ.queue.length > 1 && !ready(s.civ.queue[0])) {
    const i = s.civ.queue.findIndex(ready);
    if (i > 0) {
      const queue = [...s.civ.queue];
      const [next] = queue.splice(i, 1);
      s = { ...s, civ: { ...s.civ, queue: [next, ...queue] } };
    }
  }
  const id = s.civ.queue[0];
  if (!id) return s;
  let next = s;
  if (!s.civ.paid) {
    if (techBlocked(s, id)) return s;
    next = pay(s, techCost(id));
    next = { ...next, civ: { ...next.civ, paid: true, progress: 0 } };
  }
  const progress = next.civ.progress + (dt * speed) / TECH_MAP[id].time;
  if (progress < 1) return { ...next, civ: { ...next.civ, progress } };
  const hull = TECH_MAP[id].hull;
  return {
    ...next,
    hulls: hull && !next.hulls.includes(hull) ? [...next.hulls, hull] : next.hulls,
    civ: { ...next.civ, techs: [...next.civ.techs, id], queue: next.civ.queue.slice(1), paid: false, progress: 0 },
  };
}

// ---------- policies ----------

export const policySlots = (s: GameState) =>
  (hasTech(s, "civics") ? 1 : 0) + (hasTech(s, "bureaucracy") ? 1 : 0) + (hasTech(s, "federation") ? 1 : 0) + lv(s, "charter");

/** adopting starts a cooldown; repealing is free */
export function togglePolicy(s: GameState, id: PolicyId): GameState {
  const active = s.civ.policies;
  if (active.includes(id)) return { ...s, civ: { ...s.civ, policies: active.filter((p) => p !== id) } };
  if (active.length >= policySlots(s) || s.civ.policyCd > 0) return s;
  const cd = POLICY_COOLDOWN_S * (hasTech(s, "bureaucracy") ? 0.5 : 1);
  return { ...s, civ: { ...s.civ, policies: [...active, id], policyCd: cd } };
}

// ---------- anomalies ----------

export function canStudy(s: GameState, id: number) {
  const st = sysState(s, id);
  return !!st.scanned && !st.resolved && !!galaxy(s).systems[id].anomaly && hasTech(s, "xenology");
}

/** a one-time payout of some seconds of empire-wide income (with a floor), ×3 with Precursor Lore */
export function payout(s: GameState, kind: "alloys" | "science", sec: number) {
  const c = civStats(s);
  const k = hasTech(s, "lore") ? 3 : 1;
  return kind === "alloys" ? Math.max(100, sec * c.alloysPerSec) * k : Math.max(60, sec * c.sciencePerSec) * k;
}

export function studyAnomaly(s: GameState, id: number, option: 0 | 1): GameState {
  if (!canStudy(s, id)) return s;
  const a = galaxy(s).systems[id].anomaly!;
  const k = hasTech(s, "lore") ? 3 : 1;
  const alloys = (sec: number) => ({ alloys: payout(s, "alloys", sec) });
  const science = (sec: number) => ({ science: payout(s, "science", sec) });
  let next = setSys(s, id, { resolved: true });
  switch (`${a}:${option}`) {
    case "derelict:0": next = add(next, alloys(300)); break;
    case "derelict:1": next = add(next, science(300)); break;
    case "geode:0": next = add(next, { crystals: 60 * k }); break;
    case "geode:1": next = setSys(next, id, { bonusSlots: (sysState(next, id).bonusSlots ?? 0) + 1 }); break;
    case "signal:0":
      if (next.civ.queue.length && next.civ.paid) next = { ...next, civ: { ...next.civ, progress: Math.min(0.999, next.civ.progress + 0.5) } };
      else next = add(next, science(300));
      break;
    case "signal:1": {
      const g = galaxy(s);
      let frontier = [id];
      for (let hop = 0; hop < 2; hop++) {
        frontier = frontier.flatMap((f) => g.systems[f].lanes);
        for (const f of frontier) next = setSys(next, f, { scanned: true });
      }
      break;
    }
    case "cache:0": {
      const pool = ITEMS.filter((it) => ZONES.slice(0, s.fleet.maxZone + 1).some((z) => z.drops.includes(it.id)));
      const inv = { ...next.inv };
      for (let i = 0; i < 3; i++) {
        const key = itemKey(pool[Math.floor(Math.random() * pool.length)].id, 3);
        inv[key] = (inv[key] ?? 0) + 1;
      }
      next = { ...next, inv };
      break;
    }
    case "cache:1": next = add(next, alloys(480)); break;
    case "vault:0": next = add(next, { relics: 50 * k }); break;
    case "vault:1": next = { ...next, civ: { ...next.civ, sealed: next.civ.sealed + 1 } }; break;
    case "rift:0": next = add(next, { plasma: 60 * k }); break;
    case "rift:1": next = add(next, science(600)); break;
    case "lost:0":
      if (sysState(next, id).owned || inFlight(next, id)) next = add(next, { biomass: 60 * k });
      else {
        const buildings: (BuildingId | null)[] = Array(slotCount(next, id)).fill(null);
        buildings[0] = "habitat";
        next = setSys(next, id, { owned: true, buildings });
      }
      break;
    case "lost:1": next = add(next, { biomass: 60 * k }); break;
  }
  return next;
}

// ---------- tick ----------

export function tickCiv(s: GameState, dt: number, civ: ReturnType<typeof civStats>): GameState {
  if (!civUnlocked(s)) return s;
  const sys = { ...s.civ.sys };
  // construction
  for (const key of Object.keys(sys)) {
    const st = sys[+key];
    if (!st.build) continue;
    const progress = st.build.progress + dt / buildTime(s, +key, st.build.id);
    if (progress < 1) {
      sys[+key] = { ...st, build: { ...st.build, progress } };
    } else {
      const buildings = [...(st.buildings ?? [])];
      buildings[st.build.slot] = st.build.id;
      sys[+key] = { ...st, buildings, build: undefined };
    }
  }
  // colony ships
  const travel: Civ["travel"] = [];
  for (const t of s.civ.travel) {
    const progress = t.progress + dt / COLONY_TRAVEL_S;
    if (progress < 1) travel.push({ ...t, progress });
    else sys[t.to] = { ...sys[t.to], scanned: true, owned: true, buildings: [] };
  }
  const res = { ...s.civ.res };
  for (const r of RARES) res[r] += civ.rares[r] * dt;
  const next: GameState = {
    ...s,
    alloys: s.alloys + civ.alloysPerSec * dt,
    science: s.science + civ.sciencePerSec * dt,
    civ: { ...s.civ, sys, travel, res, policyCd: Math.max(0, s.civ.policyCd - dt) },
  };
  return tickResearch(next, dt, civ.researchSpeed);
}

// ---------- ascension ----------

export function legacyGain(s: GameState) {
  if (!wonderBuilt(s, "gate")) return 0;
  const c = civStats(s);
  const wonders = (["dyson", "ring", "archive", "gate"] as const).filter((w) => wonderBuilt(s, w)).length;
  return Math.floor((c.colonies + s.civ.techs.length + 10 * wonders) / 6);
}
