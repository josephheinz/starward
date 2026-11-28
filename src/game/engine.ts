import Decimal, { type DecimalSource } from "break_infinity.js";
import { CURRENCY_NAME, NODES, NODE_MAP, type NodeDef } from "./nodes";
import { civStats, newCiv, tickCiv, withHome, legacyGain, type Civ } from "./civ";
import { TECHS } from "./tech";
import { TITHE } from "./gods";
import { newSleeper, tickSleeper, sleeperEnergyMult, sleeperDarkMult, stirsReady, canSacrifice, acolytes, assigned, mult as effectMult, type SleeperState } from "./sleeper";
import { CHALLENGES, CHALLENGE_GOAL, type ChallengeId } from "./challenges";
import {
  ITEM_MAP, KILLS_TO_ADVANCE, LABS, RESPAWN_S, SHIP_MAP, ZONES,
  BASE_ITEM_CAP, ITEM_CAP_PER_FORGE, itemKey, keyValue, parseKey,
} from "./content";

/** pacing knobs, checked with scripts/sim.ts */
export const BAL = {
  /** energy ×(1 + darkTotal)^exp; Afterglow adds per level */
  darkBonusExp: 0.25,
  afterglowExp: 0.02,
  /** dark gain = (runEnergy / darkBase)^darkExp */
  darkBase: 3e6,
  darkExp: 0.4,
  /** entropy gain = (darkTotal / entropyBase)^entropyExp */
  entropyBase: 10,
  entropyExp: 0.3,
  /** dark matter from Supernova ×(1 + entropy total)^entropyPullExp */
  entropyPullExp: 0.4,
  labGrowth: 1.12,
  /** softcaps: past start, growth is raised to power */
  energyCap: [1e15, 0.5] as const,
  darkCap: [1e6, 0.5] as const,
  entropyCap: [1e4, 0.5] as const,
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

export { Decimal };
const D = (v: DecimalSource) => new Decimal(v);
/** currencies that can grow without bound: stored as Decimal, never Infinity */
export const BIG = ["energy", "matter", "runEnergy", "dark", "darkTotal", "entropy", "entropyTotal", "aether", "aetherTotal", "whispers"] as const;
type Big = (typeof BIG)[number];
/** past start, x grows as start·(x/start)^power */
export const softcap = (x: Decimal, [start, power]: readonly [number, number]) =>
  x.lte(start) ? x : x.div(start).pow(power).mul(start);
const isBig = (k: string): k is Big => (BIG as readonly string[]).includes(k);

export type GameState = {
  energy: Decimal;
  matter: Decimal;
  /** dark matter: earned on Supernova, reset on Black Hole */
  dark: Decimal;
  darkTotal: Decimal;
  /** entropy: earned on Black Hole, never reset */
  entropy: Decimal;
  entropyTotal: Decimal;
  /** civilization: survives Supernova and Black Hole, reset by Ascension */
  alloys: number;
  science: number;
  civ: Civ;
  /** legacy: earned on Ascension, never reset */
  legacy: number;
  legacyTotal: number;
  ascensions: number;
  /** hulls researched at a Shipyard, kept forever */
  hulls: string[];
  /** aether: earned on Big Bang, never reset */
  aether: Decimal;
  aetherTotal: Decimal;
  /** the Sleeper: whispers and its systems never reset */
  whispers: Decimal;
  sleeper: SleeperState;
  bangs: number;
  /** automation switches and prestige thresholds (gain ≥ total × at) */
  auto: { buy: boolean; dark: boolean; entropy: boolean; lab: boolean; nova: boolean; hole: boolean; forge: boolean; novaAt: number; holeAt: number };
  autoClock: number;
  challenge: ChallengeId | null;
  challengesDone: ChallengeId[];
  /** every node ever bought: stays named and in view after resets */
  seen: string[];
  runEnergy: Decimal;
  levels: Record<string, number>;
  supernovas: number;
  blackHoles: number;
  labs: Record<string, LabState>;
  fleet: Fleet;
  /** copies owned per item id */
  /** unequipped gear: count per "id:level" */
  inv: Record<string, number>;
  ship: string;
  /** "id:level" key (or null) per slot of the current ship */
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
    energy: D(0), matter: D(0), dark: D(0), darkTotal: D(0), entropy: D(0), entropyTotal: D(0), runEnergy: D(0),
    alloys: 0, science: 0, civ: newCiv(), legacy: 0, legacyTotal: 0, ascensions: 0, hulls: [], aether: D(0), aetherTotal: D(0), bangs: 0, whispers: D(0), sleeper: newSleeper(),
    auto: { buy: true, dark: true, entropy: true, lab: true, nova: true, hole: true, forge: true, novaAt: 0.5, holeAt: 0.5 },
    autoClock: 0, challenge: null, challengesDone: [], seen: [],
    levels: {}, supernovas: 0, blackHoles: 0,
    labs: newLabs(), fleet: newFleet(), inv: {}, ship: "skiff", equipped: emptySlots("skiff"), lastDrop: null, lastTick: Date.now(),
  };
}

export const lv = (s: GameState, id: string) => s.levels[id] ?? 0;
export const labLevel = (s: GameState, id: string) => s.labs[id]?.level ?? 0;
export const labMult = (s: GameState, id: string) =>
  s.challenge === "darkage" ? 1 : 1 + LABS.find((l) => l.id === id)!.per * labLevel(s, id);
