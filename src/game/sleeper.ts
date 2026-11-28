// The Sleeper: post-aether layer. Rite circle, Descent combat, Witness gear, Choir and Ministry, all under one Dread meter.
import Decimal from "break_infinity.js";
import type { GameState } from "./engine";
import { lv } from "./engine";
import { civStats, hasTech } from "./civ";
import { GOD_MAP, SHRINE_MAX, godFor, godMult, type GodId } from "./gods";

// ---------- sigils and the circle ----------

export type SigilId = "eye" | "blade" | "key" | "salt" | "mouth" | "bell" | "hand" | "thorn";
export const SIGILS: Record<SigilId, string> = {
  eye: "Eye", blade: "Blade", key: "Key", salt: "Salt", mouth: "Mouth", bell: "Bell", hand: "Hand", thorn: "Thorn",
};
export const SIGIL_IDS = Object.keys(SIGILS) as SigilId[];

/** what a ritual can change; all multipliers (1 = no change) */
export type Effect =
  | "damage" | "sigils" | "loot" | "whispers" | "sanity" | "cooldown" | "energy" | "dark" | "ward" | "hp" | "calm" | "ministry"
  | "matter" | "entropy" | "aether" | "alloys" | "science" | "research" | "fleet" | "tap";
export const EFFECT_TEXT: Record<Effect, string> = {
  damage: "Descent damage", sigils: "sigil drops", loot: "gear drops", whispers: "whispers", sanity: "sanity regen",
  cooldown: "rite cooldowns", energy: "all energy", dark: "dark matter gain", ward: "Ward", hp: "Witness HP",
  calm: "dread decay", ministry: "rewrite cost", matter: "matter", entropy: "entropy gain", aether: "aether gain",
  alloys: "alloys", science: "science", research: "research speed", fleet: "fleet attack and hull", tap: "tap power",
};

type Pair = { name: string; effect: Effect; mult: number };
const pairKey = (a: SigilId, b: SigilId) => [a, b].sort().join("+");
export const PAIRS: Record<string, Pair> = Object.fromEntries(
  ([
    ["eye", "blade", "Keen Sight", "damage", 2],
    ["blade", "key", "Unlocking", "sigils", 2],
    ["key", "salt", "Stillness", "calm", 3],
    ["eye", "mouth", "Prophecy", "whispers", 2],
    ["salt", "bell", "Clear Mind", "sanity", 3],
    ["hand", "blade", "Quick Hands", "cooldown", 0.7],
    ["hand", "eye", "Finder's Eye", "loot", 2],
    ["bell", "mouth", "Hymn of Plenty", "energy", 1e6],
    ["key", "mouth", "The Open Door", "dark", 3],
    ["thorn", "blade", "Bloodletting", "damage", 3],
    ["thorn", "salt", "Briar Ward", "ward", 2],
    ["hand", "key", "Forgery", "ministry", 0.5],
    ["thorn", "hand", "Scarred Hands", "hp", 1.5],
    ["bell", "eye", "Wake Call", "whispers", 1.5],
  ] as [SigilId, SigilId, string, Effect, number][]).map(([a, b, name, effect, mult]) => [pairKey(a, b), { name, effect, mult }]),
);

export type ActivePair = { a: SigilId; b: SigilId; inverted: boolean };

/** neighbouring pairs in the ring (wraps around) */
export function ringPairs(circle: (SigilId | null)[]): { a: SigilId; b: SigilId; pair: Pair | null }[] {
  const out: { a: SigilId; b: SigilId; pair: Pair | null }[] = [];
  const n = circle.length;
  for (let i = 0; i < n; i++) {
    const a = circle[i], b = circle[(i + 1) % n];
    if (!a || !b || (n === 2 && i === 1)) continue;
    out.push({ a, b, pair: PAIRS[pairKey(a, b)] ?? null });
  }
  return out;
}

export const pairOf = (p: { a: SigilId; b: SigilId }) => PAIRS[pairKey(p.a, p.b)] ?? null;

// ---------- gear ----------

export type Slot = "head" | "chest" | "legs" | "feet" | "weapon" | "relic";
export const SLOTS: Slot[] = ["head", "chest", "legs", "feet", "weapon", "relic", "relic", "relic"];
export const SLOT_NAME: Record<Slot, string> = { head: "Head", chest: "Chest", legs: "Legs", feet: "Feet", weapon: "Weapon", relic: "Relic" };
export type Stat = "might" | "ward" | "hp" | "regen" | "find" | "whispers";
export const STAT_NAME: Record<Stat, string> = { might: "Might", ward: "Ward", hp: "HP", regen: "Regen %/s", find: "Find %", whispers: "Whispers %" };

export type ItemDef = {
  id: string;
  name: string;
  slot: Slot;
  /** set: the zone it drops in */
  set: number;
  stats: Partial<Record<Stat, number>>;
  /** raises dread's floor while equipped */
  taint?: number;
};
export const ITEM_MAX = 100;

