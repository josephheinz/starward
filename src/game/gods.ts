// Old gods: a circle laid out just so binds a god until the next Big Bang. Sacrificing the universe to it enshrines it forever.
import type { Effect, SigilId } from "./sleeper";

export type GodId =
  | "furnace" | "oth" | "nyl" | "sathroch" | "unborn" | "gharn" | "ilun" | "hush"
  | "vey" | "kharvessa" | "finger" | "asheth" | "qor" | "twins" | "crown" | "azhum";

export type GodDef = {
  id: GodId;
  name: string;
  /** sigils in ring order; any rotation or mirror counts */
  circle: SigilId[];
  /** effect -> [while bound, once enshrined] */
  effects: Partial<Record<Effect, [number, number]>>;
  lore: string;
  /** every other god's effects ×this [while bound, once enshrined] */
  amp?: [number, number];
};

export const SHRINE_MAX = 5;

export const GODS: GodDef[] = [
  { id: "furnace", name: "Ygg-Vhal, the Furnace Mother", circle: ["bell", "mouth", "bell", "mouth"], effects: { energy: [100, 1e4] }, lore: "She was burning before there was anything to burn." },
  { id: "oth", name: "Oth the Accreting", circle: ["salt", "hand", "salt"], effects: { matter: [20, 400] }, lore: "Every grain of dust remembers falling toward Oth." },
  { id: "nyl", name: "Nyl Below-Light", circle: ["key", "mouth", "eye"], effects: { dark: [10, 100] }, lore: "What the stars cast, Nyl keeps." },
  { id: "sathroch", name: "Sathroch of Endings", circle: ["thorn", "key", "thorn", "key"], effects: { entropy: [5, 25] }, lore: "It does not cause the end. It only waits there, patiently." },
  { id: "unborn", name: "The Unborn Choir", circle: ["bell", "eye", "mouth", "key", "salt"], effects: { aether: [2, 4] }, lore: "Voices from universes that were never allowed to begin." },
  { id: "gharn", name: "Gharn Anvil-Tongue", circle: ["hand", "blade", "hand"], effects: { alloys: [10, 100] }, lore: "Its every word is struck, never spoken." },
  { id: "ilun", name: "Ilun the Reader", circle: ["eye", "key", "eye"], effects: { science: [10, 100] }, lore: "It has read your civilisation twice and dog-eared the ending." },
  { id: "hush", name: "The Ninefold Hush", circle: ["mouth", "eye", "mouth", "bell"], effects: { whispers: [3, 10] }, lore: "Nine mouths, and not one of them has finished a sentence." },
  { id: "vey", name: "Vey, Who Eats Clocks", circle: ["salt", "key", "bell", "key"], effects: { research: [5, 25] }, lore: "Feed it an hour and you get a minute back, chewed." },
  { id: "kharvessa", name: "Khar-Vessa of the Drowned Fleet", circle: ["blade", "thorn", "blade", "eye"], effects: { fleet: [10, 100] }, lore: "Every ship lost in the void still answers her call to muster." },
  { id: "finger", name: "The Finger", circle: ["hand", "hand", "hand"], effects: { tap: [100, 1e4] }, lore: "It pointed once, and a galaxy turned to look." },
  { id: "asheth", name: "Asheth the Unblinking", circle: ["eye", "blade", "eye", "blade", "eye", "blade"], effects: { damage: [3, 10], hp: [3, 10] }, lore: "It sees the Witness and approves." },
  { id: "qor", name: "Qor of Many Pockets", circle: ["hand", "eye", "key", "blade"], effects: { sigils: [3, 5], loot: [3, 5] }, lore: "Qor has taken something from everyone. Usually they never notice." },
  { id: "twins", name: "The Twins Who Share a Name", circle: ["mouth", "bell", "salt", "hand", "mouth", "bell"], effects: { energy: [20, 400], matter: [20, 400] }, lore: "Speak the name once and both of them turn around." },
  { id: "crown", name: "The Hollow Crown", circle: ["thorn", "salt", "key", "bell", "hand", "eye"], effects: { cooldown: [0.5, 0.25], calm: [3, 10] }, lore: "It rules nothing, and is quite content with that." },
  { id: "azhum", name: "Azh-Ummar, Who Dreams the Gods", circle: ["eye", "thorn", "mouth", "thorn", "eye"], effects: {}, amp: [2, 5], lore: "The other gods are only its dreams, and it is dreaming harder." },
];
export const GOD_MAP = Object.fromEntries(GODS.map((g) => [g.id, g])) as Record<GodId, GodDef>;

const rotations = (a: SigilId[]) => a.map((_, i) => [...a.slice(i), ...a.slice(0, i)].join(","));
const forms = (a: SigilId[]) => new Set([...rotations(a), ...rotations([...a].reverse())]);

/** the god a circle calls, ignoring empty sockets */
export function godFor(circle: (SigilId | null)[]): GodDef | null {
  const ring = circle.filter((x): x is SigilId => !!x);
  if (ring.length < 3) return null;
  const key = ring.join(",");
  return GODS.find((g) => g.circle.length === ring.length && forms(g.circle).has(key)) ?? null;
}

/** each enshrined god: these ×3 */
const PANTHEON: Effect[] = ["energy", "matter", "dark", "entropy"];
export const PANTHEON_MULT = 3;
/** share of aether and legacy total a sacrifice gives back, per enshrined god (counting the new one) */
export const TITHE = 0.2;
export const PERKS = [
  `Pantheon: energy, matter, dark matter and entropy ×${PANTHEON_MULT} per enshrined god`,
  `Tithe: a sacrifice returns ${TITHE * 100}% of your total aether and legacy per enshrined god, counting the new one`,
  "Remembrance: once a god is enshrined, all automation works without buying it",
];

/** product of the bound god and every enshrined god for one effect */
export function godMult(vow: GodId | null, shrine: GodId[], e: Effect) {
  // Azh-Ummar strengthens every other god: boosts grow, reductions shrink
  const k = (vow ? GOD_MAP[vow].amp?.[0] ?? 1 : 1) * shrine.reduce((a, id) => a * (GOD_MAP[id].amp?.[1] ?? 1), 1);
  const amp = (v: number | undefined) => (v === undefined ? 1 : v >= 1 ? v * k : v / k);
  let m = PANTHEON.includes(e) ? PANTHEON_MULT ** shrine.length : 1;
  if (vow) m *= amp(GOD_MAP[vow].effects[e]?.[0]);
  for (const id of shrine) m *= amp(GOD_MAP[id].effects[e]?.[1]);
  return m;
}
