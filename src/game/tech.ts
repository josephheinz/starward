// Civilization tech tree and policies.
import type { Rare } from "./galaxy";

export type TechDef = {
  id: string;
  name: string;
  desc: string;
  /** science, paid when research starts */
  cost: number;
  rare?: Partial<Record<Rare, number>>;
  /** seconds at 1× research speed */
  time: number;
  requires: string[];
  /** a hull: needs a Shipyard built before research can start */
  hull?: string;
  /** grid cell in the tech panel */
  col: number;
  row: number;
};

export const TECHS: TechDef[] = [
  // tier 1
  { id: "shipyards", name: "Orbital Shipyards", desc: "Unlocks the Shipyard", cost: 120, time: 90, requires: [], col: 0, row: 0 },
  { id: "outposts", name: "Research Outposts", desc: "Unlocks the Research Outpost", cost: 150, time: 120, requires: [], col: 0, row: 1 },
  { id: "civics", name: "Civics", desc: "1 policy slot", cost: 200, time: 150, requires: [], col: 0, row: 2 },
  { id: "industry", name: "Heavy Industry", desc: "Unlocks the Foundry (rocky)", cost: 250, time: 150, requires: [], col: 0, row: 3 },
  { id: "xenology", name: "Xenology", desc: "Study anomalies", cost: 200, time: 150, requires: [], col: 0, row: 4 },
  // tier 2
  { id: "corsair", name: "Corsair Hull", desc: "Ship: six weapon mounts", cost: 1500, time: 600, requires: ["shipyards"], hull: "corsair", col: 1, row: 0 },
  { id: "deepscan", name: "Deep Scanners", desc: "Scans also reveal neighbouring systems, cost ×0.5", cost: 1200, time: 480, requires: ["outposts"], col: 1, row: 1 },
  { id: "bureaucracy", name: "Bureaucracy", desc: "+1 policy slot, policy swaps ×0.5 cooldown", cost: 2000, time: 600, requires: ["civics"], col: 1, row: 2 },
  { id: "extraction", name: "Cryo Extraction", desc: "Unlocks the Crystal Extractor (ice) and Gas Siphon (gas)", cost: 1500, time: 600, requires: ["industry"], col: 1, row: 3 },
  { id: "xenobiology", name: "Xenobiology", desc: "Unlocks the Dig Site (ruins) and Orbital Farm (ocean)", cost: 1500, time: 600, requires: ["xenology"], col: 1, row: 4 },
  // tier 3
  { id: "carrier", name: "Carrier Hull", desc: "Ship: ten balanced slots", cost: 2e4, rare: { crystals: 400, plasma: 400 }, time: 1500, requires: ["corsair"], hull: "carrier", col: 2, row: 0 },
  { id: "archives", name: "Archives", desc: "Unlocks the Galactic Archive wonder", cost: 1.5e4, rare: { relics: 200 }, time: 1200, requires: ["deepscan", "xenobiology"], col: 2, row: 1 },
  { id: "federation", name: "Federation", desc: "+1 policy slot", cost: 2e4, time: 1500, requires: ["bureaucracy"], col: 2, row: 2 },
  { id: "megaengineering", name: "Megaengineering", desc: "Unlocks the Dyson Swarm and Orbital Ring wonders", cost: 2.5e4, rare: { crystals: 500, plasma: 500 }, time: 1800, requires: ["extraction"], col: 2, row: 3 },
  { id: "lore", name: "Precursor Lore", desc: "Anomaly rewards ×3, relics ×2", cost: 1.2e4, rare: { relics: 150 }, time: 1200, requires: ["xenobiology"], col: 2, row: 4 },
  // tier 4
  { id: "leviathan", name: "Leviathan Hull", desc: "Ship: twelve slots, built to last", cost: 2e5, rare: { crystals: 3000, plasma: 3000, biomass: 1500 }, time: 3600, requires: ["carrier"], hull: "leviathan", col: 3, row: 0 },
  { id: "archaeology", name: "Forbidden Archaeology", desc: "Something under the ruins answers. Opens The Sleeper Stirs", cost: 3e5, rare: { relics: 3000 }, time: 3600, requires: ["lore"], col: 3, row: 4 },
  { id: "unification", name: "Galactic Unification", desc: "Unlocks the Stellar Gate wonder: Ascension", cost: 2.5e5, rare: { relics: 1500, biomass: 2000 }, time: 3600, requires: ["federation", "megaengineering"], col: 3, row: 2 },
];
export const TECH_MAP: Record<string, TechDef> = Object.fromEntries(TECHS.map((t) => [t.id, t]));

/** effects: [text, good?] */
export type PolicyDef = { name: string; effects: [string, boolean][] };
export type PolicyId = "industrial" | "academic" | "expansion" | "militarist" | "mercantile" | "isolation";

export const POLICIES: Record<PolicyId, PolicyDef> = {
  industrial: { name: "Industrial Focus", effects: [["Alloys ×1.5", true], ["Science ×0.75", false]] },
  academic: { name: "Academic Charter", effects: [["Science ×1.5", true], ["Alloys ×0.75", false]] },
  expansion: { name: "Manifest Destiny", effects: [["Colony ships ×0.5 cost", true], ["Construction ×0.67 speed", false]] },
  militarist: { name: "Militarism", effects: [["Fleet attack and hull ×2", true], ["Science ×0.8", false]] },
  mercantile: { name: "Mercantile Guilds", effects: [["Rare resources ×2", true], ["Habitats give nothing", false]] },
  isolation: { name: "Isolation", effects: [["Colony energy and matter bonus ×1.5", true], ["Colony ships ×2 cost", false]] },
};
export const POLICY_IDS = Object.keys(POLICIES) as PolicyId[];
export const POLICY_COOLDOWN_S = 120;
