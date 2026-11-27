import { NODES, NODE_MAP, type NodeDef } from "./nodes";
import {
  ITEM_MAP, KILLS_TO_ADVANCE, LABS, RESPAWN_S, SLOTS, ZONES,
  itemLevel, itemValue, type Slot,
} from "./content";

export type LabState = { level: number; progress: number; alloc: number };

export type Fleet = {
  zone: number;
  maxZone: number;
  kills: number[];
  enemyHp: number;
  /** -1 = repair to full on next tick */
  hull: number;
  downFor: number;
};

export type GameState = {
  energy: number;
  matter: number;
  dark: number;
  darkTotal: number;
  runEnergy: number;
  levels: Record<string, number>;
  supernovas: number;
  labs: Record<string, LabState>;
  fleet: Fleet;
  /** copies owned per item id */
  items: Record<string, number>;
  equipped: Partial<Record<Slot, string>>;
  /** most recent loot, shown until ttl runs out */
  lastDrop: { id: string; level: number; ttl: number } | null;
  lastTick: number;
};

const SAVE_KEY = "starward-save-v1";
const OFFLINE_CAP_S = 8 * 3600;

const newLabs = () => Object.fromEntries(LABS.map((l) => [l.id, { level: 0, progress: 0, alloc: 0 }]));
const newFleet = (): Fleet => ({ zone: 0, maxZone: 0, kills: ZONES.map(() => 0), enemyHp: ZONES[0].hp, hull: -1, downFor: 0 });

export function newGame(): GameState {
  return {
    energy: 0, matter: 0, dark: 0, darkTotal: 0, runEnergy: 0, levels: {}, supernovas: 0,
    labs: newLabs(), fleet: newFleet(), items: {}, equipped: {}, lastDrop: null, lastTick: Date.now(),
  };
}

export const lv = (s: GameState, id: string) => s.levels[id] ?? 0;
export const labLevel = (s: GameState, id: string) => s.labs[id]?.level ?? 0;
export const labMult = (s: GameState, id: string) => 1 + LABS.find((l) => l.id === id)!.per * labLevel(s, id);
export const labTime = (baseTime: number, level: number) => baseTime * 1.15 ** level;

function gear(s: GameState, stat: "attack" | "hull" | "energy" | "matter") {
  let total = 0;
  for (const slot of SLOTS) {
    const id = s.equipped[slot];
    if (!id) continue;
    const def = ITEM_MAP[id];
    if (def.stat === stat) total += itemValue(def, itemLevel(s.items[id] ?? 1));
  }
  return total;
}

export function stats(s: GameState) {
  const l = (id: string) => lv(s, id);
  const base = l("ignition") + l("cells") * 2 * 2 ** l("dyson") + l("fusion") * 15 + l("pulsar") * 150;
  const darkBonus = 1 + (l("afterglow") ? 0.15 : 0.1) * s.darkTotal;
  const wellBoost = 1 + 0.3 * l("well") * Math.log10(1 + s.matter);
  const mult =
    1.5 ** l("magnetar") * 2 ** l("exotic") * wellBoost * 2 ** l("darkenergy") * darkBonus *
    labMult(s, "fusion") * (1 + gear(s, "energy") / 100);
  const energyPerSec = base * mult;
  const tap =
    ((1 + l("flare")) * 2 ** l("darkenergy") * darkBonus * labMult(s, "optics") + energyPerSec * 0.02 * l("corona")) *
    3 ** l("burst");
  const matterPerSec =
    (0.5 * l("accretion") + l("miner")) * 2 ** l("comet") * 3 ** l("darkflow") * labMult(s, "synthesis") *
    (1 + gear(s, "matter") / 100);
  const attack = (5 + gear(s, "attack")) * labMult(s, "weapons") * 1.5 ** l("cannons");
  const maxHull = (50 + gear(s, "hull")) * labMult(s, "shields") * 1.5 ** l("plating");
  const power = (l("lab") ? 5 : 0) + 3 * l("capacitor") + 5 * l("darkreactor");
  const powerUsed = LABS.reduce((a, lab) => a + (s.labs[lab.id]?.alloc ?? 0), 0);
  return {
    energyPerSec, tap, matterPerSec, mult, darkBonus,
    autoTaps: 2 * l("autopilot"),
    attack, maxHull, regen: maxHull * 0.04,
    power, powerUsed,
  };
}

