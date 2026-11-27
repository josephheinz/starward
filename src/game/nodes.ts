export type Currency = "sap" | "leaves" | "seeds";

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
  /** seed nodes survive a Shed */
  permanent?: boolean;
};

export const NODES: NodeDef[] = [
  // trunk
  { id: "seedling", name: "Seedling", desc: "+1 sap/s", currency: "sap", baseCost: 10, growth: 1, max: 1, requires: [], x: 0, y: 0 },

  // roots: clicking
  { id: "taproot", name: "Tap Root", desc: "+1 sap per tap", currency: "sap", baseCost: 15, growth: 1.5, max: 15, requires: ["seedling"], x: -2, y: 1 },
  { id: "sharptap", name: "Sharp Tap", desc: "Taps also give 2% of sap/s", currency: "sap", baseCost: 300, growth: 2.2, max: 10, requires: ["taproot"], x: -3, y: 2 },
  { id: "thorn", name: "Thorns", desc: "Tap value ×3", currency: "sap", baseCost: 4000, growth: 25, max: 4, requires: ["sharptap"], x: -3, y: 3.2 },

  // trunk: passive sap
  { id: "rootlets", name: "Rootlets", desc: "+2 sap/s", currency: "sap", baseCost: 25, growth: 1.15, max: 40, requires: ["seedling"], x: 0, y: 1 },
  { id: "deep", name: "Deep Roots", desc: "Rootlets ×2", currency: "sap", baseCost: 600, growth: 12, max: 4, requires: ["rootlets"], x: -1.2, y: 2 },
  { id: "xylem", name: "Xylem", desc: "+15 sap/s", currency: "sap", baseCost: 1200, growth: 1.17, max: 30, requires: ["rootlets"], x: 0.4, y: 2.2 },
  { id: "phloem", name: "Phloem", desc: "Sap/s ×1.5", currency: "sap", baseCost: 2e4, growth: 7, max: 6, requires: ["xylem"], x: -0.6, y: 3.4 },
  { id: "heartwood", name: "Heartwood", desc: "+150 sap/s", currency: "sap", baseCost: 6e4, growth: 1.2, max: 30, requires: ["phloem"], x: -1.4, y: 4.6 },

  // branches: leaves
  { id: "bark", name: "Bark", desc: "Grow leaves: +0.5 leaves/s", currency: "sap", baseCost: 150, growth: 1, max: 1, requires: ["seedling"], x: 2, y: 1 },
  { id: "bud", name: "Bud", desc: "+1 leaf/s", currency: "leaves", baseCost: 10, growth: 1.2, max: 40, requires: ["bark"], x: 2.4, y: 2.2 },
  { id: "canopy", name: "Canopy", desc: "Sap/s ×(1 + 0.3·log₁₀ leaves)", currency: "leaves", baseCost: 60, growth: 3.5, max: 6, requires: ["bud"], x: 1.4, y: 3.4 },
  { id: "photo", name: "Photosynthesis", desc: "Leaves/s ×2", currency: "leaves", baseCost: 250, growth: 6, max: 5, requires: ["bud"], x: 3.2, y: 3.4 },
  { id: "chloro", name: "Chlorophyll", desc: "Sap/s ×2", currency: "leaves", baseCost: 5000, growth: 10, max: 4, requires: ["photo"], x: 3, y: 4.6 },

  // crown
  { id: "blossom", name: "Blossom", desc: "Unlocks Shed: reset for seeds", currency: "sap", baseCost: 5e5, growth: 1, max: 1, requires: ["heartwood", "canopy"], x: 0.4, y: 5.6 },

  // seeds (permanent)
  { id: "vault", name: "Seed Vault", desc: "Start each run with Seedling and Bark", currency: "seeds", baseCost: 1, growth: 1, max: 1, requires: [], x: 0.4, y: 6.8, permanent: true },
  { id: "germ", name: "Germination", desc: "All sap ×2", currency: "seeds", baseCost: 1, growth: 2.2, max: 12, requires: ["vault"], x: -1.2, y: 7.6, permanent: true },
  { id: "wind", name: "Wind", desc: "Auto-tap 2×/s", currency: "seeds", baseCost: 2, growth: 1.8, max: 10, requires: ["vault"], x: 2, y: 7.6, permanent: true },
  { id: "pollen", name: "Pollen", desc: "Leaves/s ×3", currency: "seeds", baseCost: 3, growth: 2.5, max: 8, requires: ["germ"], x: -2.6, y: 8.6, permanent: true },
  { id: "oldgrowth", name: "Old Growth", desc: "Seeds from Shed ×1.5", currency: "seeds", baseCost: 5, growth: 3, max: 8, requires: ["germ", "wind"], x: 0.4, y: 8.8, permanent: true },
  { id: "perennial", name: "Perennial", desc: "Each seed ever earned: +15% sap (was +10%)", currency: "seeds", baseCost: 20, growth: 1, max: 1, requires: ["wind"], x: 3.4, y: 8.6, permanent: true },
];

export const NODE_MAP: Record<string, NodeDef> = Object.fromEntries(NODES.map((n) => [n.id, n]));
