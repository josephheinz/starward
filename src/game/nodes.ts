export type Currency = "energy" | "matter" | "dark";

export type NodeDef = {
  id: string;
  name: string;
  desc: string;
  currency: Currency;
  baseCost: number;
  growth: number;
  max: number;
  requires: string[];
  /** grid position: x = column (0 center), y = row (0 bottom) */
  x: number;
  y: number;
  /** dark matter nodes survive a Supernova */
  permanent?: boolean;
};

export const NODES: NodeDef[] = [
  { id: "ignition", name: "Ignition", desc: "+1 energy/s", currency: "energy", baseCost: 10, growth: 1, max: 1, requires: [], x: 0, y: 0 },

  // tapping
  { id: "flare", name: "Solar Flare", desc: "+1 energy per tap", currency: "energy", baseCost: 15, growth: 1.5, max: 15, requires: ["ignition"], x: -2, y: 1 },
  { id: "corona", name: "Corona", desc: "Taps also give 2% of energy/s", currency: "energy", baseCost: 300, growth: 2.2, max: 10, requires: ["flare"], x: -3, y: 2 },
  { id: "burst", name: "Flare Burst", desc: "Tap value ×3", currency: "energy", baseCost: 4000, growth: 25, max: 4, requires: ["corona"], x: -3, y: 3.2 },

  // passive energy
  { id: "cells", name: "Photon Cells", desc: "+2 energy/s", currency: "energy", baseCost: 25, growth: 1.15, max: 40, requires: ["ignition"], x: 0, y: 1 },
  { id: "dyson", name: "Dyson Ring", desc: "Photon Cells ×2", currency: "energy", baseCost: 600, growth: 12, max: 4, requires: ["cells"], x: -1.2, y: 2 },
  { id: "fusion", name: "Fusion Core", desc: "+15 energy/s", currency: "energy", baseCost: 1200, growth: 1.17, max: 30, requires: ["cells"], x: 0.4, y: 2.2 },
  { id: "magnetar", name: "Magnetar", desc: "Energy/s ×1.5", currency: "energy", baseCost: 2e4, growth: 7, max: 6, requires: ["fusion"], x: -0.6, y: 3.4 },
  { id: "pulsar", name: "Pulsar", desc: "+150 energy/s", currency: "energy", baseCost: 6e4, growth: 1.2, max: 30, requires: ["magnetar"], x: -1.4, y: 4.6 },

  // matter
  { id: "accretion", name: "Accretion", desc: "Gather matter: +0.5/s", currency: "energy", baseCost: 150, growth: 1, max: 1, requires: ["ignition"], x: 2, y: 1 },
  { id: "miner", name: "Asteroid Miner", desc: "+1 matter/s", currency: "matter", baseCost: 10, growth: 1.2, max: 40, requires: ["accretion"], x: 2.4, y: 2.2 },
  { id: "well", name: "Gravity Well", desc: "Energy/s ×(1 + 0.3·log₁₀ matter)", currency: "matter", baseCost: 60, growth: 3.5, max: 6, requires: ["miner"], x: 1.4, y: 3.4 },
  { id: "comet", name: "Comet Harvest", desc: "Matter/s ×2", currency: "matter", baseCost: 250, growth: 6, max: 5, requires: ["miner"], x: 3.2, y: 3.4 },
  { id: "exotic", name: "Exotic Matter", desc: "Energy/s ×2", currency: "matter", baseCost: 5000, growth: 10, max: 4, requires: ["comet"], x: 3, y: 4.6 },

  // research lab
  { id: "lab", name: "Research Lab", desc: "Unlocks research. 5 power to assign", currency: "energy", baseCost: 60, growth: 1, max: 1, requires: ["ignition"], x: -3.4, y: 0.2 },
  { id: "capacitor", name: "Capacitor", desc: "+3 research power", currency: "matter", baseCost: 40, growth: 2.4, max: 10, requires: ["lab", "accretion"], x: -4.4, y: 1.3 },

  // fleet
  { id: "hangar", name: "Hangar", desc: "Unlocks your fleet and sectors", currency: "energy", baseCost: 2500, growth: 1, max: 1, requires: ["fusion"], x: 4.8, y: 2.3 },
  { id: "cannons", name: "Rail Cannons", desc: "Fleet attack ×1.5", currency: "matter", baseCost: 200, growth: 4, max: 8, requires: ["hangar"], x: 4.6, y: 3.6 },
  { id: "plating", name: "Plating", desc: "Fleet hull ×1.5", currency: "matter", baseCost: 200, growth: 4, max: 8, requires: ["hangar"], x: 5.8, y: 3.2 },

  // supernova
  { id: "collapse", name: "Collapse", desc: "Unlocks Supernova: reset for dark matter", currency: "energy", baseCost: 5e5, growth: 1, max: 1, requires: ["pulsar", "well"], x: 0.4, y: 5.6 },

  // dark matter (permanent)
  { id: "remnant", name: "Remnant", desc: "Start each run with Ignition, Accretion and Research Lab", currency: "dark", baseCost: 1, growth: 1, max: 1, requires: [], x: 0.4, y: 6.8, permanent: true },
  { id: "darkenergy", name: "Dark Energy", desc: "All energy ×2", currency: "dark", baseCost: 1, growth: 2.2, max: 12, requires: ["remnant"], x: -1.2, y: 7.6, permanent: true },
  { id: "autopilot", name: "Autopilot", desc: "Auto-tap 2×/s", currency: "dark", baseCost: 2, growth: 1.8, max: 10, requires: ["remnant"], x: 2, y: 7.6, permanent: true },
  { id: "darkflow", name: "Dark Flow", desc: "Matter/s ×3", currency: "dark", baseCost: 3, growth: 2.5, max: 8, requires: ["darkenergy"], x: -2.6, y: 8.6, permanent: true },
  { id: "darkreactor", name: "Dark Reactor", desc: "+5 research power", currency: "dark", baseCost: 2, growth: 2, max: 10, requires: ["darkenergy"], x: -1, y: 9.4, permanent: true },
  { id: "echo", name: "Echo", desc: "Dark matter from Supernova ×1.5", currency: "dark", baseCost: 5, growth: 3, max: 8, requires: ["darkenergy", "autopilot"], x: 0.4, y: 8.8, permanent: true },
  { id: "afterglow", name: "Afterglow", desc: "Each dark matter ever earned: +15% energy (was +10%)", currency: "dark", baseCost: 20, growth: 1, max: 1, requires: ["autopilot"], x: 3.4, y: 8.6, permanent: true },
];

export const NODE_MAP: Record<string, NodeDef> = Object.fromEntries(NODES.map((n) => [n.id, n]));
