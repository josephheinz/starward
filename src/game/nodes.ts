export type Currency = "energy" | "matter" | "dark" | "entropy" | "alloys" | "science" | "legacy" | "aether" | "whispers";

export const CURRENCY_NAME: Record<Currency, string> = {
  energy: "energy",
  matter: "matter",
  dark: "dark matter",
  entropy: "entropy",
  alloys: "alloys",
  science: "science",
  legacy: "legacy",
  aether: "aether",
  whispers: "whispers",
};

/** which reset clears a node: run on Supernova, dark on Black Hole, entropy (multi-level ones) on Big Bang, civ on Ascension; legacy and aether never */
export type Layer = "run" | "dark" | "entropy" | "civ" | "legacy" | "aether" | "sleeper";

export type NodeDef = {
  id: string;
  name: string;
  desc: string;
  currency: Currency;
  baseCost: number;
  growth: number;
  max: number;
  requires: string[];
  /** a choice: can't be owned together with this node */
  excludes?: string;
  /** only after your first Supernova */
  afterNova?: boolean;
  /** a challenge reward: unlocked by clearing this challenge */
  challenge?: string;
  /** grid cell: x = column (0 = center), y = row (0 = core); integers only */
  x: number;
  y: number;
  layer: Layer;
};

type Def = Omit<NodeDef, "layer"> & { layer?: Layer };

