import { NODES, NODE_MAP, type NodeDef } from "./nodes";
import {
  ITEM_MAP, KILLS_TO_ADVANCE, LABS, RESPAWN_S, SHIP_MAP, ZONES,
  itemLevel, itemValue,
} from "./content";

/** pacing knobs, checked with scripts/sim.ts */
export const BAL = {
  /** energy ×(1 + darkTotal)^exp; Afterglow adds per level */
  darkBonusExp: 0.25,
  afterglowExp: 0.02,
  /** dark gain = (runEnergy / darkBase)^darkExp */
  darkBase: 3e6,
  darkExp: 0.4,
  /** singularity gain = (darkTotal / singBase)^singExp */
  singBase: 10,
  singExp: 0.3,
  labGrowth: 1.12,
  offlineCapS: 8 * 3600,
};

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
  /** dark matter: earned on Supernova, reset on Black Hole */
  dark: number;
  darkTotal: number;
  /** singularities: earned on Black Hole, never reset */
  sing: number;
  singTotal: number;
  runEnergy: number;
  levels: Record<string, number>;
  supernovas: number;
  blackHoles: number;
  labs: Record<string, LabState>;
  fleet: Fleet;
  /** copies owned per item id */
  items: Record<string, number>;
  ship: string;
  /** item id (or null) per slot of the current ship */
  equipped: (string | null)[];
  /** most recent loot, shown until ttl runs out */
  lastDrop: { id: string; level: number; ttl: number } | null;
  lastTick: number;
};

const SAVE_KEY = "starward-save-v2";

const emptySlots = (ship: string) => SHIP_MAP[ship].slots.map(() => null);

const newLabs = () => Object.fromEntries(LABS.map((l) => [l.id, { level: 0, progress: 0, alloc: 0 }]));
const newFleet = (): Fleet => ({ zone: 0, maxZone: 0, kills: ZONES.map(() => 0), enemyHp: ZONES[0].hp, hull: -1, downFor: 0 });

export function newGame(): GameState {
  return {
    energy: 0, matter: 0, dark: 0, darkTotal: 0, sing: 0, singTotal: 0, runEnergy: 0,
    levels: {}, supernovas: 0, blackHoles: 0,
    labs: newLabs(), fleet: newFleet(), items: {}, ship: "skiff", equipped: emptySlots("skiff"), lastDrop: null, lastTick: Date.now(),
  };
}

export const lv = (s: GameState, id: string) => s.levels[id] ?? 0;
export const labLevel = (s: GameState, id: string) => s.labs[id]?.level ?? 0;
export const labMult = (s: GameState, id: string) => 1 + LABS.find((l) => l.id === id)!.per * labLevel(s, id);
export const labTime = (baseTime: number, level: number) => baseTime * BAL.labGrowth ** level;
export const labUnlocked = (s: GameState, id: string) => {
  const def = LABS.find((l) => l.id === id)!;
  return !def.unlock || lv(s, def.unlock) > 0;
};

function gear(s: GameState, stat: "attack" | "hull" | "energy" | "matter") {
  let total = 0;
  for (const id of s.equipped) {
    if (!id) continue;
    const def = ITEM_MAP[id];
    if (def.stat === stat) total += itemValue(def, itemLevel(s.items[id] ?? 1));
  }
  return total;
}

export function stats(s: GameState) {
  const l = (id: string) => lv(s, id);
  const base = l("ignition") + l("cells") * 2 * 2 ** l("dyson") + l("fusion") * 20 + l("pulsar") * 250;
  const darkBonus = (1 + s.darkTotal) ** (BAL.darkBonusExp + BAL.afterglowExp * l("afterglow"));
  const wellBoost = 1 + 0.25 * l("well") * Math.log10(1 + s.matter);
  const global = 1.5 ** l("darkenergy") * darkBonus * 2 ** l("inflation");
  const mult =
    1.5 ** l("magnetar") * 1.6 ** l("exotic") * wellBoost * global * labMult(s, "fusion") * (1 + gear(s, "energy") / 100);
  const energyPerSec = base * mult;
  // Burst scales only the base tap; Corona adds a slice of passive income on top
  const tap = (1 + l("flare")) * global * labMult(s, "optics") * 2 ** l("burst") + energyPerSec * 0.005 * l("corona");
  const matterPerSec =
    (0.5 * l("accretion") + l("miner")) * 1.6 ** l("comet") * 1.5 ** l("darkflow") * labMult(s, "synthesis") *
    (1 + gear(s, "matter") / 100);
  const fleetMult = 1.4 ** l("armada") * 1.5 ** l("spaghetti");
  const attack = (5 + gear(s, "attack")) * labMult(s, "weapons") * 1.3 ** l("cannons") * 1.4 ** l("targeting") * fleetMult;
  const maxHull = (50 + gear(s, "hull")) * labMult(s, "shields") * 1.3 ** l("plating") * fleetMult;
  const power = (l("lab") ? 5 : 0) + 2 * l("capacitor") + 3 * l("darkreactor");
  const powerUsed = LABS.reduce((a, lab) => a + (s.labs[lab.id]?.alloc ?? 0), 0);
  return {
    energyPerSec, tap, matterPerSec, darkBonus,
    autoTaps: l("autopilot"),
    attack, maxHull, regen: maxHull * 0.03 * 1.4 ** l("nanobots"),
    power, powerUsed,
    researchSpeed: 2 ** l("dilation"),
    dropMult: labMult(s, "salvage"),
  };
}

