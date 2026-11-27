// Research projects, sectors and gear.

export type LabDef = { id: string; name: string; desc: string; per: number; baseTime: number };

/** each level multiplies its stat by (1 + per·level); one power fills a level in baseTime·1.15^level s */
export const LABS: LabDef[] = [
  { id: "fusion", name: "Fusion", desc: "energy/s", per: 0.1, baseTime: 5 },
  { id: "optics", name: "Optics", desc: "tap value", per: 0.15, baseTime: 4 },
  { id: "synthesis", name: "Synthesis", desc: "matter/s", per: 0.1, baseTime: 12 },
  { id: "weapons", name: "Weapons", desc: "fleet attack", per: 0.1, baseTime: 8 },
  { id: "shields", name: "Shields", desc: "fleet hull", per: 0.1, baseTime: 8 },
];

export type Slot = "weapon" | "hull" | "engine" | "scanner";
export const SLOTS: Slot[] = ["weapon", "hull", "engine", "scanner"];

export type ItemDef = {
  id: string;
  name: string;
  slot: Slot;
  /** attack, hull: flat; energy, matter: % bonus */
  stat: "attack" | "hull" | "energy" | "matter";
  base: number;
};

export const ITEMS: ItemDef[] = [
  { id: "laser", name: "Pulse Laser", slot: "weapon", stat: "attack", base: 4 },
  { id: "scrap", name: "Scrap Plating", slot: "hull", stat: "hull", base: 30 },
  { id: "ion", name: "Ion Thruster", slot: "engine", stat: "energy", base: 10 },
  { id: "icescan", name: "Ice Scanner", slot: "scanner", stat: "matter", base: 10 },
  { id: "lance", name: "Plasma Lance", slot: "weapon", stat: "attack", base: 40 },
  { id: "nebshield", name: "Nebula Shield", slot: "hull", stat: "hull", base: 300 },
  { id: "cannon", name: "Corsair Cannon", slot: "weapon", stat: "attack", base: 350 },
  { id: "warp", name: "Warp Coil", slot: "engine", stat: "energy", base: 30 },
  { id: "armor", name: "Station Armor", slot: "hull", stat: "hull", base: 4000 },
  { id: "deepscan", name: "Deep Scanner", slot: "scanner", stat: "matter", base: 35 },
  { id: "storm", name: "Storm Drive", slot: "engine", stat: "energy", base: 80 },
  { id: "ioncannon", name: "Ion Cannon", slot: "weapon", stat: "attack", base: 6000 },
  { id: "bulwark", name: "Rim Bulwark", slot: "hull", stat: "hull", base: 1.2e5 },
  { id: "voidlens", name: "Void Lens", slot: "scanner", stat: "matter", base: 100 },
  { id: "horizon", name: "Horizon Lance", slot: "weapon", stat: "attack", base: 2.5e5 },
  { id: "eventdrive", name: "Event Drive", slot: "engine", stat: "energy", base: 250 },
];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const MAX_ITEM_LEVEL = 10;

/** items store copies; level L needs L(L-1)/2 + 1 copies (1, 2, 4, 7, 11, ...) */
export const itemLevel = (copies: number) =>
  Math.min(MAX_ITEM_LEVEL, Math.floor((1 + Math.sqrt(8 * copies - 7)) / 2));

/** stat at a level: base at 1, +50% of base per level after */
export const itemValue = (def: ItemDef, level: number) => def.base * (1 + 0.5 * (level - 1));

export type ZoneDef = {
  name: string;
  enemy: string;
  hp: number;
  atk: number;
  energy: number;
  matter: number;
  drop: number;
  drops: string[];
};

export const ZONES: ZoneDef[] = [
  { name: "Asteroid Belt", enemy: "Mining Drone", hp: 30, atk: 2, energy: 25, matter: 1, drop: 0.12, drops: ["laser", "scrap"] },
  { name: "Kuiper Drift", enemy: "Scavenger", hp: 250, atk: 12, energy: 250, matter: 8, drop: 0.12, drops: ["ion", "icescan", "laser"] },
  { name: "Nebula Edge", enemy: "Corsair", hp: 2500, atk: 90, energy: 3000, matter: 60, drop: 0.18, drops: ["lance", "nebshield"] },
  { name: "Pirate Reach", enemy: "Raider Captain", hp: 3e4, atk: 700, energy: 4e4, matter: 500, drop: 0.15, drops: ["cannon", "warp"] },
  { name: "Dead Station", enemy: "Sentinel", hp: 4e5, atk: 6000, energy: 6e5, matter: 4000, drop: 0.12, drops: ["armor", "deepscan"] },
  { name: "Ion Storm", enemy: "Storm Warden", hp: 6e6, atk: 6e4, energy: 1e7, matter: 4e4, drop: 0.1, drops: ["storm", "ioncannon"] },
  { name: "Black Rim", enemy: "Leviathan", hp: 1e8, atk: 7e5, energy: 2e8, matter: 4e5, drop: 0.08, drops: ["bulwark", "voidlens"] },
  { name: "Singularity", enemy: "Star Eater", hp: 2e9, atk: 1e7, energy: 5e9, matter: 5e6, drop: 0.06, drops: ["horizon", "eventdrive"] },
];

export const KILLS_TO_ADVANCE = 10;
export const RESPAWN_S = 5;