export const labTime = (baseTime: number, level: number) => baseTime * BAL.labGrowth ** level;
export const labUnlocked = (s: GameState, id: string) => {
  const def = LABS.find((l) => l.id === id)!;
  return !def.unlock || lv(s, def.unlock) > 0;
};

function gear(s: GameState, stat: "attack" | "hull" | "energy" | "matter") {
  if (s.challenge === "drydock") return 0;
  let total = 0;
  for (const key of s.equipped) {
    if (!key) continue;
    if (parseKey(key).def.stat === stat) total += keyValue(key);
  }
  return total;
}

export function stats(s: GameState) {
  const l = (id: string) => lv(s, id);
  const base = l("ignition") + l("cells") * 2 * 2 ** l("dyson") + l("fusion") * 20 + l("pulsar") * 250 + l("neutron") * 5000;
  const levelsOwned = Object.values(s.levels).reduce((a, b) => a + b, 0);
  const simulation = 1 + 0.001 * l("simulation") * levelsOwned;
  // challenges switch off every prestige bonus
  const ch = s.challenge;
  const raw = ch !== null;
  const darkBonus = raw ? D(1) : s.darkTotal.add(1).pow(BAL.darkBonusExp + BAL.afterglowExp * l("afterglow"));
  const wellBoost = 1 + 0.25 * l("well") * s.matter.add(1).log10();
  const civ = civStats(s);
  const civBonus = raw ? 1 : civ.bonus;
  const global = (raw ? D(1) : darkBonus.mul(1.5 ** l("darkenergy") * 2 ** l("inflation") * 1.3 ** l("halo") * sleeperEnergyMult(s))).mul(simulation);
  const mult = global.mul(
    1.5 ** l("magnetar") * 1.6 ** l("exotic") * wellBoost * labMult(s, "fusion") * (1 + gear(s, "energy") / 100) * civBonus *
      (l("overdrive") ? 0.5 : 1) * (l("equilibrium") ? 3 : 1),
  );
  const linear = mult.mul(base);
  const energyPerSec = softcap(linear.gt(1) ? linear.pow(1 + 0.02 * l("tenth")) : linear, BAL.energyCap);
  // Burst scales only the base tap; Corona adds a slice of passive income on top
  const tap =
    ch === "silence"
      ? D(0)
      : global
          .mul((1 + l("flare")) * labMult(s, "optics") * 2 ** l("burst"))
          .add(energyPerSec.mul(0.005 * l("corona")))
          .mul((l("overdrive") ? 10 : 1) * (l("equilibrium") ? 0.2 : 1) * effectMult(s, "tap"));
  const matterPerSec = D(0.5 * l("accretion") + l("miner"))
    .mul(1.6 ** l("comet") * (raw ? 1 : 1.5 ** l("darkflow")) * labMult(s, "synthesis"))
    .mul((1 + gear(s, "matter") / 100) * civBonus * 5 ** l("abundance") * 1.5 ** l("strange") * simulation * (ch === "famine" ? 0.01 : 1) * effectMult(s, "matter"));
  const colonies = civ.colonies;
  const fleetMult =
    (raw ? 1 : 1.4 ** l("armada") * 1.5 ** l("spaghetti") * civ.fleetMult) * 3 ** l("mothball") * (1 + 0.03 * l("logistics") * colonies) * effectMult(s, "fleet");
  const attack =
    (5 + gear(s, "attack")) * labMult(s, "weapons") * 1.3 ** l("cannons") * 1.4 ** l("targeting") * fleetMult *
    (l("glass") ? 4 : 1) * (l("ironclad") ? 0.5 : 1) * (l("warpath") ? 5 : 1) * (l("scholar") ? 0.5 : 1);
  const maxHull =
    (50 + gear(s, "hull")) * labMult(s, "shields") * 1.3 ** l("plating") * fleetMult * (l("glass") ? 0.25 : 1) * (l("ironclad") ? 4 : 1);
  const power =
    (l("lab") ? 5 : 0) + 2 * l("capacitor") + 3 * l("darkreactor") + civ.power + l("fieldwork") * (s.fleet.maxZone + 1);
  const powerUsed = LABS.reduce((a, lab) => a + (s.labs[lab.id]?.alloc ?? 0), 0);
  return {
    energyPerSec, tap, matterPerSec, darkBonus,
    autoTaps: ch === "silence" || raw ? 0 : l("autopilot") * 3 ** l("resonance"),
    attack, maxHull, regen: maxHull * 0.03 * 1.4 ** l("nanobots"),
    power, powerUsed,
    researchSpeed: (raw ? 1 : 2 ** l("dilation")) * 2 ** l("insight") * (l("warpath") ? 0.5 : 1) * (l("scholar") ? 3 : 1) * effectMult(s, "research"),
    dropMult: labMult(s, "salvage"),
    civ,
  };
}

// ---------- upgrades ----------

export const cost = (n: NodeDef, level: number) => Decimal.pow(n.growth, level).mul(n.baseCost).ceil();

/** any currency as a Decimal */
export const held = (s: GameState, c: NodeDef["currency"]) => D(s[c]);
/** take amount of a currency; small ones (science, legacy) stay plain numbers */
function spend(s: GameState, c: NodeDef["currency"], amount: Decimal): GameState {
  if (isBig(c)) return { ...s, [c]: s[c].sub(amount) };
  return { ...s, [c]: (s[c] as number) - amount.toNumber() };
}