// ---------- upgrades ----------

export const cost = (n: NodeDef, level: number) => Math.ceil(n.baseCost * n.growth ** level);

export function isUnlocked(s: GameState, n: NodeDef) {
  if (n.id === "remnant") return s.darkTotal > 0;
  return n.requires.every((r) => lv(s, r) > 0);
}

/** some, but not all, prerequisites met: show as a hint */
export function isHinted(s: GameState, n: NodeDef) {
  if (n.id === "remnant") return lv(s, "collapse") > 0;
  return n.requires.some((r) => lv(s, r) > 0);
}

export function canBuy(s: GameState, n: NodeDef) {
  const level = lv(s, n.id);
  return isUnlocked(s, n) && level < n.max && s[n.currency] >= cost(n, level);
}

export function buy(s: GameState, id: string, maxTimes = 1): GameState {
  const n = NODE_MAP[id];
  let next = s;
  for (let i = 0; i < maxTimes && canBuy(next, n); i++) {
    const level = lv(next, id);
    next = { ...next, [n.currency]: next[n.currency] - cost(n, level), levels: { ...next.levels, [id]: level + 1 } };
  }
  if (id === "remnant" && lv(next, "remnant")) next = withRemnant(next);
  return next;
}

const withRemnant = (s: GameState): GameState => ({
  ...s,
  levels: { ...s.levels, ignition: 1, accretion: 1, lab: 1 },
});

export function applyTap(s: GameState): GameState {
  const g = stats(s).tap;
  return { ...s, energy: s.energy + g, runEnergy: s.runEnergy + g };
}

// ---------- research ----------

/** change a lab's power by delta, limited by free power */
export function allocate(s: GameState, id: string, delta: number): GameState {
  const st = stats(s);
  const lab = s.labs[id];
  const free = st.power - st.powerUsed;
  const alloc = Math.max(0, Math.min(lab.alloc + delta, lab.alloc + free));
  return { ...s, labs: { ...s.labs, [id]: { ...lab, alloc } } };
}

function tickLabs(s: GameState, dt: number): Record<string, LabState> {
  const labs = { ...s.labs };
  for (const def of LABS) {
    const lab = labs[def.id];
    if (!lab.alloc) continue;
    let { level, progress } = lab;
    let t = dt;
    // fill across several levels if dt is large
    while (t > 0) {
      const need = (1 - progress) * labTime(def.baseTime, level) / lab.alloc;
      if (t < need) {
        progress += (t * lab.alloc) / labTime(def.baseTime, level);
        break;
      }
      t -= need;
      level++;
      progress = 0;
    }
    labs[def.id] = { ...lab, level, progress };
  }
  return labs;
}

// ---------- fleet ----------

export function setZone(s: GameState, zone: number): GameState {
  if (zone > s.fleet.maxZone) return s;
  return { ...s, fleet: { ...s.fleet, zone, enemyHp: ZONES[zone].hp } };
}

function rollDrop(s: GameState, zone: number): GameState {
  const z = ZONES[zone];
  if (Math.random() >= z.drop) return s;
  const id = z.drops[Math.floor(Math.random() * z.drops.length)];
  const copies = (s.items[id] ?? 0) + 1;
  const level = itemLevel(copies);
  const slot = ITEM_MAP[id].slot;
  return {
    ...s,
    items: { ...s.items, [id]: copies },
    equipped: s.equipped[slot] ? s.equipped : { ...s.equipped, [slot]: id },
    lastDrop: { id, level, ttl: 6 },
  };
}