const I = (id: string, name: string, slot: Slot, set: number, stats: ItemDef["stats"], taint?: number): ItemDef => ({ id, name, slot, set, stats, taint });
export const ITEMS: ItemDef[] = [
  I("tagcap", "Visitor's Tag", "head", 0, { ward: 2, hp: 10 }),
  I("waitcoat", "Waiting Coat", "chest", 0, { ward: 4, hp: 20 }),
  I("queueboots", "Queue Shoes", "feet", 0, { hp: 15, regen: 0.2 }),
  I("ticketknife", "Ticket Knife", "weapon", 0, { might: 4 }),
  I("numberstub", "Number Stub", "relic", 0, { find: 5 }),
  I("ledgercap", "Ledger Cap", "head", 1, { might: 4, ward: 6 }),
  I("bindings", "Book Bindings", "chest", 1, { ward: 14, hp: 60 }),
  I("ledgergreaves", "Ledger Greaves", "legs", 1, { ward: 10, hp: 40 }),
  I("letteropener", "Letter Opener", "weapon", 1, { might: 18 }),
  I("mothwing", "Moth Wing", "relic", 1, { whispers: 10, find: 5 }),
  I("antenna", "Antenna Crown", "head", 2, { might: 20, ward: 20 }),
  I("humcoat", "Hum Coat", "chest", 2, { ward: 45, hp: 220 }),
  I("feedback", "Feedback Greaves", "legs", 2, { might: 15, hp: 160 }),
  I("dialknife", "Dial Knife", "weapon", 2, { might: 80 }),
  I("tuningfork", "Tuning Fork", "relic", 2, { regen: 0.5, whispers: 15 }),
  I("cowl", "Choir Cowl", "head", 3, { ward: 70, hp: 400 }),
  I("surplice", "Grey Surplice", "chest", 3, { ward: 160, hp: 900 }),
  I("kneelers", "Kneelers", "legs", 3, { ward: 90, hp: 600 }),
  I("crook", "Hollow Crook", "weapon", 3, { might: 320 }),
  I("hymnal", "Hymnal", "relic", 3, { whispers: 25, find: 10 }),
  I("doorface", "Doorface", "head", 4, { might: 300, ward: 200 }, 4),
  I("numberless", "Numberless Coat", "chest", 4, { ward: 600, hp: 4000 }, 4),
  I("stepless", "Stepless Shoes", "feet", 4, { hp: 3000, regen: 1 }, 3),
  I("keyhole", "Keyhole Blade", "weapon", 4, { might: 1500 }, 5),
  I("lostkey", "Lost Key", "relic", 4, { find: 20, whispers: 30 }, 3),
  I("brotherhood", "Brother's Hood", "head", 5, { might: 1500, ward: 900 }, 6),
  I("underrobe", "Under-Robe", "chest", 5, { ward: 2500, hp: 2e4 }, 6),
  I("roots", "Root Greaves", "legs", 5, { ward: 1800, hp: 1.4e4 }, 5),
  I("eyestaff", "Staff of the Eye", "weapon", 5, { might: 7000 }, 8),
  I("eyeball", "The Eye", "relic", 5, { whispers: 60, find: 25 }, 8),
  // titans
  I("visage", "Census Visage", "head", -1, { might: 60, ward: 60, find: 10 }),
  I("censer", "Static Censer", "relic", -1, { regen: 1, whispers: 20 }),
  I("redpen", "Red Pen", "weapon", -1, { might: 600 }, 2),
  I("tome", "Hymnal Tome", "relic", -1, { whispers: 40, find: 15 }, 2),
  I("handwrap", "The Sleeper's Hand", "feet", -1, { might: 4000, hp: 3e4 }, 10),
];
export const ITEM_DEFS: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export const itemStat = (id: string, level: number, stat: Stat) => (ITEM_DEFS[id].stats[stat] ?? 0) * (1 + 0.1 * level);

// ---------- zones, titans, rites ----------

export type Zone = { name: string; enemy: string; hp: number; atk: number; sanity: number; whispers: number; sigils: SigilId[]; drop: number };
export const ZONES_S: Zone[] = [
  { name: "Waiting Room", enemy: "Queue-Thing", hp: 40, atk: 4, sanity: 0.5, whispers: 2, sigils: ["eye", "salt"], drop: 0.05 },
  { name: "Archive Stacks", enemy: "Index Moth", hp: 1000, atk: 40, sanity: 1, whispers: 10, sigils: ["key", "mouth"], drop: 0.04 },
  { name: "Static Fields", enemy: "Clerk of Blanks", hp: 3e4, atk: 400, sanity: 2, whispers: 50, sigils: ["bell", "blade"], drop: 0.035 },
  { name: "Choir Loft", enemy: "Hollow Singer", hp: 1e6, atk: 4000, sanity: 3, whispers: 250, sigils: ["hand", "mouth"], drop: 0.03 },
  { name: "Numberless Hall", enemy: "Door That Watches", hp: 3e7, atk: 4e4, sanity: 5, whispers: 1250, sigils: ["thorn", "key"], drop: 0.025 },
  { name: "The Underneath", enemy: "Brother Below", hp: 1e9, atk: 4e5, sanity: 8, whispers: 6000, sigils: ["thorn", "eye", "hand"], drop: 0.02 },
];
export const KILLS_TO_OPEN = 10;
const zoneItems = (z: number) => ITEMS.filter((i) => i.set === z);