const MASTERY: Partial<Record<string, string>> = { run: "mastery", dark: "masteryvoid", entropy: "masterychaos" };
/** a node's level cap, raised by its layer's Mastery */
export function maxLv(s: GameState, n: NodeDef) {
  const m = MASTERY[n.layer];
  return n.max > 1 && m ? Math.floor(n.max * 1.5 ** lv(s, m)) : n.max;
}

export function isUnlocked(s: GameState, n: NodeDef) {
  if (n.id === "remnant") return s.darkTotal.gt(0) || lv(s, "secondlaw") > 0;
  if (n.id === "secondlaw") return s.entropyTotal.gt(0);
  if (n.id === "heritage") return s.legacyTotal > 0;
  if (n.id === "firstlight") return s.aetherTotal.gt(0);
  if (n.id === "stirs") return stirsReady(s) || lv(s, "stirs") > 0;
  if (n.excludes && lv(s, n.excludes) > 0) return false;
  if (n.afterNova && !s.supernovas) return false;
  if (n.challenge && !s.challengesDone.includes(n.challenge as ChallengeId)) return false;
  return n.requires.every((r) => lv(s, r) > 0);
}

/** a choice whose other side you already own */
export const isExcluded = (s: GameState, n: NodeDef) => !!n.excludes && lv(s, n.excludes) > 0;

/** some, but not all, prerequisites met: show as a hint */
export function isHinted(s: GameState, n: NodeDef) {
  if (lv(s, n.id) > 0 || s.seen.includes(n.id)) return true;
  if (n.id === "remnant") return lv(s, "collapse") > 0;
  if (n.id === "secondlaw") return lv(s, "horizon") > 0;
  if (n.id === "heritage") return s.civ.techs.includes("unification");
  if (n.id === "firstlight") return lv(s, "egg") > 0;
  if (n.id === "stirs") return s.civ.techs.includes("lore");
  return n.requires.some((r) => lv(s, r) > 0);
}

export function canBuy(s: GameState, n: NodeDef) {
  const level = lv(s, n.id);
  return isUnlocked(s, n) && level < maxLv(s, n) && held(s, n.currency).gte(cost(n, level));
}

export function buy(s: GameState, id: string, maxTimes = 1): GameState {
  const n = NODE_MAP[id];
  let next = s;
  for (let i = 0; i < maxTimes && canBuy(next, n); i++) {
    const level = lv(next, id);
    next = { ...spend(next, n.currency, cost(n, level)), levels: { ...next.levels, [id]: level + 1 } };
    if (!next.seen.includes(id)) next = { ...next, seen: [...next.seen, id] };
    // Second Law's 10 dark matter lands now, not only at the next cycle
    if (id === "secondlaw" && level === 0)
      next = { ...next, dark: Decimal.max(next.dark, 10), darkTotal: Decimal.max(next.darkTotal, 10) };
  }
  return withStarters(next);
}

/** starter nodes granted by Remnant and Second Law */
function withStarters(s: GameState): GameState {
  const levels = { ...s.levels };
  if (levels.secondlaw && !levels.remnant) levels.remnant = 1;
  if (levels.remnant) {
    levels.ignition ||= 1;
    levels.accretion ||= 1;
    levels.lab ||= 1;
  }
  return withHome({ ...s, levels });
}

export function applyTap(s: GameState): GameState {
  const g = stats(s).tap;
  return { ...s, energy: s.energy.add(g), runEnergy: s.runEnergy.add(g) };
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
  const key = itemKey(id, 1);
  const lastDrop = { id, level: 1, ttl: 6 };
  // straight into an empty matching slot, otherwise into storage
  const slot = SHIP_MAP[s.ship].slots.findIndex((sl, j) => sl.type === ITEM_MAP[id].slot && !s.equipped[j]);
  if (slot >= 0) return { ...s, equipped: s.equipped.map((e, j) => (j === slot ? key : e)), lastDrop };
  return { ...s, inv: addInv(s.inv, key, 1), lastDrop };
}

function tickFleet(s: GameState, dt: number, st: ReturnType<typeof stats>): GameState {
  if (!lv(s, "hangar") || s.challenge === "drydock") return s;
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
      energy: next.energy.add(z.energy),
      runEnergy: next.runEnergy.add(z.energy),
      matter: next.matter.add(z.matter),
      alloys: next.alloys + 5 * (f.zone + 1) * lv(next, "wareconomy"),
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
  const energyGain = st.energyPerSec.add(st.tap.mul(st.autoTaps)).mul(dt);
  const next: GameState = {
    ...s,
    energy: s.energy.add(energyGain),
    runEnergy: s.runEnergy.add(energyGain),
    matter: s.matter.add(st.matterPerSec.mul(dt)),
    labs: tickLabs(s, dt, st.researchSpeed),
    lastDrop: s.lastDrop && s.lastDrop.ttl > dt ? { ...s.lastDrop, ttl: s.lastDrop.ttl - dt } : null,
  };
  return capped(tickAuto(seep(tickSleeper(tickCiv(tickFleet(next, dt, st), dt, st.civ), dt), dt), dt));
}

