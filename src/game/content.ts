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

/** ship view size; slots and outlines use this space, nose pointing right */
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
  /** filled hull silhouette; may hold several subpaths (wings, pods) */
  outline: string;
  /** panel lines drawn over the hull */
  details?: string;
  /** exhaust glow positions */
  engines: { x: number; y: number }[];
};

const S = (type: Slot, x: number, y: number): ShipSlot => ({ type, x, y });

export const SHIPS: ShipDef[] = [
  {
    // a small dart with two swept fins
    id: "skiff", name: "Skiff", desc: "One of everything", unlockZone: 0,
    slots: [S("weapon", 296, 140), S("scanner", 232, 140), S("hull", 168, 140), S("engine", 110, 140)],
    outline:
      "M380,140 L336,118 L256,106 L150,108 L100,96 L72,102 L84,140 L72,178 L100,184 L150,172 L256,174 L336,162 Z " +
      "M226,108 L176,54 L146,54 L160,108 Z M226,172 L176,226 L146,226 L160,172 Z",
    details: "M336,118 L336,162 M150,108 L150,172",
    engines: [{ x: 74, y: 140 }],
  },
  {
    // a hauler: central keel, two cargo pods on struts, sensor prongs up front
    id: "prospector", name: "Prospector", desc: "Economy: extra engines and scanners", unlockZone: 2,
    slots: [
      S("scanner", 244, 74), S("scanner", 244, 206), S("hull", 252, 140),
      S("engine", 170, 74), S("engine", 170, 206),
    ],
    outline:
      "M340,140 L316,110 L130,108 L104,120 L104,160 L130,172 L316,170 Z " +
      "M140,50 H278 L298,64 V98 H140 Z M140,230 H278 L298,216 V182 H140 Z " +
      "M196,98 H220 V182 H196 Z " +
      "M316,120 L392,108 L398,120 L322,132 Z M316,160 L392,172 L398,160 L322,148 Z",
    details: "M206,50 V98 M206,182 V230 M130,140 H316",
    engines: [{ x: 140, y: 74 }, { x: 140, y: 206 }, { x: 104, y: 140 }],
  },
  {
    // twin railgun booms either side of a narrow spine
    id: "lancer", name: "Lancer", desc: "Four weapon mounts", unlockZone: 3,
    slots: [
      S("weapon", 340, 88), S("weapon", 262, 88), S("weapon", 340, 192), S("weapon", 262, 192),
      S("hull", 206, 140), S("engine", 124, 140),
    ],
    outline:
      "M310,140 L284,116 L114,114 L84,124 L84,156 L114,166 L284,164 Z " +
      "M222,64 H384 L428,88 L384,112 H222 L206,88 Z M222,168 H384 L428,192 L384,216 H222 L206,192 Z " +
      "M226,106 H256 V174 H226 Z",
    details: "M384,72 V104 M384,176 V208 M114,114 V166",
    engines: [{ x: 86, y: 140 }, { x: 208, y: 88 }, { x: 208, y: 192 }],
  },
  {
    // a fortress: thick keel, layered armour plates, ram prow
    id: "bulwark", name: "Bulwark", desc: "Three hull plates", unlockZone: 5,
    slots: [
      S("weapon", 338, 140), S("hull", 264, 90), S("hull", 264, 140), S("hull", 264, 190),
      S("scanner", 196, 140), S("engine", 128, 140),
    ],
    outline:
      "M372,140 L330,96 L300,62 L230,58 L200,72 L120,76 L96,104 L96,176 L120,204 L200,208 L230,222 L300,218 L330,184 Z " +
      "M372,140 L414,126 L420,140 L414,154 Z " +
      "M300,58 L322,30 L222,30 L206,58 Z M300,222 L322,250 L222,250 L206,222 Z",
    details: "M230,58 V222 M300,62 V218 M120,76 V204",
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
    outline:
      "M428,140 L400,122 L336,114 L326,92 L256,88 L246,64 L170,64 L158,96 L90,100 L66,122 L66,158 L90,180 " +
      "L158,184 L170,216 L246,216 L256,192 L326,188 L336,166 L400,158 Z " +
      "M170,64 L126,22 L102,22 L122,98 Z M170,216 L126,258 L102,258 L122,182 Z",
    details: "M256,88 V192 M326,92 V188 M158,96 V184",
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
    outline:
      "M388,140 L340,118 L170,114 L118,122 L100,140 L118,158 L170,166 L340,162 Z " +
      "M150,118 L190,74 L250,40 L312,16 L344,20 L334,46 L274,72 L230,108 L222,118 Z " +
      "M150,162 L190,206 L250,240 L312,264 L344,260 L334,234 L274,208 L230,172 L222,162 Z",
    details: "M170,114 V166 M340,118 V162",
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
    outline:
      "M416,124 L388,92 L94,92 L74,106 L74,174 L94,188 L388,188 L416,156 Z " +
      "M250,92 L264,54 L330,54 L344,92 Z " +
      "M140,188 L152,220 L280,220 L292,188 Z",
    details: "M94,140 H400 M264,54 V92 M330,54 V92",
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
    outline:
      "M428,140 C404,94 336,62 240,58 C160,56 96,84 72,140 C96,196 160,224 240,222 C336,218 404,186 428,140 Z " +
      "M196,62 C208,26 250,12 300,16 C276,32 266,48 264,62 Z M196,218 C208,254 250,268 300,264 C276,248 266,232 264,218 Z " +
      "M84,118 L22,74 L44,140 L22,206 L84,162 Z",
    details: "M200,66 C186,110 186,170 200,214 M264,62 C252,110 252,170 264,218 M324,74 C314,112 314,168 324,206",
    engines: [{ x: 40, y: 140 }],
  },
];

export const SHIP_MAP: Record<string, ShipDef> = Object.fromEntries(SHIPS.map((s) => [s.id, s]));

