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
  /** filled hull silhouette: one closed shape */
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
      "M72,102 L100,96 L150,108 L157.8,107.9 L146,54 L176,54 L217.2,106.7 L256,106 L336,118 L380,140 L336,162 L256,174 L217.2,173.3 L176,226 L146,226 L157.8,172.1 L150,172 L100,184 L72,178 L84,140 Z",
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
      "M104,120 L130,108 L196,108.7 L196,98 L140,98 L140,50 L278,50 L298,64 L298,98 L220,98 L220,109 L316,110 L320.6,115.8 L392,108 L398,120 L332.4,130.4 L340,140 L332.4,149.6 L398,160 L392,172 L320.6,164.2 L316,170 L220,171 L220,182 L298,182 L298,216 L278,230 L140,230 L140,182 L196,182 L196,171.3 L130,172 L104,160 Z",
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
      "M84,124 L114,114 L226,115.3 L226,112 L222,112 L206,88 L222,64 L384,64 L428,88 L384,112 L256,112 L256,115.7 L284,116 L310,140 L284,164 L256,164.3 L256,168 L384,168 L428,192 L384,216 L222,216 L206,192 L222,168 L226,168 L226,164.7 L114,166 L84,156 Z",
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
      "M96,104 L120,76 L200,72 L208.8,67.9 L222,30 L322,30 L306.6,69.4 L330,96 L360.5,128 L414,126 L420,140 L414,154 L360.5,152 L330,184 L306.6,210.6 L322,250 L222,250 L208.8,212.1 L200,208 L120,204 L96,176 Z",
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
      "M66,122 L90,100 L109.7,98.8 L102,22 L126,22 L170,64 L246,64 L256,88 L326,92 L336,114 L400,122 L428,140 L400,158 L336,166 L326,188 L256,192 L246,216 L170,216 L126,258 L102,258 L109.7,181.2 L90,180 L66,158 Z",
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
      "M100,140 L118,122 L157.8,115.9 L190,74 L250,40 L312,16 L344,20 L334,46 L274,72 L230,108 L226.7,115.3 L340,118 L388,140 L340,162 L226.7,164.7 L230,172 L274,208 L334,234 L344,260 L312,264 L250,240 L190,206 L157.8,164.1 L118,158 Z",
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
      "M74,106 L94,92 L252.4,92 L264,54 L330,54 L341.6,92 L388,92 L416,124 L416,156 L388,188 L289.6,188 L280,220 L152,220 L142.4,188 L94,188 L74,174 Z",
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
      "M22,74 L84,118 L84,118.8 L89.6,111.5 L97.1,103.3 L105.5,95.8 L114.6,88.9 L124.5,82.7 L135,77.3 L146.2,72.4 L158,68.3 L170.4,64.9 L183.4,62.1 L196.8,60 L201,59.6 L201.9,57.6 L205.8,50.5 L210.3,44.1 L215.4,38.5 L221,33.5 L227.1,29.2 L233.8,25.5 L240.8,22.4 L248.3,19.9 L256.1,18 L264.3,16.6 L272.9,15.8 L281.7,15.4 L290.7,15.5 L300,16 L295.7,19 L291.6,22 L287.9,25.1 L284.5,28.2 L281.4,31.3 L278.6,34.5 L276,37.8 L273.8,41.3 L271.7,44.8 L269.9,48.4 L268.4,52.2 L267.1,56.2 L266.1,59.9 L274.7,60.8 L290.9,63.1 L306.5,66 L321.3,69.5 L335.3,73.6 L348.6,78.2 L361,83.3 L372.6,88.8 L383.3,94.9 L393.1,101.4 L402,108.3 L410,115.7 L417,123.4 L423,131.5 L428,140 L423,148.5 L417,156.6 L410,164.3 L402,171.7 L393.1,178.6 L383.3,185.1 L372.6,191.2 L361,196.8 L348.6,201.8 L335.3,206.4 L321.3,210.5 L306.5,214 L290.9,216.9 L274.7,219.2 L266.1,220.1 L267.1,223.8 L268.4,227.8 L269.9,231.6 L271.7,235.2 L273.8,238.8 L276,242.2 L278.6,245.5 L281.4,248.7 L284.5,251.8 L287.9,254.9 L291.6,258 L295.7,261 L300,264 L290.7,264.5 L281.7,264.6 L272.9,264.2 L264.3,263.4 L256.1,262 L248.3,260.1 L240.8,257.6 L233.8,254.5 L227.1,250.8 L221,246.5 L215.4,241.5 L210.3,235.9 L205.8,229.5 L201.9,222.4 L201,220.4 L196.8,220 L183.4,217.9 L170.4,215.1 L158,211.7 L146.2,207.6 L135,202.8 L124.5,197.3 L114.6,191.1 L105.5,184.2 L97.1,176.7 L89.6,168.5 L84,161.2 L84,162 L22,206 L44,140 Z",
    details: "M200,66 C186,110 186,170 200,214 M264,62 C252,110 252,170 264,218 M324,74 C314,112 314,168 324,206",
    engines: [{ x: 40, y: 140 }],
  },
];

export const SHIP_MAP: Record<string, ShipDef> = Object.fromEntries(SHIPS.map((s) => [s.id, s]));