const CAPPED = ["alloys", "science", "legacy", "legacyTotal"] as const;
/** keep plain-number currencies finite; Decimal ones cannot overflow */
export function capped(s: GameState): GameState {
  if (CAPPED.every((k) => Number.isFinite(s[k]))) return s;
  const next = { ...s };
  for (const k of CAPPED) if (!Number.isFinite(next[k])) next[k] = Number.isNaN(next[k]) ? 0 : Number.MAX_VALUE;
  return next;
}
/** true if anything hit Infinity or NaN: should never happen */
export const overflowed = (s: GameState) =>
  CAPPED.some((k) => !Number.isFinite(s[k]) || s[k] >= Number.MAX_VALUE) || BIG.some((k) => !Number.isFinite(s[k].m) || !Number.isFinite(s[k].e));

/** Dark Seepage and Hawking Evaporation: a slice of the pending prestige gain, no reset */
function seep(s: GameState, dt: number): GameState {
  const sd = lv(s, "seepage"), se = lv(s, "evaporation");
  if (!sd && !se) return s;
  const k = 0.002 * dt * 2 ** lv(s, "radiance");
  const d = sd ? darkGain(s).mul(k * sd) : D(0);
  const e = se ? entropyGain(s).mul(k * se) : D(0);
  return { ...s, dark: s.dark.add(d), darkTotal: s.darkTotal.add(d), entropy: s.entropy.add(e), entropyTotal: s.entropyTotal.add(e) };
}

// ---------- automation and challenges ----------

const AUTO_SKIP = new Set<string>();
/** log10 of cost over what you hold: lower is cheaper */
export const affordRatio = (s: GameState, n: NodeDef) => cost(n, lv(s, n.id)).log10() - held(s, n.currency).add(1).log10();

/** an automation node is owned, or a god is enshrined (Remembrance) */
export const autoOwned = (s: GameState, id: string) => lv(s, id) > 0 || s.sleeper.shrine.length > 0;

/** once a second: autobuy, research, forge, prestige; clear a challenge at its goal */
function tickAuto(s: GameState, dt: number): GameState {
  if (s.challenge && s.runEnergy.gte(CHALLENGE_GOAL)) {
    const done = [...s.challengesDone, s.challenge];
    return { ...freshRun({ ...s, challengesDone: done }), challenge: null };
  }
  const clock = s.autoClock + dt;
  if (clock < 1) return { ...s, autoClock: clock };
  let next: GameState = { ...s, autoClock: clock % 1 };
  const a = s.auto;
  const layers = [
    a.buy && autoOwned(next, "autobuy") && "run",
    a.dark && autoOwned(next, "autodark") && "dark",
    a.entropy && autoOwned(next, "autoentropy") && "entropy",
  ].filter(Boolean);
  if (layers.length) {
    for (let guard = 0; guard < 200; guard++) {
      const options = NODES.filter((n) => layers.includes(n.layer) && !n.excludes && !AUTO_SKIP.has(n.id) && canBuy(next, n));
      if (!options.length) break;
      options.sort((x, y) => affordRatio(next, x) - affordRatio(next, y));
      next = buy(next, options[0].id);
    }
  }
  if (a.lab && autoOwned(next, "autolab")) {
    const st = stats(next);
    const open = LABS.filter((l) => labUnlocked(next, l.id));
    for (let free = st.power - st.powerUsed, i = 0; free > 0 && open.length; i = (i + 1) % open.length, free--) {
      next = allocate(next, open[i].id, 1);
    }
  }
  if (a.forge && autoOwned(next, "autoforge")) next = autoEquip(forgeAll(next));
  if (a.hole && autoOwned(next, "autohole")) {
    const g = entropyGain(next);
    if (g.gte(Decimal.max(1, next.entropyTotal.mul(a.holeAt)))) return blackHole(next);
  }
  if (a.nova && autoOwned(next, "autonova")) {
    const g = darkGain(next);
    if (g.gte(Decimal.max(1, next.darkTotal.mul(a.novaAt)))) return supernova(next);
  }
  return next;
}

export const setAuto = (s: GameState, patch: Partial<GameState["auto"]>): GameState => ({ ...s, auto: { ...s.auto, ...patch } });

/** restart the run under a challenge's restrictions */
export function startChallenge(s: GameState, id: ChallengeId): GameState {
  if (!lv(s, "trials") || s.challenge) return s;
  return { ...freshRun(s), challenge: id };
}
export const abandonChallenge = (s: GameState): GameState => (s.challenge ? { ...freshRun(s), challenge: null } : s);
export const challengeProgress = (s: GameState) => Math.min(1, s.runEnergy.add(1).log10() / Math.log10(CHALLENGE_GOAL));
export { CHALLENGES, CHALLENGE_GOAL };

/** game seconds that real time away counts for (Observer multiplies, the cap limits) */
const awayCounted = (s: GameState, seconds: number) =>
  Math.min(seconds * 2 ** lv(s, "observer"), BAL.offlineCapS + 4 * 3600 * lv(s, "dreaming"));

/** simulate elapsed time in chunks so multipliers ramp */
export function advance(s: GameState, seconds: number): GameState {
  const total = awayCounted(s, seconds);
  const steps = Math.min(400, Math.max(1, Math.ceil(total)));
  let next = s;
  for (let i = 0; i < steps; i++) next = tick(next, total / steps);
  return next;
}

// ---------- prestige ----------

/** entropy's built-in pull on dark matter gain */
export const entropyPull = (s: GameState) => (s.challenge ? 1 : s.entropyTotal.add(1).pow(BAL.entropyPullExp).toNumber());

