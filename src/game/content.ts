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

export type ShipDef = {
  id: string;
  name: string;
  desc: string;
  /** zone index that must be unlocked to fly it */
  unlockZone: number;
  /** civ tech that unlocks it instead of a sector */
  tech?: string;
  /** slot centers in the 276×170 ship view */
  slots: ShipSlot[];
  /** hull outline in the same 276×170 space, nose pointing right */
  outline: string;
};

export const SHIPS: ShipDef[] = [
  {
    id: "skiff", name: "Skiff", desc: "One of everything", unlockZone: 0,
    slots: [
      { type: "weapon", x: 208, y: 85 },
      { type: "scanner", x: 150, y: 52 },
      { type: "hull", x: 150, y: 118 },
      { type: "engine", x: 70, y: 85 },
    ],
    outline: "M262,85 L210,48 L170,22 L110,22 L84,44 L40,52 L28,85 L40,118 L84,126 L110,148 L170,148 L210,122 Z",
  },
  {
    id: "prospector", name: "Prospector", desc: "Economy: extra engines and scanners", unlockZone: 2,
    slots: [
      { type: "scanner", x: 196, y: 58 },
      { type: "scanner", x: 196, y: 112 },
      { type: "hull", x: 138, y: 85 },
      { type: "engine", x: 74, y: 52 },
      { type: "engine", x: 74, y: 118 },
    ],
    outline: "M250,85 L236,40 L200,20 L56,20 L34,44 L34,126 L56,150 L200,150 L236,130 Z",
  },
  {
    id: "lancer", name: "Lancer", desc: "Four weapon mounts", unlockZone: 3,
    slots: [
      { type: "weapon", x: 220, y: 85 },
      { type: "weapon", x: 166, y: 36 },
      { type: "weapon", x: 166, y: 134 },
      { type: "weapon", x: 166, y: 85 },
      { type: "hull", x: 110, y: 85 },
      { type: "engine", x: 64, y: 85 },
    ],
    outline: "M268,85 L240,60 L208,60 L204,10 L132,10 L120,62 L44,66 L30,85 L44,104 L120,108 L132,160 L204,160 L208,110 L240,110 Z",
  },
  {
    id: "bulwark", name: "Bulwark", desc: "Three hull plates", unlockZone: 5,
    slots: [
      { type: "weapon", x: 222, y: 85 },
      { type: "hull", x: 164, y: 40 },
      { type: "hull", x: 164, y: 85 },
      { type: "hull", x: 164, y: 130 },
      { type: "scanner", x: 108, y: 85 },
      { type: "engine", x: 56, y: 85 },
    ],
    outline: "M256,85 L236,50 L204,14 L120,10 L92,40 L36,56 L26,85 L36,114 L92,130 L120,160 L204,156 L236,120 Z",
  },
  {
    id: "dreadnought", name: "Dreadnought", desc: "Eight slots of heavy armament", unlockZone: 9,
    slots: [
      { type: "weapon", x: 236, y: 85 },
      { type: "weapon", x: 192, y: 40 },
      { type: "weapon", x: 192, y: 130 },
      { type: "hull", x: 144, y: 40 },
      { type: "hull", x: 144, y: 85 },
      { type: "hull", x: 144, y: 130 },
      { type: "scanner", x: 96, y: 85 },
      { type: "engine", x: 46, y: 85 },
    ],
    outline: "M272,85 L258,60 L226,56 L220,12 L112,8 L72,40 L18,54 L8,85 L18,116 L72,130 L112,162 L220,158 L226,114 L258,110 Z",
  },
  // researched at a Shipyard
  {
    id: "corsair", name: "Corsair", desc: "Six weapon mounts, thin hull", unlockZone: 0, tech: "corsair",
    slots: [
      { type: "weapon", x: 228, y: 85 },
      { type: "weapon", x: 182, y: 50 },
      { type: "weapon", x: 182, y: 120 },
      { type: "weapon", x: 136, y: 34 },
      { type: "weapon", x: 136, y: 85 },
      { type: "weapon", x: 136, y: 136 },
      { type: "engine", x: 70, y: 85 },
    ],
    outline: "M270,85 L232,56 L204,40 L172,10 L108,10 L96,54 L40,62 L22,85 L40,108 L96,116 L108,160 L172,160 L204,130 L232,114 Z",
  },
  {
    id: "carrier", name: "Carrier", desc: "Ten balanced slots", unlockZone: 0, tech: "carrier",
    slots: [
      { type: "weapon", x: 230, y: 85 },
      { type: "weapon", x: 188, y: 40 },
      { type: "weapon", x: 188, y: 130 },
      { type: "hull", x: 140, y: 40 },
      { type: "hull", x: 140, y: 85 },
      { type: "hull", x: 140, y: 130 },
      { type: "scanner", x: 92, y: 52 },
      { type: "scanner", x: 92, y: 118 },
      { type: "engine", x: 44, y: 60 },
      { type: "engine", x: 44, y: 110 },
    ],
    outline: "M262,85 L246,46 L214,14 L66,12 L28,30 L14,58 L14,112 L28,140 L66,158 L214,156 L246,124 Z",
  },
  {
    id: "leviathan", name: "Leviathan", desc: "Twelve slots, built to last", unlockZone: 0, tech: "leviathan",
    slots: [
      { type: "weapon", x: 242, y: 85 },
      { type: "weapon", x: 198, y: 36 },
      { type: "weapon", x: 198, y: 85 },
      { type: "weapon", x: 198, y: 134 },
      { type: "hull", x: 150, y: 36 },
      { type: "hull", x: 150, y: 85 },
      { type: "hull", x: 150, y: 134 },
      { type: "hull", x: 102, y: 36 },
      { type: "hull", x: 102, y: 134 },
      { type: "scanner", x: 102, y: 85 },
      { type: "scanner", x: 54, y: 60 },
      { type: "engine", x: 54, y: 110 },
    ],
    outline: "M272,85 L264,56 L230,8 L78,6 L34,28 L10,56 L6,85 L10,114 L34,142 L78,164 L230,162 L264,114 Z",
  },
];

export const SHIP_MAP: Record<string, ShipDef> = Object.fromEntries(SHIPS.map((s) => [s.id, s]));