// ---------- upgrades ----------

export const cost = (n: NodeDef, level: number) => Math.ceil(n.baseCost * n.growth ** level);

export function isUnlocked(s: GameState, n: NodeDef) {
  if (n.id === "remnant") return s.darkTotal > 0 || lv(s, "singcore") > 0;
  if (n.id === "singcore") return s.singTotal > 0;
  return n.requires.every((r) => lv(s, r) > 0);
}

/** some, but not all, prerequisites met: show as a hint */
export function isHinted(s: GameState, n: NodeDef) {
  if (n.id === "remnant") return lv(s, "collapse") > 0;
  if (n.id === "singcore") return lv(s, "horizon") > 0;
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
  return withStarters(next);
}

/** starter nodes granted by Remnant and Singularity */
function withStarters(s: GameState): GameState {
  const levels = { ...s.levels };
  if (levels.singcore && !levels.remnant) levels.remnant = 1;
  if (levels.remnant) {
    levels.ignition ||= 1;
    levels.accretion ||= 1;
    levels.lab ||= 1;
  }
  return { ...s, levels };
}

export function applyTap(s: GameState): GameState {
  const g = stats(s).tap;
  return { ...s, energy: s.energy + g, runEnergy: s.runEnergy + g };
}

// ---------- research ----------

/** change a lab's power by delta, limited by free power */
export function allocate(s: GameState, id: string, delta: number): GameState {
  if (!labUnlocked(s, id)) return s;
  const st = stats(s);
  const lab = s.labs[id];
  const free = st.power - st.powerUsed;
  const alloc = Math.max(0, Math.min(lab.alloc + delta, lab.alloc + free));
  return { ...s, labs: { ...s.labs, [id]: { ...lab, alloc } } };
}