export function darkGain(s: GameState) {
  if (!lv(s, "collapse") || s.challenge) return D(0);
  const mult = 1.2 ** lv(s, "echo") * 1.3 ** lv(s, "hawking") * labMult(s, "astrometrics") * 1.15 ** lv(s, "voidengine") * 1.5 ** lv(s, "manyworlds") * sleeperDarkMult(s);
  // entropy's pull lands after the softcap so it stays a full multiplier
  return softcap(s.runEnergy.div(BAL.darkBase).pow(BAL.darkExp).mul(mult), BAL.darkCap).mul(entropyPull(s)).floor();
}

const keepLayers = (s: GameState, layers: string[]) => {
  const kept: Record<string, number> = {};
  for (const n of NODES) if (layers.includes(n.layer) && s.levels[n.id]) kept[n.id] = s.levels[n.id];
  return kept;
};

/** what Supernova and Black Hole leave alone */
const keepCiv = (s: GameState) => ({
  alloys: s.alloys, science: s.science, civ: s.civ,
  legacy: s.legacy, legacyTotal: s.legacyTotal, ascensions: s.ascensions, hulls: s.hulls,
  auto: s.auto, challengesDone: s.challengesDone, seen: s.seen,
  aether: s.aether, aetherTotal: s.aetherTotal, bangs: s.bangs,
  whispers: s.whispers, sleeper: s.sleeper,
});

/** resets the run; keeps dark and entropy layers, gear and sector progress */
export function supernova(s: GameState): GameState {
  const gain = darkGain(s);
  if (gain.lt(1)) return s;
  const next = freshRun({ ...s, dark: s.dark.add(gain), darkTotal: s.darkTotal.add(gain), supernovas: s.supernovas + 1 });
  // Sweet Forgetting: some normal upgrade levels carry over
  const keep = 0.1 * lv(s, "forgetting");
  if (!keep) return next;
  const levels = { ...next.levels };
  for (const n of NODES) {
    if (n.layer !== "run" || n.max <= 1) continue;
    const kept = Math.floor((s.levels[n.id] ?? 0) * keep);
    if (kept > (levels[n.id] ?? 0)) levels[n.id] = kept;
  }
  return { ...next, levels };
}

/** a new run with nothing gained */
function freshRun(s: GameState): GameState {
  const keepLabs = lv(s, "primordial") > 0;
  return withStarters({
    ...newGame(),
    dark: s.dark,
    darkTotal: s.darkTotal,
    entropy: s.entropy,
    entropyTotal: s.entropyTotal,
    supernovas: s.supernovas,
    blackHoles: s.blackHoles,
    levels: keepLayers(s, ["dark", "entropy", "civ", "legacy", "aether", "sleeper"]),
    ...keepCiv(s),
    labs: keepLabs ? s.labs : newLabs(),
    inv: s.inv,
    ship: s.ship,
    equipped: s.equipped,
    fleet: { ...newFleet(), zone: s.fleet.zone, maxZone: s.fleet.maxZone, kills: s.fleet.kills, enemyHp: ZONES[s.fleet.zone].hp },
  });
}

export function entropyGain(s: GameState) {
  if (!lv(s, "horizon") || s.challenge) return D(0);
  return softcap(s.darkTotal.div(BAL.entropyBase).pow(BAL.entropyExp).mul(1.2 ** lv(s, "bloom") * 1.3 ** lv(s, "arrow") * effectMult(s, "entropy")), BAL.entropyCap).floor();
}

/** resets dark matter too; keeps entropy layer, plus gear and sectors with Wormhole */
export function blackHole(s: GameState): GameState {
  const gain = entropyGain(s);
  if (gain.lt(1)) return s;
  const wormhole = lv(s, "wormhole") > 0;
  const fresh = newGame();
  return withStarters({
    ...fresh,
    dark: D(lv(s, "secondlaw") ? 10 : 0),
    darkTotal: D(lv(s, "secondlaw") ? 10 : 0),
    entropy: s.entropy.add(gain),
    entropyTotal: s.entropyTotal.add(gain),
    supernovas: s.supernovas,
    blackHoles: s.blackHoles + 1,
    levels: keepLayers(s, ["entropy", "civ", "legacy", "aether", "sleeper"]),
    ...keepCiv(s),
    labs: lv(s, "primordial") ? s.labs : fresh.labs,
    inv: wormhole ? s.inv : {},
    ship: wormhole ? s.ship : "skiff",
    equipped: wormhole ? s.equipped : emptySlots("skiff"),
    fleet: wormhole
      ? { ...fresh.fleet, zone: s.fleet.zone, maxZone: s.fleet.maxZone, kills: s.fleet.kills, enemyHp: ZONES[s.fleet.zone].hp }
      : fresh.fleet,
  });
}

// ---------- big bang ----------

export const BANG_BASE = 1.6e5;
/** entropy total that yields the first aether */
export const BANG_MIN = BANG_BASE * 0.25 ** (4 / 3);
/** the first Big Bang is worth at least this much aether */
const FIRST_BANG_AETHER = 3;
export function aetherGain(s: GameState) {
  if (!lv(s, "egg") || s.challenge) return D(0);
  const g = s.entropyTotal.div(BANG_BASE).pow(0.75).mul(4 * effectMult(s, "aether")).floor();
  return s.bangs === 0 && g.gte(1) ? Decimal.max(g, FIRST_BANG_AETHER) : g;
}

