// Research projects, sectors and gear.

export type LabDef = { id: string; name: string; desc: string; per: number; baseTime: number; unlock?: string };

/** each level multiplies its stat by (1 + per·level); one power fills a level in baseTime·1.12^level s */
export const LABS: LabDef[] = [
  { id: "fusion", name: "Fusion", desc: "energy/s", per: 0.1, baseTime: 8 },
  { id: "optics", name: "Optics", desc: "tap value", per: 0.15, baseTime: 6 },
  { id: "synthesis", name: "Synthesis", desc: "matter/s", per: 0.1, baseTime: 15 },
  { id: "weapons", name: "Weapons", desc: "fleet attack", per: 0.1, baseTime: 12 },
  { id: "shields", name: "Shields", desc: "fleet hull", per: 0.1, baseTime: 12 },
  { id: "astrometrics", name: "Astrometrics", desc: "dark matter", per: 0.03, baseTime: 60, unlock: "observatory" },
  { id: "salvage", name: "Salvage", desc: "drop chance", per: 0.02, baseTime: 90, unlock: "salvage" },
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
  // deep sectors
  { id: "wraithhull", name: "Wraith Shell", slot: "hull", stat: "hull", base: 5e6 },
  { id: "quasarscan", name: "Quasar Array", slot: "scanner", stat: "matter", base: 300 },
  { id: "tidalgun", name: "Tidal Driver", slot: "weapon", stat: "attack", base: 1e7 },
  { id: "gravdrive", name: "Graviton Drive", slot: "engine", stat: "energy", base: 700 },
  { id: "archonplate", name: "Archon Plate", slot: "hull", stat: "hull", base: 3e8 },
  { id: "ringcutter", name: "Ringcutter", slot: "weapon", stat: "attack", base: 6e8 },
  { id: "cinderscan", name: "Cinder Lens", slot: "scanner", stat: "matter", base: 900 },
  { id: "titanhull", name: "Titan Hull", slot: "hull", stat: "hull", base: 2e10 },
  { id: "mirrorgun", name: "Mirror Cannon", slot: "weapon", stat: "attack", base: 4e10 },
  { id: "mirrordrive", name: "Mirror Drive", slot: "engine", stat: "energy", base: 2000 },
  { id: "heraldplate", name: "Herald Aegis", slot: "hull", stat: "hull", base: 1.5e12 },
  { id: "lastscan", name: "Last Light Array", slot: "scanner", stat: "matter", base: 2500 },
  { id: "unmaker", name: "Unmaker", slot: "weapon", stat: "attack", base: 3e12 },
  { id: "timedrive", name: "Chronal Drive", slot: "engine", stat: "energy", base: 6000 },
];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
/** item level cap before Stellar Forge; each Stellar Forge level adds 2 */
export const BASE_ITEM_CAP = 5;
export const ITEM_CAP_PER_FORGE = 2;

/** stat at a level: base at 1, ×1.5 per level (each level costs two of the one below) */
export const itemValue = (def: ItemDef, level: number) => def.base * 1.5 ** (level - 1);