function tickLabs(s: GameState, dt: number, speed: number): Record<string, LabState> {
  const labs = { ...s.labs };
  for (const def of LABS) {
    const lab = labs[def.id];
    if (!lab.alloc) continue;
    const rate = lab.alloc * speed;
    let { level, progress } = lab;
    let t = dt;
    // fill across several levels if dt is large
    while (t > 0) {
      const need = ((1 - progress) * labTime(def.baseTime, level)) / rate;
      if (t < need) {
        progress += (t * rate) / labTime(def.baseTime, level);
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

function rollDrop(s: GameState, zone: number, dropMult: number): GameState {
  const z = ZONES[zone];
  if (Math.random() >= z.drop * dropMult) return s;
  const id = z.drops[Math.floor(Math.random() * z.drops.length)];
  const copies = (s.items[id] ?? 0) + 1;
  return {
    ...s,
    items: { ...s.items, [id]: copies },
    equipped: fillEmpty(s.ship, s.equipped, id),
    lastDrop: { id, level: itemLevel(copies), ttl: 6 },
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
    next = rollDrop(next, f.zone, st.dropMult);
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
    labs: tickLabs(s, dt, st.researchSpeed),
    lastDrop: s.lastDrop && s.lastDrop.ttl > dt ? { ...s.lastDrop, ttl: s.lastDrop.ttl - dt } : null,
  };
  return tickFleet(next, dt, st);
}

/** simulate elapsed time in chunks so multipliers ramp */
export function advance(s: GameState, seconds: number): GameState {
  const total = Math.min(seconds, BAL.offlineCapS);
  const steps = Math.min(400, Math.max(1, Math.ceil(total)));
  let next = s;
  for (let i = 0; i < steps; i++) next = tick(next, total / steps);
  return next;
}

// ---------- prestige ----------

export function darkGain(s: GameState) {
  if (!lv(s, "collapse")) return 0;
  const mult = 1.2 ** lv(s, "echo") * 1.3 ** lv(s, "hawking") * labMult(s, "astrometrics");
  return Math.floor((s.runEnergy / BAL.darkBase) ** BAL.darkExp * mult);
}

const keepLayers = (s: GameState, layers: string[]) => {
  const kept: Record<string, number> = {};
  for (const n of NODES) if (layers.includes(n.layer) && s.levels[n.id]) kept[n.id] = s.levels[n.id];
  return kept;
};

/** resets the run; keeps dark and singularity layers, gear and sector progress */
export function supernova(s: GameState): GameState {
  const gain = darkGain(s);
  if (gain < 1) return s;
  const keepLabs = lv(s, "primordial") > 0;
  return withStarters({
    ...newGame(),
    dark: s.dark + gain,
    darkTotal: s.darkTotal + gain,
    sing: s.sing,
    singTotal: s.singTotal,
    supernovas: s.supernovas + 1,
    blackHoles: s.blackHoles,
    levels: keepLayers(s, ["dark", "sing"]),
    labs: keepLabs ? s.labs : newLabs(),
    items: s.items,
    ship: s.ship,
    equipped: s.equipped,
    fleet: { ...newFleet(), zone: s.fleet.zone, maxZone: s.fleet.maxZone, kills: s.fleet.kills, enemyHp: ZONES[s.fleet.zone].hp },
  });
}

export function singGain(s: GameState) {
  if (!lv(s, "horizon")) return 0;
  return Math.floor((s.darkTotal / BAL.singBase) ** BAL.singExp);
}

/** resets dark matter too; keeps singularity layer, plus gear and sectors with Wormhole */
export function blackHole(s: GameState): GameState {
  const gain = singGain(s);
  if (gain < 1) return s;
  const wormhole = lv(s, "wormhole") > 0;
  const fresh = newGame();
  return withStarters({
    ...fresh,
    dark: lv(s, "singcore") ? 10 : 0,
    darkTotal: lv(s, "singcore") ? 10 : 0,
    sing: s.sing + gain,
    singTotal: s.singTotal + gain,
    supernovas: s.supernovas,
    blackHoles: s.blackHoles + 1,
    levels: keepLayers(s, ["sing"]),
    labs: lv(s, "primordial") ? s.labs : fresh.labs,
    items: wormhole ? s.items : {},
    ship: wormhole ? s.ship : "skiff",
    equipped: wormhole ? s.equipped : emptySlots("skiff"),
    fleet: wormhole
      ? { ...fresh.fleet, zone: s.fleet.zone, maxZone: s.fleet.maxZone, kills: s.fleet.kills, enemyHp: ZONES[s.fleet.zone].hp }
      : fresh.fleet,
  });
}

// ---------- ships & gear ----------

export const shipUnlocked = (s: GameState, id: string) => s.fleet.maxZone >= SHIP_MAP[id].unlockZone;

/** put an item into the first empty slot of its type, if any */
function fillEmpty(ship: string, equipped: (string | null)[], id: string) {
  if (equipped.includes(id)) return equipped;
  const i = SHIP_MAP[ship].slots.findIndex((sl, j) => sl.type === ITEM_MAP[id].slot && !equipped[j]);
  if (i < 0) return equipped;
  const next = [...equipped];
  next[i] = id;
  return next;
}

/** equip into a given slot, or the first empty matching slot, or replace the weakest matching one */
export function equip(s: GameState, id: string, index?: number): GameState {
  const slots = SHIP_MAP[s.ship].slots;
  const type = ITEM_MAP[id].slot;
  let i = index ?? slots.findIndex((sl, j) => sl.type === type && !s.equipped[j]);
  if (i < 0) {
    const value = (j: number) => {
      const other = s.equipped[j];
      return other ? itemValue(ITEM_MAP[other], itemLevel(s.items[other])) : 0;
    };
    const matching = slots.map((sl, j) => j).filter((j) => slots[j].type === type);
    i = matching.sort((a, b) => value(a) - value(b))[0] ?? -1;
  }
  if (i < 0 || slots[i].type !== type) return s;
  const equipped = s.equipped.map((e) => (e === id ? null : e));
  equipped[i] = id;
  return { ...s, equipped };
}

export const unequip = (s: GameState, index: number): GameState => ({
  ...s,
  equipped: s.equipped.map((e, i) => (i === index ? null : e)),
});

/** fill every slot with the strongest items that fit */
export function autoEquip(s: GameState): GameState {
  const owned = Object.keys(s.items).sort(
    (a, b) => itemValue(ITEM_MAP[b], itemLevel(s.items[b])) - itemValue(ITEM_MAP[a], itemLevel(s.items[a])),
  );
  let equipped: (string | null)[] = emptySlots(s.ship);
  for (const id of owned) equipped = fillEmpty(s.ship, equipped, id);
  return { ...s, equipped };
}

/** switch ships, carrying over whatever still fits */
export function setShip(s: GameState, id: string): GameState {
  if (!shipUnlocked(s, id) || s.ship === id) return s;
  let equipped: (string | null)[] = emptySlots(id);
  for (const item of s.equipped) if (item) equipped = fillEmpty(id, equipped, item);
  return { ...s, ship: id, equipped };
}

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
    // older saves stored one item per slot type
    const ship = parsed.ship && SHIP_MAP[parsed.ship] ? parsed.ship : "skiff";
    let equipped: (string | null)[] = emptySlots(ship);
    const oldEquipped = parsed.equipped as unknown;
    const old: unknown[] = Array.isArray(oldEquipped) ? oldEquipped : Object.values((oldEquipped ?? {}) as Record<string, unknown>);
    for (const id of old) if (typeof id === "string" && ITEM_MAP[id]) equipped = fillEmpty(ship, equipped, id);
    const s: GameState = {
      ...base,
      ...parsed,
      ship,
      equipped,
      labs: { ...base.labs, ...parsed.labs },
      fleet: { ...base.fleet, ...parsed.fleet, kills: ZONES.map((_, i) => parsed.fleet?.kills?.[i] ?? 0) },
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