export type TitanId = "census" | "static" | "redactor" | "choirmaster" | "hand" | "sleeper";
export type TitanDef = {
  id: TitanId; name: string; gimmick: string; zone: number; might: number;
  hp: number; atk: number; sanity: number; respawn: number; item?: string; sigils: number;
};
export const TITANS: TitanDef[] = [
  { id: "census", name: "The Census-Taker", gimmick: "Armour grows with every hit you take.", zone: 1, might: 20, hp: 2e4, atk: 100, sanity: 2, respawn: 3600, item: "visage", sigils: 2 },
  { id: "static", name: "Mother of Static", gimmick: "Silences one rite every 6s.", zone: 2, might: 120, hp: 8e5, atk: 1200, sanity: 3, respawn: 7200, item: "censer", sigils: 3 },
  { id: "redactor", name: "The Redactor", gimmick: "Strikes at your sanity.", zone: 3, might: 600, hp: 3e7, atk: 1e4, sanity: 12, respawn: 10800, item: "redpen", sigils: 3 },
  { id: "choirmaster", name: "Hollow Choirmaster", gimmick: "Turns your choir fighters against you.", zone: 4, might: 3000, hp: 1e9, atk: 1e5, sanity: 6, respawn: 14400, item: "tome", sigils: 4 },
  { id: "hand", name: "The Sleeper's Hand", gimmick: "At half HP, hits only sanity.", zone: 6, might: 2e4, hp: 5e10, atk: 1e6, sanity: 10, respawn: 28800, item: "handwrap", sigils: 6 },
  { id: "sleeper", name: "The Sleeper (dreaming)", gimmick: "Never dies. Damage you deal becomes a permanent whispers bonus.", zone: 6, might: 1e4, hp: Number.MAX_VALUE, atk: 1e6, sanity: 15, respawn: 3600, sigils: 0 },
];
export const TITAN_MAP = Object.fromEntries(TITANS.map((t) => [t.id, t])) as Record<TitanId, TitanDef>;

export type RiteId = "strike" | "heavy" | "ward" | "parry" | "mend" | "brand" | "bell" | "litany" | "salt" | "martyr";
export type RiteDef = { id: RiteId; name: string; key: string; cd: number; desc: string; zone: number };
export const RITES: RiteDef[] = [
  { id: "strike", name: "Strike", key: "1", cd: 2, desc: "2× Might", zone: 0 },
  { id: "heavy", name: "Heavy", key: "2", cd: 8, desc: "5× Might", zone: 0 },
  { id: "ward", name: "Ward", key: "3", cd: 10, desc: "Block the next hit", zone: 0 },
  { id: "mend", name: "Mend", key: "4", cd: 20, desc: "Heal 40% HP", zone: 0 },
  { id: "parry", name: "Parry", key: "5", cd: 15, desc: "Block the next hit and return 3× Might", zone: 1 },
  { id: "salt", name: "Salt", key: "6", cd: 30, desc: "Restore 40 sanity", zone: 1 },
  { id: "brand", name: "Brand", key: "7", cd: 18, desc: "10× Might over 5s", zone: 2 },
  { id: "bell", name: "Bell", key: "8", cd: 25, desc: "Stun for 3s", zone: 2 },
  { id: "litany", name: "Litany", key: "9", cd: 40, desc: "×3 damage for 6s", zone: 3 },
  { id: "martyr", name: "Martyr", key: "0", cd: 90, desc: "Lose 30% HP, deal 20× Might", zone: 3 },
];
export const riteOpen = (s: GameState, r: RiteDef) => s.sleeper.descent.maxZone >= r.zone;

// ---------- records (Ministry) ----------

export type RecordDef = { id: string; fact: string; options: { text: string; effect: Effect; mult: number }[] };
export const RECORDS: RecordDef[] = [
  { id: "z0", fact: "The waiting room was always empty.", options: [{ text: "Gear drops ×2", effect: "loot", mult: 2 }, { text: "Whispers ×1.5", effect: "whispers", mult: 1.5 }] },
  { id: "z1", fact: "The archive never kept the old count.", options: [{ text: "Dark matter gain ×3", effect: "dark", mult: 3 }, { text: "Sigil drops ×2", effect: "sigils", mult: 2 }] },
  { id: "z2", fact: "The static has always been music.", options: [{ text: "Sanity regen ×2", effect: "sanity", mult: 2 }, { text: "All energy ×1e4", effect: "energy", mult: 1e4 }] },
  { id: "z3", fact: "The choir sang before you came.", options: [{ text: "Descent damage ×2", effect: "damage", mult: 2 }, { text: "Rite cooldowns ×0.8", effect: "cooldown", mult: 0.8 }] },
  { id: "census", fact: "The Census-Taker never had armour.", options: [{ text: "Witness HP ×2", effect: "hp", mult: 2 }, { text: "Ward ×2", effect: "ward", mult: 2 }] },
  { id: "static", fact: "Mother of Static was always quiet.", options: [{ text: "Whispers ×2", effect: "whispers", mult: 2 }, { text: "Dread decays ×2", effect: "calm", mult: 2 }] },
  { id: "redactor", fact: "Nothing was ever struck out.", options: [{ text: "Dark matter gain ×5", effect: "dark", mult: 5 }, { text: "Descent damage ×3", effect: "damage", mult: 3 }] },
  { id: "choirmaster", fact: "Nobody ever left the choir.", options: [{ text: "Gear drops ×3", effect: "loot", mult: 3 }, { text: "All energy ×1e8", effect: "energy", mult: 1e8 }] },
];
export const RECORD_MAP = Object.fromEntries(RECORDS.map((r) => [r.id, r]));
export const WATCHERS_MAX = 5;
export const rewriteCost = (s: GameState) =>
  new Decimal(500).mul(Decimal.pow(10, Object.keys(s.sleeper.rewrites).length)).mul(mult(s, "ministry"));