const DEFS: Def[] = [
  { id: "ignition", name: "Ignition", desc: "+1 energy/s", currency: "energy", baseCost: 10, growth: 1, max: 1, requires: [], x: 0, y: 1 },

  // research
  { id: "lab", name: "Research Lab", desc: "Unlocks research. 5 power to assign", currency: "energy", baseCost: 100, growth: 1, max: 1, requires: ["ignition"], x: -4, y: 2 },
  { id: "capacitor", name: "Capacitor", desc: "+2 research power", currency: "matter", baseCost: 60, growth: 1.9, max: 25, requires: ["lab"], x: -4, y: 3 },
  { id: "observatory", name: "Observatory", desc: "Unlocks Astrometrics research", currency: "matter", baseCost: 2e5, growth: 1, max: 1, requires: ["capacitor"], x: -4, y: 4 },
  { id: "salvage", name: "Salvage Bay", desc: "Unlocks Salvage research", currency: "matter", baseCost: 5e6, growth: 1, max: 1, requires: ["observatory"], x: -4, y: 5 },

  // tapping
  { id: "flare", name: "Solar Flare", desc: "+1 energy per tap", currency: "energy", baseCost: 15, growth: 1.35, max: 100, requires: ["ignition"], x: -2, y: 2 },
  { id: "corona", name: "Corona", desc: "Taps also give 0.5% of energy/s", currency: "energy", baseCost: 500, growth: 2.4, max: 20, requires: ["flare"], x: -2, y: 3 },
  { id: "burst", name: "Flare Burst", desc: "Tap value ×2", currency: "energy", baseCost: 1e4, growth: 15, max: 15, requires: ["corona"], x: -2, y: 4 },

  // passive energy
  { id: "cells", name: "Photon Cells", desc: "+2 energy/s", currency: "energy", baseCost: 25, growth: 1.14, max: 200, requires: ["ignition"], x: 0, y: 2 },
  { id: "dyson", name: "Dyson Ring", desc: "Photon Cells ×2", currency: "energy", baseCost: 1000, growth: 14, max: 15, requires: ["cells"], x: -1, y: 3 },
  { id: "fusion", name: "Fusion Core", desc: "+20 energy/s", currency: "energy", baseCost: 2000, growth: 1.16, max: 200, requires: ["cells"], x: 0, y: 3 },
  { id: "magnetar", name: "Magnetar", desc: "Energy/s ×1.5", currency: "energy", baseCost: 5e4, growth: 8, max: 30, requires: ["fusion"], x: 0, y: 4 },
  { id: "pulsar", name: "Pulsar", desc: "+250 energy/s", currency: "energy", baseCost: 2e5, growth: 1.18, max: 200, requires: ["magnetar"], x: 0, y: 5 },

  { id: "neutron", name: "Neutron Star", desc: "+5K energy/s", currency: "energy", baseCost: 1e7, growth: 1.2, max: 150, requires: ["magnetar"], afterNova: true, x: 1, y: 5 },

  // matter
  { id: "accretion", name: "Accretion", desc: "Gather matter: +0.5/s", currency: "energy", baseCost: 250, growth: 1, max: 1, requires: ["ignition"], x: 2, y: 2 },
  { id: "miner", name: "Asteroid Miner", desc: "+1 matter/s", currency: "matter", baseCost: 10, growth: 1.17, max: 200, requires: ["accretion"], x: 2, y: 3 },
  { id: "well", name: "Gravity Well", desc: "Energy/s $\\times\\left(1 + 0.25 \\cdot \\text{level} \\cdot \\log_{10} \\text{matter}\\right)$", currency: "matter", baseCost: 100, growth: 4, max: 20, requires: ["miner"], x: 1, y: 4 },
  { id: "comet", name: "Comet Harvest", desc: "Matter/s ×1.6", currency: "matter", baseCost: 400, growth: 8, max: 25, requires: ["miner"], x: 2, y: 4 },
  { id: "exotic", name: "Exotic Matter", desc: "Energy/s ×1.6", currency: "matter", baseCost: 2e4, growth: 12, max: 25, requires: ["comet"], x: 2, y: 5 },

  { id: "strange", name: "Strange Matter", desc: "Matter/s ×1.5", currency: "matter", baseCost: 1e5, growth: 12, max: 15, requires: ["exotic"], afterNova: true, x: 3, y: 6 },

  // fleet
  { id: "hangar", name: "Hangar", desc: "Unlocks your fleet and sectors", currency: "energy", baseCost: 1e4, growth: 1, max: 1, requires: ["miner"], x: 4, y: 4 },
  { id: "cannons", name: "Rail Cannons", desc: "Fleet attack ×1.3", currency: "matter", baseCost: 300, growth: 4, max: 40, requires: ["hangar"], x: 4, y: 5 },
  { id: "plating", name: "Plating", desc: "Fleet hull ×1.3", currency: "matter", baseCost: 300, growth: 4, max: 40, requires: ["hangar"], x: 5, y: 5 },
  { id: "targeting", name: "Targeting", desc: "Fleet attack ×1.4", currency: "energy", baseCost: 1e8, growth: 20, max: 25, requires: ["cannons"], x: 4, y: 6 },
  { id: "nanobots", name: "Nanobots", desc: "Hull regen ×1.4", currency: "energy", baseCost: 1e8, growth: 20, max: 25, requires: ["plating"], x: 5, y: 6 },

  // choices: one or the other each run
  { id: "overdrive", name: "Overdrive", desc: "Taps ×10, energy/s ×0.5", currency: "energy", baseCost: 2e5, growth: 1, max: 1, requires: ["burst"], excludes: "equilibrium", afterNova: true, x: -2, y: 5 },
  { id: "equilibrium", name: "Equilibrium", desc: "Energy/s ×3, taps ×0.2", currency: "energy", baseCost: 2e5, growth: 1, max: 1, requires: ["burst"], excludes: "overdrive", afterNova: true, x: -1, y: 5 },
  { id: "glass", name: "Glass Cannon", desc: "Fleet attack ×4, hull ×0.25", currency: "matter", baseCost: 1e6, growth: 1, max: 1, requires: ["targeting"], excludes: "ironclad", x: 4, y: 7 },
  { id: "ironclad", name: "Ironclad", desc: "Fleet hull ×4, attack ×0.5", currency: "matter", baseCost: 1e6, growth: 1, max: 1, requires: ["nanobots"], excludes: "glass", x: 5, y: 7 },

  // supernova
  { id: "collapse", name: "Collapse", desc: "Unlocks Supernova: reset for dark matter", currency: "energy", baseCost: 3e6, growth: 1, max: 1, requires: ["pulsar", "well"], x: 0, y: 6 },

  // dark matter (kept through Supernova)
  { id: "remnant", name: "Remnant", desc: "Start each run with Ignition, Accretion and Research Lab", currency: "dark", baseCost: 1, growth: 1, max: 1, requires: [], x: 0, y: 7, layer: "dark" },
  { id: "darkenergy", name: "Dark Energy", desc: "All energy ×1.5", currency: "dark", baseCost: 2, growth: 4, max: 40, requires: ["remnant"], x: -1, y: 8, layer: "dark" },
  { id: "autopilot", name: "Autopilot", desc: "Auto-tap once more per second", currency: "dark", baseCost: 3, growth: 1.9, max: 20, requires: ["remnant"], x: 1, y: 8, layer: "dark" },
  { id: "darkflow", name: "Dark Flow", desc: "Matter/s ×1.5", currency: "dark", baseCost: 5, growth: 4, max: 40, requires: ["darkenergy"], x: -2, y: 9, layer: "dark" },
  { id: "darkreactor", name: "Dark Reactor", desc: "+3 research power", currency: "dark", baseCost: 4, growth: 2, max: 30, requires: ["darkenergy"], x: -1, y: 9, layer: "dark" },
  { id: "halo", name: "Dark Halo", desc: "All energy ×1.3", currency: "dark", baseCost: 8, growth: 6, max: 15, requires: ["autopilot"], x: 1, y: 9, layer: "dark" },
  { id: "voidengine", name: "Void Engine", desc: "Dark matter from Supernova ×1.15", currency: "dark", baseCost: 20, growth: 8, max: 10, requires: ["halo"], x: 1, y: 10, layer: "dark" },
  { id: "echo", name: "Echo", desc: "Dark matter from Supernova ×1.2", currency: "dark", baseCost: 5, growth: 6, max: 25, requires: ["darkenergy", "autopilot"], x: 0, y: 9, layer: "dark" },
  { id: "afterglow", name: "Afterglow", desc: "Dark matter's bonus to all energy becomes $\\times(1 + \\text{total dark matter})^{\\,0.25 + 0.02 \\cdot \\text{level}}$", currency: "dark", baseCost: 50, growth: 8, max: 5, requires: ["autopilot"], x: 2, y: 9, layer: "dark" },
  { id: "armada", name: "Dark Armada", desc: "Fleet attack and hull ×1.4", currency: "dark", baseCost: 25, growth: 5, max: 30, requires: ["autopilot"], x: 3, y: 9, layer: "dark" },

  { id: "warpath", name: "Warpath", desc: "Fleet attack ×5, research ×0.5", currency: "dark", baseCost: 40, growth: 1, max: 1, requires: ["armada"], excludes: "scholar", x: 3, y: 10, layer: "dark" },
  { id: "scholar", name: "Scholarship", desc: "Research ×3, fleet attack ×0.5", currency: "dark", baseCost: 40, growth: 1, max: 1, requires: ["armada"], excludes: "warpath", x: 2, y: 10, layer: "dark" },

  // automation
  { id: "autobuy", name: "Autobuyer", desc: "Buys normal upgrades for you (not choices)", currency: "dark", baseCost: 30, growth: 1, max: 1, requires: ["autopilot"], x: 4, y: 9, layer: "dark" },
  { id: "autonova", name: "Auto-Supernova", desc: "Goes Supernova at the threshold you set", currency: "dark", baseCost: 60, growth: 1, max: 1, requires: ["autobuy"], x: 4, y: 10, layer: "dark" },
  { id: "seepage", name: "Dark Seepage", desc: "Each second, gain 0.2% of your pending Supernova dark matter without resetting", currency: "entropy", baseCost: 5, growth: 3, max: 10, requires: ["primordial"], x: 4, y: 13, layer: "entropy" },
  { id: "autolab", name: "Auto-Research", desc: "Assigns free research power", currency: "dark", baseCost: 20, growth: 1, max: 1, requires: ["darkflow"], x: -3, y: 10, layer: "dark" },

  // black hole
  { id: "horizon", name: "Event Horizon", desc: "Unlocks Black Hole: reset dark matter for entropy", currency: "dark", baseCost: 15, growth: 1, max: 1, requires: ["echo"], x: 0, y: 10, layer: "dark" },

  // entropy (never reset)
  { id: "secondlaw", name: "Second Law", desc: "Start each cycle with Remnant and 10 dark matter", currency: "entropy", baseCost: 1, growth: 1, max: 1, requires: [], x: 0, y: 11, layer: "entropy" },
  { id: "inflation", name: "Inflation", desc: "All energy ×2", currency: "entropy", baseCost: 1, growth: 3, max: 15, requires: ["secondlaw"], x: -2, y: 12, layer: "entropy" },
  { id: "hawking", name: "Hawking Radiation", desc: "Dark matter from Supernova ×1.3", currency: "entropy", baseCost: 2, growth: 3, max: 15, requires: ["secondlaw"], x: -1, y: 12, layer: "entropy" },
  { id: "dilation", name: "Time Dilation", desc: "Research speed ×2", currency: "entropy", baseCost: 2, growth: 3, max: 10, requires: ["secondlaw"], x: 0, y: 12, layer: "entropy" },
  { id: "spaghetti", name: "Tidal Forces", desc: "Fleet attack and hull ×1.5", currency: "entropy", baseCost: 2, growth: 3, max: 15, requires: ["secondlaw"], x: 1, y: 12, layer: "entropy" },
  { id: "primordial", name: "Primordial", desc: "Research levels survive Supernova and Black Hole", currency: "entropy", baseCost: 5, growth: 1, max: 1, requires: ["secondlaw"], x: 2, y: 12, layer: "entropy" },
  { id: "stellarforge", name: "Stellar Forge", desc: "Gear level cap +2", currency: "entropy", baseCost: 3, growth: 3, max: 5, requires: ["spaghetti"], x: 1, y: 13, layer: "entropy" },
  { id: "evaporation", name: "Hawking Evaporation", desc: "Each second, gain 0.2% of your pending Black Hole entropy without resetting", currency: "entropy", baseCost: 10, growth: 3, max: 10, requires: ["wormhole"], x: 0, y: 14, layer: "entropy" },
  { id: "radiance", name: "Hawking Radiance", desc: "Dark Seepage and Hawking Evaporation ×2", currency: "aether", baseCost: 2, growth: 3, max: 10, requires: ["arrow"], x: 6, y: 19, layer: "aether" },
  { id: "bloom", name: "Hawking Bloom", desc: "Entropy from Black Hole ×1.2", currency: "entropy", baseCost: 5, growth: 3, max: 10, requires: ["hawking"], x: -1, y: 13, layer: "entropy" },
  { id: "egg", name: "Cosmic Egg", desc: "Unlocks the Big Bang: start a new universe for aether", currency: "entropy", baseCost: 1e6, growth: 1, max: 1, requires: ["evaporation"], x: 0, y: 15, layer: "entropy" },
  { id: "starcharts", name: "Star Charts", desc: "Unlocks the star map: scan systems, found colonies, build a civilization", currency: "entropy", baseCost: 2, growth: 1, max: 1, requires: ["inflation"], x: -2, y: 13, layer: "entropy" },

  { id: "autodark", name: "Dark Autobuyer", desc: "Buys dark matter upgrades for you (not choices)", currency: "entropy", baseCost: 4, growth: 1, max: 1, requires: ["primordial"], x: 3, y: 12, layer: "entropy" },
  { id: "autoentropy", name: "Entropy Autobuyer", desc: "Buys entropy upgrades for you (not choices)", currency: "entropy", baseCost: 50, growth: 1, max: 1, requires: ["autodark"], x: 4, y: 12, layer: "entropy" },
  { id: "autohole", name: "Auto-Black Hole", desc: "Collapses into a Black Hole at the threshold you set", currency: "entropy", baseCost: 5, growth: 1, max: 1, requires: ["primordial"], x: 3, y: 13, layer: "entropy" },
  { id: "autoforge", name: "Quartermaster", desc: "Forges pairs and fits your best gear", currency: "entropy", baseCost: 3, growth: 1, max: 1, requires: ["stellarforge"], x: 1, y: 14, layer: "entropy" },

  // challenges
  { id: "trials", name: "Trials", desc: "Unlocks challenges: restricted runs with permanent rewards", currency: "entropy", baseCost: 4, growth: 1, max: 1, requires: ["primordial"], x: 2, y: 13, layer: "entropy" },
  { id: "resonance", name: "Resonance", desc: "Auto-taps ×3", currency: "entropy", baseCost: 2, growth: 3, max: 5, requires: ["trials"], challenge: "silence", x: 2, y: 14, layer: "entropy" },
  { id: "insight", name: "Insight", desc: "Research ×2", currency: "entropy", baseCost: 2, growth: 3, max: 5, requires: ["trials"], challenge: "darkage", x: 3, y: 14, layer: "entropy" },
  { id: "mothball", name: "Mothball", desc: "Fleet attack and hull ×3", currency: "entropy", baseCost: 2, growth: 3, max: 5, requires: ["trials"], challenge: "drydock", x: 4, y: 14, layer: "entropy" },
  { id: "abundance", name: "Abundance", desc: "Matter/s ×5", currency: "entropy", baseCost: 2, growth: 3, max: 5, requires: ["trials"], challenge: "famine", x: 5, y: 14, layer: "entropy" },

  // civilization (reset by Ascension)
  { id: "prefab", name: "Prefab Colonies", desc: "Colony ships cost ×0.8", currency: "alloys", baseCost: 150, growth: 3, max: 10, requires: ["starcharts"], x: -3, y: 14, layer: "civ" },
  { id: "automation", name: "Automation", desc: "Construction ×1.4 faster", currency: "science", baseCost: 60, growth: 3, max: 10, requires: ["starcharts"], x: -2, y: 14, layer: "civ" },
  { id: "trade", name: "Trade Network", desc: "Each colony's energy and matter bonus +5%", currency: "alloys", baseCost: 400, growth: 3.5, max: 15, requires: ["starcharts"], x: -1, y: 14, layer: "civ" },
  { id: "survey", name: "Survey Drones", desc: "Scans cost ×0.7", currency: "science", baseCost: 100, growth: 3, max: 10, requires: ["prefab"], x: -3, y: 15, layer: "civ" },
  { id: "districts", name: "Districts", desc: "+1 building slot on every colony", currency: "alloys", baseCost: 2000, growth: 8, max: 3, requires: ["automation"], x: -2, y: 15, layer: "civ" },
  // cross-system
  { id: "wareconomy", name: "War Economy", desc: "Each kill gives 5 alloys per level, × the sector number", currency: "alloys", baseCost: 500, growth: 3, max: 10, requires: ["trade"], x: -1, y: 15, layer: "civ" },
  { id: "logistics", name: "Fleet Logistics", desc: "Fleet attack and hull +3% per colony", currency: "alloys", baseCost: 1000, growth: 3, max: 10, requires: ["survey"], x: -3, y: 16, layer: "civ" },
  { id: "fieldwork", name: "Field Research", desc: "+1 research power per sector reached", currency: "science", baseCost: 800, growth: 3, max: 10, requires: ["districts"], x: -2, y: 16, layer: "civ" },
  { id: "synergy", name: "Gear Synergy", desc: "Science +0.5% per equipped gear level", currency: "science", baseCost: 1500, growth: 3, max: 10, requires: ["wareconomy"], x: -1, y: 16, layer: "civ" },

  // legacy (never resets)
  { id: "heritage", name: "Heritage", desc: "Start each galaxy with Orbital Shipyards, Research Outposts and Civics", currency: "legacy", baseCost: 1, growth: 1, max: 1, requires: [], x: 0, y: 16, layer: "legacy" },
  { id: "elder", name: "Elder Industry", desc: "Alloys ×1.5", currency: "legacy", baseCost: 1, growth: 2, max: 20, requires: ["heritage"], x: -1, y: 17, layer: "legacy" },
  { id: "ancestral", name: "Ancestral Archives", desc: "Science ×1.5", currency: "legacy", baseCost: 1, growth: 2, max: 20, requires: ["heritage"], x: 0, y: 17, layer: "legacy" },
  { id: "swift", name: "Swift Minds", desc: "Tech research ×1.25 faster", currency: "legacy", baseCost: 2, growth: 2, max: 15, requires: ["heritage"], x: 1, y: 17, layer: "legacy" },
  { id: "imperial", name: "Imperial Memory", desc: "Each colony's energy and matter bonus +10%", currency: "legacy", baseCost: 3, growth: 2.5, max: 20, requires: ["elder"], x: -1, y: 18, layer: "legacy" },
  { id: "charter", name: "Wide Charter", desc: "+1 policy slot", currency: "legacy", baseCost: 5, growth: 4, max: 2, requires: ["ancestral"], x: 0, y: 18, layer: "legacy" },
  { id: "routes", name: "Old Routes", desc: "Colony ships cost ×0.7", currency: "legacy", baseCost: 2, growth: 3, max: 10, requires: ["swift"], x: 1, y: 18, layer: "legacy" },
  // aether (never resets): reality, bent
  { id: "firstlight", name: "First Light", desc: "Each universe starts with Second Law and 1K entropy", currency: "aether", baseCost: 1, growth: 1, max: 1, requires: [], x: 3, y: 17, layer: "aether" },
  { id: "observer", name: "The Observer", desc: "Time away counts ×2", currency: "aether", baseCost: 1, growth: 3, max: 5, requires: ["firstlight"], x: 3, y: 18, layer: "aether" },
  { id: "dreaming", name: "Lucid Dream", desc: "Offline cap +4h", currency: "aether", baseCost: 1, growth: 2, max: 10, requires: ["firstlight"], x: 4, y: 18, layer: "aether" },
  { id: "manyworlds", name: "Many Worlds", desc: "Dark matter from Supernova ×1.5", currency: "aether", baseCost: 2, growth: 3, max: 10, requires: ["firstlight"], x: 5, y: 18, layer: "aether" },
  { id: "arrow", name: "Reversed Arrow", desc: "Entropy from Black Hole ×1.3", currency: "aether", baseCost: 2, growth: 3, max: 10, requires: ["firstlight"], x: 6, y: 18, layer: "aether" },
  { id: "mastery", name: "Mastery: Stars", desc: "Normal upgrade caps ×1.5", currency: "aether", baseCost: 3, growth: 4, max: 4, requires: ["observer"], x: 3, y: 19, layer: "aether" },
  { id: "masteryvoid", name: "Mastery: Void", desc: "Dark upgrade caps ×1.5", currency: "aether", baseCost: 4, growth: 4, max: 4, requires: ["dreaming"], x: 4, y: 19, layer: "aether" },
  { id: "masterychaos", name: "Mastery: Chaos", desc: "Entropy upgrade caps ×1.5", currency: "aether", baseCost: 5, growth: 4, max: 4, requires: ["manyworlds"], x: 5, y: 19, layer: "aether" },
  { id: "forgetting", name: "Sweet Forgetting", desc: "Supernova keeps 10% of normal upgrade levels", currency: "aether", baseCost: 4, growth: 3, max: 5, requires: ["mastery"], x: 3, y: 20, layer: "aether" },
  { id: "tenth", name: "The Tenth Dimension", desc: "Energy/s becomes $(\\text{energy/s})^{\\,1 + 0.02 \\cdot \\text{level}}$", currency: "aether", baseCost: 10, growth: 5, max: 5, requires: ["masteryvoid"], x: 4, y: 20, layer: "aether" },
  { id: "simulation", name: "The Simulation Notices You", desc: "Everything +0.1% per upgrade level you own", currency: "aether", baseCost: 8, growth: 4, max: 5, requires: ["masterychaos"], x: 5, y: 20, layer: "aether" },

  // the Sleeper (never resets): opened by the Forbidden Archaeology tech
  { id: "stirs", name: "The Sleeper Stirs", desc: "Opens the Rite circle and the Dread meter. Whispers begin", currency: "aether", baseCost: 3, growth: 1, max: 1, requires: [], x: 9, y: 17, layer: "sleeper" },
  { id: "socket", name: "Wider Circle", desc: "+1 socket in the Rite circle", currency: "whispers", baseCost: 300, growth: 8, max: 4, requires: ["stirs"], x: 8, y: 18, layer: "sleeper" },
  { id: "door", name: "Open the Door", desc: "Opens the Descent: the Witness fights for gear and sigils", currency: "whispers", baseCost: 100, growth: 1, max: 1, requires: ["stirs"], x: 9, y: 18, layer: "sleeper" },
  { id: "hymn", name: "Hymn of Static", desc: "Whispers ×1.25", currency: "whispers", baseCost: 200, growth: 4, max: 10, requires: ["stirs"], x: 10, y: 18, layer: "sleeper" },
  { id: "faithful", name: "Gather the Faithful", desc: "Opens the Choir: acolytes from your colonies", currency: "whispers", baseCost: 2e4, growth: 1, max: 1, requires: ["socket"], x: 8, y: 19, layer: "sleeper" },
  { id: "resolve", name: "Witness's Resolve", desc: "Witness Might and HP ×1.15", currency: "whispers", baseCost: 500, growth: 5, max: 20, requires: ["door"], x: 9, y: 19, layer: "sleeper" },
  { id: "autonomy", name: "Autonomy", desc: "Rites cast themselves when ready", currency: "whispers", baseCost: 5e4, growth: 1, max: 1, requires: ["door"], x: 10, y: 19, layer: "sleeper" },
  { id: "eyecounts", name: "The Eye That Counts", desc: "Dread's whispers bonus ×2", currency: "whispers", baseCost: 1e5, growth: 10, max: 3, requires: ["hymn"], x: 11, y: 19, layer: "sleeper" },
  { id: "hymnals", name: "Hymnals", desc: "+2 acolytes, chanting ×2", currency: "whispers", baseCost: 5e4, growth: 5, max: 5, requires: ["faithful"], x: 8, y: 20, layer: "sleeper" },
  { id: "longnight", name: "Long Night", desc: "Auto-attacks ×1.25", currency: "whispers", baseCost: 5000, growth: 6, max: 10, requires: ["resolve"], x: 9, y: 20, layer: "sleeper" },
  { id: "ministry", name: "The Ministry", desc: "Opens the Ministry: rewrite sealed records", currency: "whispers", baseCost: 2e5, growth: 1, max: 1, requires: ["autonomy"], x: 10, y: 20, layer: "sleeper" },
  { id: "oath", name: "Loyalty Oath", desc: "Choir loyalty +20", currency: "whispers", baseCost: 1e5, growth: 6, max: 3, requires: ["hymnals"], x: 8, y: 21, layer: "sleeper" },
  { id: "martyrs", name: "Martyrs", desc: "Choir fighters ×2", currency: "whispers", baseCost: 2e5, growth: 6, max: 3, requires: ["longnight"], x: 9, y: 21, layer: "sleeper" },
  { id: "doublethink", name: "Doublethink", desc: "Watchers fade ×2 faster", currency: "whispers", baseCost: 1e6, growth: 1, max: 1, requires: ["ministry"], x: 10, y: 21, layer: "sleeper" },

  { id: "wormhole", name: "Wormhole", desc: "Gear and sector progress survive Black Hole", currency: "entropy", baseCost: 10, growth: 1, max: 1, requires: ["dilation"], x: 0, y: 13, layer: "entropy" },
];

export const NODES: NodeDef[] = DEFS.map((d) => ({ layer: "run", ...d }));
export const NODE_MAP: Record<string, NodeDef> = Object.fromEntries(NODES.map((n) => [n.id, n]));