/** a new universe: run, dark and entropy reset (one-time entropy unlocks stay); civ, legacy, aether, gear and sectors stay */
export function bigBang(s: GameState): GameState {
  const gain = aetherGain(s);
  if (gain.lt(1)) return s;
  const levels: Record<string, number> = {};
  for (const n of NODES) {
    const v = s.levels[n.id];
    if (!v) continue;
    if (n.layer === "civ" || n.layer === "legacy" || n.layer === "aether" || n.layer === "sleeper" || (n.layer === "entropy" && n.max === 1)) levels[n.id] = v;
  }
  const first = lv(s, "firstlight") > 0;
  if (first) levels.secondlaw = 1;
  const fresh = newGame();
  return withStarters({
    ...fresh,
    ...keepCiv(s),
    sleeper: { ...s.sleeper, vow: null },
    levels,
    entropy: D(first ? 1000 : 0),
    entropyTotal: D(first ? 1000 : 0),
    aether: s.aether.add(gain),
    aetherTotal: s.aetherTotal.add(gain),
    bangs: s.bangs + 1,
    supernovas: s.supernovas,
    blackHoles: s.blackHoles,
    inv: s.inv,
    ship: s.ship,
    equipped: s.equipped,
    fleet: { ...fresh.fleet, zone: s.fleet.zone, maxZone: s.fleet.maxZone, kills: s.fleet.kills, enemyHp: ZONES[s.fleet.zone].hp },
  });
}

/** aether and legacy a sacrifice gives back */
export function tithe(s: GameState) {
  const k = Math.min(1, TITHE * (s.sleeper.shrine.length + 1));
  return { aether: s.aetherTotal.mul(k).floor(), legacy: Math.floor(s.legacyTotal * k), share: k };
}

/** sacrifice the universe to the bound god: everything below the Sleeper resets, and the god is enshrined for good */
export function sacrifice(s: GameState): GameState {
  if (!canSacrifice(s)) return s;
  const levels: Record<string, number> = {};
  for (const n of NODES) if (n.layer === "sleeper" && s.levels[n.id]) levels[n.id] = s.levels[n.id];
  const sl = { ...s.sleeper, shrine: [...s.sleeper.shrine, s.sleeper.vow!], vow: null };
  const t = tithe(s);
  const next = withStarters({
    ...newGame(), levels, whispers: s.whispers, sleeper: sl, seen: s.seen, auto: s.auto,
    aether: t.aether, aetherTotal: t.aether, legacy: t.legacy, legacyTotal: t.legacy,
  });
  // the colonies that fed the choir are gone
  if (assigned(sl.choir) > acolytes(next)) return { ...next, sleeper: { ...next.sleeper, choir: { chant: 0, watch: 0, fight: 0, dream: 0 } } };
  return next;
}

/** new, larger galaxy: civilization and civ upgrades reset, everything else stays */
export function ascend(s: GameState): GameState {
  const gain = legacyGain(s);
  if (gain < 1) return s;
  const levels = Object.fromEntries(Object.entries(s.levels).filter(([id]) => NODE_MAP[id]?.layer !== "civ"));
  return withHome({
    ...s,
    levels,
    alloys: 0,
    science: 0,
    civ: newCiv(s.ascensions + 1),
    legacy: s.legacy + gain,
    legacyTotal: s.legacyTotal + gain,
    ascensions: s.ascensions + 1,
  });
}

// ---------- ships & gear ----------

export const shipUnlocked = (s: GameState, id: string) =>
  SHIP_MAP[id].tech ? s.hulls.includes(id) : s.fleet.maxZone >= SHIP_MAP[id].unlockZone;

function addInv(inv: Record<string, number>, key: string, n: number) {
  const next = { ...inv, [key]: (inv[key] ?? 0) + n };
  if (next[key] <= 0) delete next[key];
  return next;
}

/** equip one from storage into a given slot, the first empty matching slot, or over the weakest matching one */
export function equip(s: GameState, key: string, index?: number): GameState {
  if (!s.inv[key]) return s;
  const slots = SHIP_MAP[s.ship].slots;
  const type = parseKey(key).def.slot;
  let i = index ?? slots.findIndex((sl, j) => sl.type === type && !s.equipped[j]);
  if (i < 0) {
    const value = (j: number) => (s.equipped[j] ? keyValue(s.equipped[j]!) : 0);
    i = slots.map((_, j) => j).filter((j) => slots[j].type === type).sort((a, b) => value(a) - value(b))[0] ?? -1;
  }
  if (i < 0 || slots[i].type !== type) return s;
  let inv = addInv(s.inv, key, -1);
  const prev = s.equipped[i];
  if (prev) inv = addInv(inv, prev, 1);
  return { ...s, inv, equipped: s.equipped.map((e, j) => (j === i ? key : e)) };
}

export function unequip(s: GameState, index: number): GameState {
  const key = s.equipped[index];
  if (!key) return s;
  return { ...s, inv: addInv(s.inv, key, 1), equipped: s.equipped.map((e, j) => (j === index ? null : e)) };
}

/** take everything off, then fill every slot with the strongest gear that fits */
export function autoEquip(s: GameState): GameState {
  let inv = { ...s.inv };
  for (const key of s.equipped) if (key) inv = addInv(inv, key, 1);
  const equipped: (string | null)[] = emptySlots(s.ship);
  const best = Object.keys(inv).sort((a, b) => keyValue(b) - keyValue(a));
  SHIP_MAP[s.ship].slots.forEach((slot, i) => {
    const key = best.find((k) => inv[k] > 0 && parseKey(k).def.slot === slot.type);
    if (!key) return;
    equipped[i] = key;
    inv = addInv(inv, key, -1);
  });
  return { ...s, inv, equipped };
}