// ---------- state ----------

export type Choir = { chant: number; watch: number; fight: number; dream: number };
export type Descent = {
  zone: number;
  maxZone: number;
  kills: number[];
  /** titan being fought, else the zone */
  titan: TitanId | null;
  enemyHp: number;
  spawn: number;
  hp: number;
  sanity: number;
  down: number;
  swing: number;
  enemySwing: number;
  cds: Partial<Record<RiteId, number>>;
  /** seconds left */
  litany: number;
  stun: number;
  brand: number;
  brandDps: number;
  /** blocks left */
  block: number;
  parry: boolean;
  armour: number;
  silence: number;
  titanCd: Partial<Record<TitanId, number>>;
  titanKills: Partial<Record<TitanId, number>>;
  /** total damage dealt to the Sleeper */
  sleeperDmg: number;
  log: string[];
};
export type SleeperState = {
  dread: number;
  sigils: Partial<Record<SigilId, number>>;
  circle: (SigilId | null)[];
  /** seconds left on the running ritual; 0 = idle */
  ritual: number;
  /** the circle being chanted, applied when the ritual ends */
  chanting: (SigilId | null)[];
  active: ActivePair[];
  choir: Choir;
  loyalty: number;
  records: string[];
  /** record id -> chosen option */
  rewrites: Record<string, number>;
  watchers: number;
  /** item id -> level (owned items only) and spare copies */
  items: Record<string, { level: number; copies: number }>;
  equipped: (string | null)[];
  descent: Descent;
  lastDrop: string | null;
  /** god bound by the last matching ritual, until Big Bang or sacrifice */
  vow: GodId | null;
  /** gods the universe was sacrificed to, forever */
  shrine: GodId[];
};

export const newDescent = (): Descent => ({
  zone: 0, maxZone: 0, kills: ZONES_S.map(() => 0), titan: null, enemyHp: ZONES_S[0].hp, spawn: 0, hp: -1, sanity: 100, down: 0,
  swing: 1, enemySwing: 2, cds: {}, litany: 0, stun: 0, brand: 0, brandDps: 0, block: 0, parry: false, armour: 0, silence: 6,
  titanCd: {}, titanKills: {}, sleeperDmg: 0, log: [],
});
export const newSleeper = (): SleeperState => ({
  dread: 0, sigils: { eye: 1, blade: 1, key: 1, salt: 1 }, circle: [null, null, null, null], ritual: 0, chanting: [], active: [],
  choir: { chant: 0, watch: 0, fight: 0, dream: 0 }, loyalty: 80, records: [], rewrites: {}, watchers: 0,
  items: {}, equipped: SLOTS.map(() => null), descent: newDescent(), lastDrop: null, vow: null, shrine: [],
});

export const sleeperOpen = (s: GameState) => lv(s, "stirs") > 0;
export const descentOpen = (s: GameState) => lv(s, "door") > 0;
export const choirOpen = (s: GameState) => lv(s, "faithful") > 0;
export const ministryOpen = (s: GameState) => lv(s, "ministry") > 0;
export const stirsReady = (s: GameState) => hasTech(s, "archaeology");

// ---------- derived ----------

/** dread tiers: 0 calm, 1 uneasy (25), 2 watched (50), 3 unmade (75) */
export const dreadTier = (s: GameState) => (s.sleeper.dread >= 75 ? 3 : s.sleeper.dread >= 50 ? 2 : s.sleeper.dread >= 25 ? 1 : 0);
export const TIER_NAME = ["Calm", "Uneasy", "Watched", "Unmade"];
export const CURSES = ["", "All energy ×0.5", "Rite cooldowns ×1.5; new ritual pairs may invert", "Witness HP ×0.5; numbers go dark"];

/** product of every source of an effect: ritual pairs, rewrites and gods */
export function mult(s: GameState, e: Effect) {
  let m = godMult(s.sleeper.vow, s.sleeper.shrine, e);
  for (const p of s.sleeper.active) {
    const def = pairOf(p);
    if (def?.effect === e) m *= p.inverted ? 1 / def.mult : def.mult;
  }
  for (const [id, opt] of Object.entries(s.sleeper.rewrites)) {
    const o = RECORD_MAP[id]?.options[opt];
    if (o?.effect === e) m *= o.mult;
  }
  return m;
}

export function gearSum(s: GameState, stat: Stat) {
  let t = 0;
  for (const id of s.sleeper.equipped) if (id) t += itemStat(id, s.sleeper.items[id]?.level ?? 0, stat);
  return t;
}
export const taint = (s: GameState) =>
  s.sleeper.equipped.reduce((a, id) => a + (id ? ITEM_DEFS[id].taint ?? 0 : 0), 0);
