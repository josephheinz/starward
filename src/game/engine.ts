import { NODES, NODE_MAP, type Currency, type NodeDef } from "./nodes";

export type GameState = {
  sap: number;
  leaves: number;
  seeds: number;
  seedsTotal: number;
  runSap: number;
  levels: Record<string, number>;
  sheds: number;
  lastTick: number;
};

const SAVE_KEY = "canopy-save-v1";
const OFFLINE_CAP_S = 8 * 3600;

export function newGame(): GameState {
  return { sap: 0, leaves: 0, seeds: 0, seedsTotal: 0, runSap: 0, levels: {}, sheds: 0, lastTick: Date.now() };
}

export const lv = (s: GameState, id: string) => s.levels[id] ?? 0;

export function stats(s: GameState) {
  const l = (id: string) => lv(s, id);
  const base = l("seedling") + l("rootlets") * 2 * 2 ** l("deep") + l("xylem") * 15 + l("heartwood") * 150;
  const seedBonus = 1 + (l("perennial") ? 0.15 : 0.1) * s.seedsTotal;
  const leafBoost = 1 + 0.3 * l("canopy") * Math.log10(1 + s.leaves);
  const mult = 1.5 ** l("phloem") * 2 ** l("chloro") * leafBoost * 2 ** l("germ") * seedBonus;
  const sapPerSec = base * mult;
  const tap = ((1 + l("taproot")) * 2 ** l("germ") * seedBonus + sapPerSec * 0.02 * l("sharptap")) * 3 ** l("thorn");
  const leavesPerSec = (0.5 * l("bark") + l("bud")) * 2 ** l("photo") * 3 ** l("pollen");
  const autoTaps = 2 * l("wind");
  return { sapPerSec, tap, leavesPerSec, autoTaps, mult, leafBoost, seedBonus };
}

export function cost(n: NodeDef, level: number) {
  return Math.ceil(n.baseCost * n.growth ** level);
}

export function isUnlocked(s: GameState, n: NodeDef) {
  if (n.id === "vault") return s.seedsTotal > 0;
  return n.requires.every((r) => lv(s, r) > 0);
}

/** some, but not all, prerequisites met: show as a hint */
export function isHinted(s: GameState, n: NodeDef) {
  if (n.id === "vault") return lv(s, "blossom") > 0;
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
    next = {
      ...next,
      [n.currency]: next[n.currency] - cost(n, level),
      levels: { ...next.levels, [id]: level + 1 },
    };
  }
  if (id === "vault" && lv(next, "vault")) {
    next = { ...next, levels: { ...next.levels, seedling: 1, bark: 1 } };
  }
  return next;
}

export function tapGain(s: GameState) {
  return stats(s).tap;
}

export function applyTap(s: GameState): GameState {
  const g = tapGain(s);
  return { ...s, sap: s.sap + g, runSap: s.runSap + g };
}

export function tick(s: GameState, dt: number): GameState {
  const st = stats(s);
  const sapGain = (st.sapPerSec + st.autoTaps * st.tap) * dt;
  return {
    ...s,
    sap: s.sap + sapGain,
    runSap: s.runSap + sapGain,
    leaves: s.leaves + st.leavesPerSec * dt,
  };
}

/** simulate elapsed time in chunks so leaf-driven multipliers ramp */
export function advance(s: GameState, seconds: number): GameState {
  const total = Math.min(seconds, OFFLINE_CAP_S);
  const steps = Math.min(200, Math.max(1, Math.ceil(total)));
  let next = s;
  for (let i = 0; i < steps; i++) next = tick(next, total / steps);
  return next;
}

export function seedGain(s: GameState) {
  if (!lv(s, "blossom")) return 0;
  return Math.floor(Math.sqrt(s.runSap / 1e6) * 1.5 ** lv(s, "oldgrowth"));
}

export function shed(s: GameState): GameState {
  const gain = seedGain(s);
  if (gain < 1) return s;
  const kept: Record<string, number> = {};
  for (const n of NODES) if (n.permanent && s.levels[n.id]) kept[n.id] = s.levels[n.id];
  if (kept.vault) {
    kept.seedling = 1;
    kept.bark = 1;
  }
  return {
    ...newGame(),
    seeds: s.seeds + gain,
    seedsTotal: s.seedsTotal + gain,
    sheds: s.sheds + 1,
    levels: kept,
  };
}

export function save(s: GameState) {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...s, lastTick: Date.now() }));
}

export function load(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return newGame();
    const s = { ...newGame(), ...JSON.parse(raw) } as GameState;
    return { ...advance(s, (Date.now() - s.lastTick) / 1000), lastTick: Date.now() };
  } catch {
    return newGame();
  }
}

export function wipe() {
  localStorage.removeItem(SAVE_KEY);
}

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

export const CURRENCY_LABEL: Record<Currency, string> = { sap: "sap", leaves: "leaves", seeds: "seeds" };
