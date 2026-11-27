// Challenges: restricted runs. Prestige bonuses are off; reach the goal to clear one and unlock its reward node.

export type ChallengeId = "silence" | "darkage" | "drydock" | "famine";

export const CHALLENGES: { id: ChallengeId; name: string; desc: string; reward: string }[] = [
  { id: "silence", name: "Silence", desc: "No taps, no auto-taps", reward: "resonance" },
  { id: "darkage", name: "Dark Age", desc: "Research does nothing", reward: "insight" },
  { id: "drydock", name: "Drydock", desc: "No fleet, no gear bonuses", reward: "mothball" },
  { id: "famine", name: "Famine", desc: "Matter/s ×0.01", reward: "abundance" },
];

/** energy to earn in the challenge run */
export const CHALLENGE_GOAL = 1e10;