/** pieces of each zone set equipped */
export function setCounts(s: GameState) {
  const c: Record<number, number> = {};
  for (const id of s.sleeper.equipped) if (id && ITEM_DEFS[id].set >= 0) c[ITEM_DEFS[id].set] = (c[ITEM_DEFS[id].set] ?? 0) + 1;
  return c;
}
/** any set with 3+ pieces: all gear stats ×1.25; 5 pieces: ×1.6 */
const setBonus = (s: GameState) => Math.max(1, ...Object.values(setCounts(s)).map((n) => (n >= 5 ? 1.6 : n >= 3 ? 1.25 : 1)));

export function acolytes(s: GameState) {
  if (!choirOpen(s)) return 0;
  const habitats = civStats(s).counts.habitat ?? 0;
  return 4 + Math.floor(habitats / 3) + 2 * lv(s, "hymnals");
}
export const assigned = (c: Choir) => c.chant + c.watch + c.fight + c.dream;

export function witness(s: GameState) {
  const set = setBonus(s);
  const choirFight = 1 + 0.08 * s.sleeper.choir.fight * (1 + lv(s, "martyrs"));
  const resolve = 1.15 ** lv(s, "resolve");
  const tier = dreadTier(s);
  return {
    might: (5 + gearSum(s, "might") * set) * resolve * choirFight * mult(s, "damage"),
    ward: gearSum(s, "ward") * set * mult(s, "ward"),
    maxHp: (100 + gearSum(s, "hp") * set) * resolve * mult(s, "hp") * (tier >= 3 ? 0.5 : 1),
    regen: (0.01 + gearSum(s, "regen") / 100) * mult(s, "sanity") ** 0.5,
    sanityRegen: 1 * mult(s, "sanity"),
    find: (1 + gearSum(s, "find") / 100) * mult(s, "loot"),
    autoMult: 1.25 ** lv(s, "longnight"),
    cdMult: mult(s, "cooldown") * (tier >= 2 ? 1.5 : 1),
  };
}

/** whispers multiplier: gear, Hymn, rituals, rewrites, dread, the Sleeper's wound */
export function whisperMult(s: GameState) {
  const d = s.sleeper.descent;
  const eye = 1 + lv(s, "eyecounts");
  return (
    (1 + gearSum(s, "whispers") / 100) * 1.25 ** lv(s, "hymn") * mult(s, "whispers") * (1 + (s.sleeper.dread / 100) * eye) *
    (1 + Math.log10(1 + d.sleeperDmg) / 4)
  );
}
export const whispersPerSec = (s: GameState) => (sleeperOpen(s) ? whisperMult(s) : 0);

// ---------- actions ----------

const withS = (s: GameState, patch: Partial<SleeperState>): GameState => ({ ...s, sleeper: { ...s.sleeper, ...patch } });
const withD = (s: GameState, patch: Partial<Descent>): GameState => withS(s, { descent: { ...s.sleeper.descent, ...patch } });
const addDread = (s: GameState, n: number) => withS(s, { dread: Math.min(100, Math.max(taintFloor(s), s.sleeper.dread + n)) });
const taintFloor = (s: GameState) => Math.min(60, taint(s));

export const sockets = (s: GameState) => 4 + lv(s, "socket");
export const RITUAL_S = 360;
export const ritualCost = (s: GameState) => new Decimal(50).mul(Decimal.pow(3, s.sleeper.circle.filter(Boolean).length));
export const ritualTime = (s: GameState) => RITUAL_S / (1 + 0.15 * s.sleeper.choir.chant * 2 ** lv(s, "hymnals"));

/** put a sigil from storage into a socket, or take one out (sigil null) */
export function setSocket(s: GameState, i: number, sigil: SigilId | null): GameState {
  const sl = s.sleeper;
  if (sl.ritual > 0) return s;
  const circle = [...sl.circle];
  while (circle.length < sockets(s)) circle.push(null);
  const sigils = { ...sl.sigils };
  const prev = circle[i];
  if (prev) sigils[prev] = (sigils[prev] ?? 0) + 1;
  if (sigil) {
    if (!sigils[sigil]) return s;
    sigils[sigil] = sigils[sigil]! - 1;
  }
  circle[i] = sigil;
  return withS(s, { circle, sigils });
}

export function canRitual(s: GameState) {
  return s.sleeper.ritual === 0 && s.sleeper.circle.filter(Boolean).length >= 2 && s.whispers.gte(ritualCost(s));
}

/** sigils in the circle are spent; effects land when the chant ends */
export function beginRitual(s: GameState): GameState {
  if (!canRitual(s)) return s;
  const next = { ...s, whispers: s.whispers.sub(ritualCost(s)) };
  return addDread(withS(next, { ritual: ritualTime(s), chanting: s.sleeper.circle, circle: s.sleeper.circle.map(() => null) }), 5);
}

function finishRitual(s: GameState): GameState {
  const tier = dreadTier(s);
  const pairs = ringPairs(s.sleeper.chanting).filter((p) => p.pair);
  const active = pairs.map((p) => ({ a: p.a, b: p.b, inverted: tier >= 2 && Math.random() < 0.2 }));
  const god = canBind(s, s.sleeper.chanting);
  const vow = god ? god.id : s.sleeper.vow;
  return addDread(withS(s, { ritual: 0, chanting: [], active, vow }), 3 * active.length + (god ? 10 : 0));
}