/** inventory key for an item at a level */
export const itemKey = (id: string, level: number) => `${id}:${level}`;
export const parseKey = (key: string) => {
  const [id, level] = key.split(":");
  return { id, level: Number(level), def: ITEM_MAP[id] };
};
export const keyValue = (key: string) => {
  const { def, level } = parseKey(key);
  return itemValue(def, level);
};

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
  { name: "Asteroid Belt", enemy: "Mining Drone", hp: 30, atk: 2, energy: 25, matter: 1, drop: 0.1, drops: ["laser", "scrap"] },
  { name: "Kuiper Drift", enemy: "Scavenger", hp: 300, atk: 14, energy: 300, matter: 8, drop: 0.1, drops: ["ion", "icescan", "laser"] },
  { name: "Nebula Edge", enemy: "Corsair", hp: 4000, atk: 110, energy: 4000, matter: 60, drop: 0.1, drops: ["lance", "nebshield"] },
  { name: "Pirate Reach", enemy: "Raider Captain", hp: 6e4, atk: 900, energy: 6e4, matter: 500, drop: 0.09, drops: ["cannon", "warp"] },
  { name: "Dead Station", enemy: "Sentinel", hp: 1e6, atk: 9000, energy: 1e6, matter: 4000, drop: 0.08, drops: ["armor", "deepscan"] },
  { name: "Ion Storm", enemy: "Storm Warden", hp: 2e7, atk: 1e5, energy: 2e7, matter: 4e4, drop: 0.07, drops: ["storm", "ioncannon"] },
  { name: "Black Rim", enemy: "Leviathan", hp: 4e8, atk: 1.2e6, energy: 4e8, matter: 4e5, drop: 0.06, drops: ["bulwark", "voidlens"] },
  { name: "Singularity", enemy: "Star Eater", hp: 1e10, atk: 1.5e7, energy: 1e10, matter: 5e6, drop: 0.05, drops: ["horizon", "eventdrive"] },
  { name: "Quasar Fringe", enemy: "Pulse Wraith", hp: 3e11, atk: 2e8, energy: 3e11, matter: 6e7, drop: 0.05, drops: ["wraithhull", "quasarscan"] },
  { name: "Graviton Sea", enemy: "Tidal Maw", hp: 1e13, atk: 3e9, energy: 1e13, matter: 8e8, drop: 0.045, drops: ["tidalgun", "gravdrive"] },
  { name: "Pale Cluster", enemy: "Archon", hp: 4e14, atk: 4e10, energy: 4e14, matter: 1e10, drop: 0.04, drops: ["archonplate"] },
  { name: "Shattered Ring", enemy: "Ringbreaker", hp: 1.5e16, atk: 6e11, energy: 1.5e16, matter: 1.2e11, drop: 0.04, drops: ["ringcutter", "cinderscan"] },
  { name: "Ember Void", enemy: "Cinder Titan", hp: 6e17, atk: 8e12, energy: 6e17, matter: 1.5e12, drop: 0.035, drops: ["titanhull"] },
  { name: "Mirror Expanse", enemy: "Reflector", hp: 2.5e19, atk: 1.2e14, energy: 2.5e19, matter: 2e13, drop: 0.03, drops: ["mirrorgun", "mirrordrive"] },
  { name: "Last Light", enemy: "Herald", hp: 1e21, atk: 1.6e15, energy: 1e21, matter: 2.5e14, drop: 0.03, drops: ["heraldplate", "lastscan"] },
  { name: "Edge of Time", enemy: "The Unmade", hp: 5e22, atk: 2.5e16, energy: 5e22, matter: 3e15, drop: 0.025, drops: ["unmaker", "timedrive"] },
];

export const KILLS_TO_ADVANCE = 10;
export const RESPAWN_S = 5;

// ---------- ships ----------

export type ShipSlot = { type: Slot; x: number; y: number };

/** ship view size; slots and the hull art in public/ships/<id>.svg use this space, nose pointing right */
export const SHIP_W = 440;
export const SHIP_H = 280;

export type ShipDef = {
  id: string;
  name: string;
  desc: string;
  /** zone index that must be unlocked to fly it */
  unlockZone: number;
  /** civ tech that unlocks it instead of a sector */
  tech?: string;
  /** slot centers in the ship view */
  slots: ShipSlot[];
  /** exhaust glow positions */
  engines: { x: number; y: number }[];
};

const S = (type: Slot, x: number, y: number): ShipSlot => ({ type, x, y });