/** switch ships, carrying over whatever still fits */
export function setShip(s: GameState, id: string): GameState {
  if (!shipUnlocked(s, id) || s.ship === id) return s;
  let next: GameState = { ...s, ship: id, equipped: emptySlots(id) };
  for (const key of s.equipped) if (key) next.inv = addInv(next.inv, key, 1);
  for (const key of s.equipped) if (key) next = fillSlot(next, key);
  return next;
}

/** equip into an empty matching slot only */
function fillSlot(s: GameState, key: string): GameState {
  const type = parseKey(key).def.slot;
  const i = SHIP_MAP[s.ship].slots.findIndex((sl, j) => sl.type === type && !s.equipped[j]);
  return i < 0 ? s : equip(s, key, i);
}

// ---------- forge ----------

export const itemCap = (s: GameState) => BASE_ITEM_CAP + ITEM_CAP_PER_FORGE * lv(s, "stellarforge");

export const canForge = (s: GameState, key: string) => (s.inv[key] ?? 0) >= 2 && parseKey(key).level < itemCap(s);

/** combine two of a stack into one a level higher, up to `times` */
export function forge(s: GameState, key: string, times = 1): GameState {
  const { id, level } = parseKey(key);
  const n = Math.min(times, Math.floor((s.inv[key] ?? 0) / 2));
  if (n < 1 || level >= itemCap(s)) return s;
  return { ...s, inv: addInv(addInv(s.inv, key, -2 * n), itemKey(id, level + 1), n) };
}

/** forge every pair in storage, cascading upward */
export function forgeAll(s: GameState): GameState {
  let next = s;
  for (let level = 1; level < itemCap(s); level++) {
    for (const key of Object.keys(next.inv)) if (parseKey(key).level === level) next = forge(next, key, Infinity);
  }
  return next;
}

// ---------- persistence ----------

export function save(s: GameState) {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...s, lastTick: Date.now() }));
}

/** saves from before singularities were renamed to entropy */
function migrateNames(raw: Record<string, unknown>) {
  if ("sing" in raw) {
    raw.entropy = raw.sing;
    raw.entropyTotal = raw.singTotal;
    delete raw.sing;
    delete raw.singTotal;
  }
  if ("data" in raw) {
    raw.science = raw.data;
    delete raw.data;
  }
  const levels = raw.levels as Record<string, number> | undefined;
  if (levels?.singcore) {
    levels.secondlaw = levels.singcore;
    delete levels.singcore;
  }
  return raw;
}

// ---------- time away ----------

const AWAY_MIN_S = 60;
export type Away = { seconds: number; counted: number; gains: { name: string; amount: Decimal }[] };
let lastAway: Away | null = null;

/** what the last load() simulated, once; null if the player was barely gone */
export function takeAway(): Away | null {
  const a = lastAway;
  lastAway = null;
  return a;
}

function awaySummary(before: GameState, after: GameState, seconds: number): Away {
  const big = (["energy", "matter", "dark", "entropy", "aether", "whispers"] as const).map((k) => ({
    name: CURRENCY_NAME[k],
    amount: after[k].sub(before[k]),
  }));
  const small = [
    { name: "alloys", amount: D(after.alloys - before.alloys) },
    { name: "science", amount: D(after.science - before.science) },
  ];
  return { seconds, counted: awayCounted(before, seconds), gains: [...big, ...small].filter((g) => g.amount.gte(1)) };
}

export function load(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return newGame();
    const base = newGame();
    const parsed = migrateNames(JSON.parse(raw)) as Partial<GameState>;
    const ship = parsed.ship && SHIP_MAP[parsed.ship] ? parsed.ship : "skiff";
    const p = parsed as Partial<GameState> & { items?: Record<string, number> };
    let inv = p.inv ?? {};
    let equipped: (string | null)[] = Array.isArray(p.equipped) ? p.equipped : [];
    // older saves: items held a copy count per id and equipped held ids
    if (p.items) {
      inv = {};
      for (const [id, copies] of Object.entries(p.items)) {
        if (!ITEM_MAP[id]) continue;
        const level = Math.min(15, Math.floor((1 + Math.sqrt(8 * copies - 7)) / 2));
        inv[itemKey(id, level)] = (inv[itemKey(id, level)] ?? 0) + 1;
      }
      equipped = [];
    }
    if (equipped.length !== SHIP_MAP[ship].slots.length || equipped.some((k) => k && !k.includes(":"))) {
      for (const k of equipped) if (k && k.includes(":")) inv[k] = (inv[k] ?? 0) + 1;
      equipped = emptySlots(ship);
    }
    const s: GameState = {
      ...base,
      ...parsed,
      ship,
      inv,
      equipped,
      ...Object.fromEntries(BIG.map((k) => [k, toDecimal((parsed as Record<string, unknown>)[k])])),
      labs: { ...base.labs, ...parsed.labs },
      // galaxies from before traits are regenerated
      civ: parsed.civ?.v === 2 ? { ...base.civ, ...parsed.civ } : base.civ,
      hulls: parsed.hulls ?? [],
      auto: { ...base.auto, ...parsed.auto },
      challengesDone: parsed.challengesDone ?? [],
      // older saves: everything owned now, plus the prestige nodes already used
      seen:
        parsed.seen ??
        [
          ...Object.keys(parsed.levels ?? {}),
          ...(parsed.supernovas ? ["collapse"] : []),
          ...(parsed.blackHoles ? ["horizon"] : []),
          ...(parsed.bangs ? ["egg"] : []),
        ],
      sleeper: {
        ...base.sleeper,
        ...parsed.sleeper,
        descent: { ...base.sleeper.descent, ...parsed.sleeper?.descent },
      },
      fleet: { ...base.fleet, ...parsed.fleet, kills: ZONES.map((_, i) => parsed.fleet?.kills?.[i] ?? 0) },
    };
    const before = withHome(s);
    const seconds = (Date.now() - s.lastTick) / 1000;
    const after = advance(before, seconds);
    lastAway = seconds >= AWAY_MIN_S ? awaySummary(before, after, seconds) : null;
    return { ...after, lastTick: Date.now() };
  } catch {
    return newGame();
  }
}