/** the god this circle would bind, if nothing is bound and it isn't enshrined yet */
export function canBind(s: GameState, circle: (SigilId | null)[]) {
  const g = godFor(circle);
  if (!g || s.sleeper.vow || s.sleeper.shrine.includes(g.id)) return null;
  return g;
}
export const canSacrifice = (s: GameState) => !!s.sleeper.vow && s.sleeper.shrine.length < SHRINE_MAX;
export const vowGod = (s: GameState) => (s.sleeper.vow ? GOD_MAP[s.sleeper.vow] : null);

export function assign(s: GameState, role: keyof Choir, delta: number): GameState {
  const c = { ...s.sleeper.choir };
  const free = acolytes(s) - assigned(c);
  c[role] = Math.max(0, c[role] + Math.min(delta, free));
  return withS(s, { choir: c });
}

export function rewrite(s: GameState, id: string, option: number): GameState {
  const sl = s.sleeper;
  if (!sl.records.includes(id) || id in sl.rewrites || s.whispers.lt(rewriteCost(s))) return s;
  const cost = rewriteCost(s);
  let next = withS({ ...s, whispers: s.whispers.sub(cost) }, { rewrites: { ...sl.rewrites, [id]: option }, watchers: sl.watchers + 1 });
  next = addDread(next, 12);
  // audit: one rewrite reverts
  if (next.sleeper.watchers >= WATCHERS_MAX) {
    const ids = Object.keys(next.sleeper.rewrites);
    const lost = ids[Math.floor(Math.random() * ids.length)];
    const rewrites = { ...next.sleeper.rewrites };
    delete rewrites[lost];
    next = addDread(withS(next, { rewrites, watchers: 0 }), 20);
  }
  return next;
}

export function equipItem(s: GameState, id: string, index?: number): GameState {
  const def = ITEM_DEFS[id];
  if (!s.sleeper.items[id] || s.sleeper.equipped.includes(id)) return s;
  const eq = [...s.sleeper.equipped];
  let i = index ?? SLOTS.findIndex((sl, j) => sl === def.slot && !eq[j]);
  if (i < 0) i = SLOTS.findIndex((sl) => sl === def.slot);
  if (SLOTS[i] !== def.slot) return s;
  eq[i] = id;
  return withS(s, { equipped: eq });
}
export const unequipItem = (s: GameState, i: number) => withS(s, { equipped: s.sleeper.equipped.map((e, j) => (j === i ? null : e)) });

/** spend spare copies on levels */
export function feed(s: GameState, id: string): GameState {
  const it = s.sleeper.items[id];
  if (!it || !it.copies || it.level >= ITEM_MAX) return s;
  const n = Math.min(it.copies, ITEM_MAX - it.level);
  return withS(s, { items: { ...s.sleeper.items, [id]: { level: it.level + n, copies: it.copies - n } } });
}
export const anointCost = (s: GameState, id: string) => new Decimal(20).mul(Decimal.pow(1.35, s.sleeper.items[id]?.level ?? 0));
export function anoint(s: GameState, id: string): GameState {
  const it = s.sleeper.items[id];
  if (!it || it.level >= ITEM_MAX || s.whispers.lt(anointCost(s, id))) return s;
  return withS({ ...s, whispers: s.whispers.sub(anointCost(s, id)) }, { items: { ...s.sleeper.items, [id]: { ...it, level: it.level + 1 } } });
}

export function setDescentZone(s: GameState, zone: number): GameState {
  const d = s.sleeper.descent;
  if (zone > d.maxZone) return s;
  return withD(s, { zone, titan: null, enemyHp: ZONES_S[zone].hp, spawn: 1, armour: 0 });
}

export const titanReady = (s: GameState, t: TitanDef) =>
  s.sleeper.descent.maxZone >= t.zone - (t.zone === 6 ? 1 : 0) && !(s.sleeper.descent.titanCd[t.id]! > 0) &&
  (t.id !== "sleeper" || (s.sleeper.descent.titanKills.hand ?? 0) > 0);

export function fightTitan(s: GameState, id: TitanId): GameState {
  const t = TITAN_MAP[id];
  if (!titanReady(s, t)) return s;
  return withD(s, { titan: id, enemyHp: t.hp, spawn: 1, armour: 0, silence: 6 });
}

export function castRite(s: GameState, id: RiteId): GameState {
  const d = s.sleeper.descent;
  const r = RITES.find((x) => x.id === id)!;
  if (!riteOpen(s, r) || (d.cds[id] ?? 0) > 0 || d.down > 0 || d.spawn > 0) return s;
  const w = witness(s);
  const cds = { ...d.cds, [id]: r.cd * w.cdMult };
  let next = withD(s, { cds });
  const hit = (k: number) => (next = damage(next, w.might * k));
  if (id === "strike") hit(2);
  if (id === "heavy") hit(5);
  if (id === "ward") next = withD(next, { block: next.sleeper.descent.block + 1 });
  if (id === "parry") next = withD(next, { block: next.sleeper.descent.block + 1, parry: true });
  if (id === "mend") next = withD(next, { hp: Math.min(w.maxHp, next.sleeper.descent.hp + w.maxHp * 0.4) });
  if (id === "salt") next = withD(next, { sanity: Math.min(100, next.sleeper.descent.sanity + 40) });
  if (id === "brand") next = withD(next, { brand: 5, brandDps: w.might * 2 });
  if (id === "bell") next = withD(next, { stun: 3 });
  if (id === "litany") next = withD(next, { litany: 6 });
  if (id === "martyr") {
    next = withD(next, { hp: next.sleeper.descent.hp - w.maxHp * 0.3 });
    hit(20);
  }
  return next;
}