export const SHIPS: ShipDef[] = [
  {
    // a small dart with two swept fins
    id: "skiff", name: "Skiff", desc: "One of everything", unlockZone: 0,
    slots: [S("weapon", 296, 140), S("scanner", 232, 140), S("hull", 168, 140), S("engine", 110, 140)],
    engines: [{ x: 74, y: 140 }],
  },
  {
    // a hauler: central keel, two cargo pods on struts, sensor prongs up front
    id: "prospector", name: "Prospector", desc: "Economy: extra engines and scanners", unlockZone: 2,
    slots: [
      S("scanner", 244, 74), S("scanner", 244, 206), S("hull", 252, 140),
      S("engine", 170, 74), S("engine", 170, 206),
    ],
    engines: [{ x: 140, y: 74 }, { x: 140, y: 206 }, { x: 104, y: 140 }],
  },
  {
    // twin railgun booms either side of a narrow spine
    id: "lancer", name: "Lancer", desc: "Four weapon mounts", unlockZone: 3,
    slots: [
      S("weapon", 340, 88), S("weapon", 262, 88), S("weapon", 340, 192), S("weapon", 262, 192),
      S("hull", 206, 140), S("engine", 124, 140),
    ],
    engines: [{ x: 86, y: 140 }, { x: 208, y: 88 }, { x: 208, y: 192 }],
  },
  {
    // a fortress: thick keel, layered armour plates, ram prow
    id: "bulwark", name: "Bulwark", desc: "Three hull plates", unlockZone: 5,
    slots: [
      S("weapon", 338, 140), S("hull", 264, 90), S("hull", 264, 140), S("hull", 264, 190),
      S("scanner", 196, 140), S("engine", 128, 140),
    ],
    engines: [{ x: 98, y: 112 }, { x: 98, y: 168 }],
  },
  {
    // a long capital ship with a stepped superstructure and swept rear wings
    id: "dreadnought", name: "Dreadnought", desc: "Eight slots of heavy armament", unlockZone: 9,
    slots: [
      S("weapon", 370, 140), S("weapon", 300, 116), S("weapon", 300, 164),
      S("hull", 228, 92), S("hull", 228, 140), S("hull", 228, 188),
      S("scanner", 158, 140), S("engine", 96, 140),
    ],
    engines: [{ x: 68, y: 128 }, { x: 68, y: 152 }],
  },
  // researched at a Shipyard
  {
    // a raider with forward-swept pincer wings
    id: "corsair", name: "Corsair", desc: "Six weapon mounts, thin hull", unlockZone: 0, tech: "corsair",
    slots: [
      S("weapon", 352, 140), S("weapon", 288, 140), S("weapon", 238, 80), S("weapon", 238, 200),
      S("weapon", 306, 44), S("weapon", 306, 236), S("engine", 138, 140),
    ],
    engines: [{ x: 102, y: 140 }],
  },
  {
    // a flat-top carrier: launch deck, offset command island, belly hangar
    id: "carrier", name: "Carrier", desc: "Ten balanced slots", unlockZone: 0, tech: "carrier",
    slots: [
      S("weapon", 352, 116), S("weapon", 352, 164), S("weapon", 292, 164),
      S("hull", 292, 116), S("hull", 232, 116), S("hull", 232, 164),
      S("scanner", 172, 116), S("scanner", 172, 164),
      S("engine", 112, 116), S("engine", 112, 164),
    ],
    engines: [{ x: 76, y: 116 }, { x: 76, y: 164 }],
  },
  {
    // a living hull: curved body, dorsal fins, forked tail
    id: "leviathan", name: "Leviathan", desc: "Twelve slots, built to last", unlockZone: 0, tech: "leviathan",
    slots: [
      S("weapon", 352, 116), S("weapon", 352, 164), S("weapon", 292, 92), S("weapon", 292, 188),
      S("hull", 292, 140), S("hull", 232, 92), S("hull", 232, 140), S("hull", 232, 188), S("hull", 172, 140),
      S("scanner", 172, 92), S("scanner", 172, 188), S("engine", 112, 140),
    ],
    engines: [{ x: 40, y: 140 }],
  },
];

export const SHIP_MAP: Record<string, ShipDef> = Object.fromEntries(SHIPS.map((s) => [s.id, s]));