/** saved Decimals come back as strings; old saves hold numbers, maybe null for Infinity */
function toDecimal(v: unknown): Decimal {
  if (typeof v !== "number" && typeof v !== "string") return D(0);
  if (typeof v === "number" && !Number.isFinite(v)) return D(Number.isNaN(v) ? 0 : Number.MAX_VALUE);
  const d = D(v);
  return Number.isFinite(d.m) && Number.isFinite(d.e) ? d : D(0);
}

export const wipe = () => localStorage.removeItem(SAVE_KEY);

// ---------- formatting ----------

// short-scale suffixes: K, M, B, T, Qa … No, then Latin-built names (Dc, UDc … Vg … Ce …), then Mi groups for each thousand
const ONES = ["", "U", "D", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No"];
const TENS = ["", "Dc", "Vg", "Tg", "Qag", "Qig", "Sxg", "Spg", "Ocg", "Nog"];
const HUNDREDS = ["", "Ce", "Dce", "Tce", "Qace", "Qice", "Sxce", "Spce", "Occe", "Noce"];
const FIRST = ["", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No"];
/** name of the m-th -illion (million = 1) */
function illion(m: number): string {
  if (m < 10) return FIRST[m];
  if (m < 1000) return ONES[m % 10] + TENS[Math.floor(m / 10) % 10] + HUNDREDS[Math.floor(m / 100)];
  const high = Math.floor(m / 1000), low = m % 1000;
  return `${high === 1 ? "" : illion(high)}Mi${low ? "-" + illion(low) : ""}`;
}
const suffix = (tier: number) => (tier === 1 ? "K" : illion(tier - 1));

export function fmt(x: DecimalSource): string {
  if (typeof x === "number" && !Number.isFinite(x)) x = Number.isNaN(x) ? 0 : x > 0 ? Number.MAX_VALUE : -Number.MAX_VALUE;
  const n = D(x);
  if (!Number.isFinite(n.m) || !Number.isFinite(n.e)) return "0";
  if (n.lt(0)) return `-${fmt(n.neg())}`;
  if (n.lt(1000)) {
    const v = n.toNumber();
    if (v < 10) return v.toFixed(v < 1 && v > 0 ? 2 : 1).replace(/\.0+$/, "");
    return Math.floor(v).toString();
  }
  const tier = Math.floor(n.e / 3);
  const v = n.m * 10 ** (n.e - tier * 3);
  // rounding can tip 999.5 into the next tier
  const shown = v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0);
  if (Number(shown) >= 1000) return `1.00${suffix(tier + 1)}`;
  return `${shown}${suffix(tier)}`;
}

// ---------- dev ----------

/** everything maxed: all upgrades, deep research, every sector, top gear (dev console only) */
export function devMaxAll(s: GameState): GameState {
  // one side of each choice
  const levels = Object.fromEntries(NODES.filter((n) => !n.excludes || n.id < n.excludes).map((n) => [n.id, n.max]));
  for (const n of NODES) if (levels[n.id]) levels[n.id] = maxLv({ ...s, levels }, n);
  const labs = Object.fromEntries(LABS.map((l) => [l.id, { level: 60, progress: 0, alloc: 0 }]));
  const lastZone = ZONES.length - 1;
  const inv: Record<string, number> = {};
  for (const id of Object.keys(ITEM_MAP)) inv[itemKey(id, 15)] = 4;
  const next: GameState = {
    ...s,
    levels,
    labs,
    energy: D(1e30), matter: D(1e25), dark: D(1e12), darkTotal: D(1e12), entropy: D(1e6), entropyTotal: D(1e6), runEnergy: D(1e30),
    alloys: 1e7, science: 1e7, legacy: 100, legacyTotal: 100, aether: D(100), aetherTotal: D(100), whispers: D(1e6),
    fleet: { ...s.fleet, zone: lastZone, maxZone: lastZone, kills: ZONES.map(() => 10), enemyHp: ZONES[lastZone].hp, hull: -1, downFor: 0 },
    inv,
    ship: "dreadnought",
    equipped: emptySlots("dreadnought"),
    challengesDone: CHALLENGES.map((c) => c.id),
  };
  const civ = {
    ...s.civ,
    techs: TECHS.map((t) => t.id),
    queue: [],
    res: { crystals: 1e4, plasma: 1e4, relics: 1e4, biomass: 1e4 },
  };
  return withHome(autoEquip({ ...next, civ, hulls: ["corsair", "carrier", "leviathan"] }));
}

export * from "./civ";