// ---------- combat ----------

const enemyOf = (s: GameState) => {
  const d = s.sleeper.descent;
  if (d.titan) {
    const t = TITAN_MAP[d.titan];
    return { name: t.name, hp: t.hp, atk: t.atk, sanity: t.sanity };
  }
  const z = ZONES_S[d.zone];
  return { name: z.enemy, hp: z.hp, atk: z.atk, sanity: z.sanity };
};
export { enemyOf };

const log = (d: Descent, line: string) => [line, ...d.log].slice(0, 4);

function damage(s: GameState, amount: number): GameState {
  const d = s.sleeper.descent;
  if (d.down > 0 || d.spawn > 0) return s;
  let dmg = amount * (d.litany > 0 ? 3 : 1);
  if (d.titan === "census") dmg /= 1 + d.armour;
  if (d.titan === "sleeper") return withD(s, { sleeperDmg: d.sleeperDmg + dmg });
  const hp = d.enemyHp - dmg;
  if (hp > 0) return withD(s, { enemyHp: hp });
  return kill(s);
}

function kill(s: GameState): GameState {
  const d = s.sleeper.descent;
  const w = witness(s);
  let next = s;
  let line: string;
  if (d.titan) {
    const t = TITAN_MAP[d.titan];
    const first = !d.titanKills[t.id];
    next = withD(next, {
      titanKills: { ...d.titanKills, [t.id]: (d.titanKills[t.id] ?? 0) + 1 },
      titanCd: { ...d.titanCd, [t.id]: t.respawn },
    });
    if (t.item) next = gainItem(next, t.item);
    for (let i = 0; i < t.sigils; i++) next = gainSigil(next, SIGIL_IDS[Math.floor(Math.random() * SIGIL_IDS.length)]);
    if (first && RECORD_MAP[t.id]) next = withS(next, { records: [...next.sleeper.records, t.id] });
    next = { ...next, whispers: next.whispers.add(ZONES_S[Math.min(5, t.zone)].whispers * 50 * whisperMult(next)) };
    line = `${t.name} falls${first && RECORD_MAP[t.id] ? ": its record is sealed in the Ministry" : ""}`;
    next = withD(next, { titan: null, enemyHp: ZONES_S[d.zone].hp, spawn: 2, armour: 0 });
  } else {
    const z = ZONES_S[d.zone];
    const kills = d.kills.map((k, i) => (i === d.zone ? k + 1 : k));
    let maxZone = d.maxZone;
    if (d.zone === maxZone && kills[d.zone] >= KILLS_TO_OPEN && maxZone < ZONES_S.length - 1) {
      maxZone++;
      const rec = `z${d.zone}`;
      if (RECORD_MAP[rec] && !next.sleeper.records.includes(rec)) next = withS(next, { records: [...next.sleeper.records, rec] });
    }
    next = { ...next, whispers: next.whispers.add(z.whispers * whisperMult(next)) };
    next = withD(next, { kills, maxZone, enemyHp: z.hp, spawn: 1.5 });
    line = `${z.enemy} falls`;
    for (const it of zoneItems(d.zone)) if (Math.random() < z.drop * w.find) {
      next = gainItem(next, it.id);
      line += `, dropped ${it.name}`;
    }
    if (Math.random() < 0.08 * mult(next, "sigils")) {
      const sig = z.sigils[Math.floor(Math.random() * z.sigils.length)];
      next = gainSigil(next, sig);
      line += `, found a ${SIGILS[sig]} sigil`;
    }
  }
  return withD(next, { log: log(next.sleeper.descent, line), brand: 0 });
}

function gainItem(s: GameState, id: string): GameState {
  const it = s.sleeper.items[id];
  const items = { ...s.sleeper.items, [id]: it ? { ...it, copies: it.copies + 1 } : { level: 0, copies: 0 } };
  let next = withS(s, { items, lastDrop: id });
  // auto-feed duplicates, auto-equip into an empty slot
  if (it) next = feed(next, id);
  else next = equipItem(next, id);
  return next;
}
const gainSigil = (s: GameState, id: SigilId) => withS(s, { sigils: { ...s.sleeper.sigils, [id]: (s.sleeper.sigils[id] ?? 0) + 1 } });