function tickFleet(s: GameState, dt: number, st: ReturnType<typeof stats>): GameState {
  if (!lv(s, "hangar")) return s;
  const f = { ...s.fleet };
  if (f.hull < 0) f.hull = st.maxHull;
  if (f.downFor > 0) {
    f.downFor -= dt;
    if (f.downFor <= 0) f.hull = st.maxHull;
    return { ...s, fleet: f };
  }
  const z = ZONES[f.zone];
  f.enemyHp -= st.attack * dt;
  f.hull = Math.min(st.maxHull, f.hull + st.regen * dt) - z.atk * dt;

  let next: GameState = { ...s, fleet: f };
  if (f.enemyHp <= 0) {
    f.enemyHp = z.hp;
    f.kills = f.kills.map((k, i) => (i === f.zone ? k + 1 : k));
    if (f.zone === f.maxZone && f.zone < ZONES.length - 1 && f.kills[f.zone] >= KILLS_TO_ADVANCE) f.maxZone++;
    next = {
      ...next,
      energy: next.energy + z.energy,
      runEnergy: next.runEnergy + z.energy,
      matter: next.matter + z.matter,
    };
    next = rollDrop(next, f.zone);
  } else if (f.hull <= 0) {
    f.hull = 0;
    f.downFor = RESPAWN_S;
    f.enemyHp = z.hp;
  }
  return next;
}

// ---------- loop ----------

export function tick(s: GameState, dt: number): GameState {
  const st = stats(s);
  const energyGain = (st.energyPerSec + st.autoTaps * st.tap) * dt;
  const next: GameState = {
    ...s,
    energy: s.energy + energyGain,
    runEnergy: s.runEnergy + energyGain,
    matter: s.matter + st.matterPerSec * dt,
    labs: tickLabs(s, dt),
    lastDrop: s.lastDrop && s.lastDrop.ttl > dt ? { ...s.lastDrop, ttl: s.lastDrop.ttl - dt } : null,
  };
  return tickFleet(next, dt, st);
}

/** simulate elapsed time in chunks so multipliers ramp */
export function advance(s: GameState, seconds: number): GameState {
  const total = Math.min(seconds, OFFLINE_CAP_S);
  const steps = Math.min(400, Math.max(1, Math.ceil(total)));
  let next = s;
  for (let i = 0; i < steps; i++) next = tick(next, total / steps);
  return next;
}

// ---------- supernova ----------

export function darkGain(s: GameState) {
  if (!lv(s, "collapse")) return 0;
  return Math.floor(Math.sqrt(s.runEnergy / 1e6) * 1.5 ** lv(s, "echo"));
}

/** resets energy, matter, non-dark upgrades and research; keeps dark matter, gear and sector progress */
export function supernova(s: GameState): GameState {
  const gain = darkGain(s);
  if (gain < 1) return s;
  const kept: Record<string, number> = {};
  for (const n of NODES) if (n.permanent && s.levels[n.id]) kept[n.id] = s.levels[n.id];
  const fresh: GameState = {
    ...newGame(),
    dark: s.dark + gain,
    darkTotal: s.darkTotal + gain,
    supernovas: s.supernovas + 1,
    levels: kept,
    items: s.items,
    equipped: s.equipped,
    fleet: { ...newFleet(), zone: s.fleet.zone, maxZone: s.fleet.maxZone, kills: s.fleet.kills, enemyHp: ZONES[s.fleet.zone].hp },
  };
  return kept.remnant ? withRemnant(fresh) : fresh;
}

export const equip = (s: GameState, id: string): GameState => ({
  ...s,
  equipped: { ...s.equipped, [ITEM_MAP[id].slot]: id },
});

// ---------- persistence ----------

export function save(s: GameState) {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...s, lastTick: Date.now() }));
}

export function load(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return newGame();
    const base = newGame();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const s: GameState = {
      ...base,
      ...parsed,
      labs: { ...base.labs, ...parsed.labs },
      fleet: { ...base.fleet, ...parsed.fleet },
    };
    return { ...advance(s, (Date.now() - s.lastTick) / 1000), lastTick: Date.now() };
  } catch {
    return newGame();
  }
}

export const wipe = () => localStorage.removeItem(SAVE_KEY);

// ---------- formatting ----------

const SUFFIXES = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];

export function fmt(n: number): string {
  if (!isFinite(n)) return "∞";
  if (n < 10) return n.toFixed(n < 1 && n > 0 ? 2 : 1).replace(/\.0+$/, "");
  if (n < 1000) return Math.floor(n).toString();
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier >= SUFFIXES.length) return n.toExponential(2).replace("+", "");
  const v = n / 1000 ** tier;
  return `${v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)}${SUFFIXES[tier]}`;
}