const STEP = 0.25;
function tickDescent(s: GameState, dt: number): GameState {
  if (!descentOpen(s)) return s;
  let next = s;
  // titan timers
  const tc = { ...next.sleeper.descent.titanCd };
  for (const k of Object.keys(tc) as TitanId[]) tc[k] = Math.max(0, tc[k]! - dt);
  next = withD(next, { titanCd: tc });
  const steps = Math.min(600, Math.ceil(dt / STEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) next = combatStep(next, h);
  return next;
}

function combatStep(s: GameState, h: number): GameState {
  const w = witness(s);
  let d = { ...s.sleeper.descent, cds: { ...s.sleeper.descent.cds } };
  if (d.hp < 0) d.hp = w.maxHp;
  for (const k of Object.keys(d.cds) as RiteId[]) d.cds[k] = Math.max(0, d.cds[k]! - h);
  d.litany = Math.max(0, d.litany - h);
  d.sanity = Math.min(100, d.sanity + w.sanityRegen * h);
  if (d.down > 0) {
    d.down -= h;
    if (d.down <= 0) d.hp = w.maxHp;
    return withD(s, d);
  }
  if (d.spawn > 0) {
    d.spawn -= h;
    return withD(s, d);
  }
  d.hp = Math.min(w.maxHp, d.hp + w.maxHp * w.regen * h);
  let next = withD(s, d);
  // Witness auto-attack, brand
  d = next.sleeper.descent;
  if (d.brand > 0) {
    next = withD(next, { brand: d.brand - h });
    next = damage(next, d.brandDps * h);
  }
  d = next.sleeper.descent;
  if (d.swing - h <= 0) {
    next = withD(next, { swing: 1 });
    next = damage(next, w.might * w.autoMult);
  } else next = withD(next, { swing: d.swing - h });
  // Autonomy casts whatever is ready
  if (lv(next, "autonomy")) for (const r of RITES) next = castRite(next, r.id);
  d = next.sleeper.descent;
  if (d.spawn > 0 || d.down > 0) return next;
  // titan gimmicks
  if (d.titan === "static") {
    const silence = d.silence - h;
    if (silence <= 0) {
      const open = RITES.filter((r) => riteOpen(next, r));
      const r = open[Math.floor(Math.random() * open.length)];
      next = withD(next, { silence: 6, cds: { ...d.cds, [r.id]: Math.max(d.cds[r.id] ?? 0, 6) } });
    } else next = withD(next, { silence });
  }
  d = next.sleeper.descent;
  // enemy turn
  if (d.stun > 0) return withD(next, { stun: d.stun - h });
  if (d.enemySwing - h > 0) return withD(next, { enemySwing: d.enemySwing - h });
  const e = enemyOf(next);
  let hpHit = Math.max(e.atk * 0.1, e.atk - w.ward);
  let sanHit = e.sanity;
  if (d.titan === "choirmaster") hpHit *= 1 + 0.1 * next.sleeper.choir.fight;
  if (d.titan === "hand" && d.enemyHp < TITAN_MAP.hand.hp / 2) {
    sanHit += hpHit / w.maxHp * 30;
    hpHit = 0;
  }
  const patch: Partial<Descent> = { enemySwing: 2 };
  if (d.block > 0) {
    patch.block = d.block - 1;
    if (d.parry) {
      patch.parry = false;
      next = withD(next, patch);
      return damage(next, w.might * 3);
    }
    return withD(next, patch);
  }
  if (d.titan === "census") patch.armour = d.armour + 0.05;
  patch.hp = d.hp - hpHit;
  patch.sanity = d.sanity - sanHit;
  next = addDread(withD(next, patch), sanHit * 0.02);
  d = next.sleeper.descent;
  if (d.hp <= 0) return withD(next, { hp: 0, down: 8, titan: null, enemyHp: ZONES_S[d.zone].hp, block: 0, parry: false, armour: 0, log: log(d, "The Witness falls. Rising in 8s") });
  if (d.sanity <= 0) {
    next = addDread(next, 10);
    return withD(next, { sanity: 100, spawn: 3, titan: null, enemyHp: ZONES_S[d.zone].hp, armour: 0, log: log(d, "Sanity breaks. The Witness flees (+10 dread)") });
  }
  return next;
}

// ---------- tick ----------

export function tickSleeper(s: GameState, dt: number): GameState {
  if (!sleeperOpen(s)) return s;
  let next: GameState = { ...s, whispers: s.whispers.add(whispersPerSec(s) * dt) };
  const sl = next.sleeper;
  // ritual
  if (sl.ritual > 0) next = sl.ritual - dt <= 0 ? finishRitual(next) : withS(next, { ritual: sl.ritual - dt });
  // choir: watchers fade, loyalty drifts, dreamers find sigils
  const c = sl.choir;
  const target = Math.min(100, 50 + 10 * c.watch + 20 * lv(next, "oath") - 2 * (c.chant + c.fight));
  const loyalty = sl.loyalty + (target - sl.loyalty) * Math.min(1, dt / 600);
  const watchers = Math.max(0, sl.watchers - (dt / 1800) * (1 + 0.5 * c.watch) * (lv(next, "doublethink") ? 2 : 1));
  next = withS(next, { loyalty, watchers });
  if (c.dream && Math.random() < (c.dream * dt) / 600) next = gainSigil(next, SIGIL_IDS[Math.floor(Math.random() * SIGIL_IDS.length)]);
  // dread: decays, floors at taint, low loyalty feeds it
  const decay = (0.5 / 60) * mult(next, "calm") * dt;
  const unrest = loyalty < 30 ? (1 / 60) * dt : 0;
  next = addDread(next, unrest - decay);
  return tickDescent(next, dt);
}

/** everything a ritual or rewrite does outside the Sleeper's panels */
export const sleeperEnergyMult = (s: GameState) => mult(s, "energy") * (dreadTier(s) >= 1 ? 0.5 : 1);
export const sleeperDarkMult = (s: GameState) => mult(s, "dark");
