"use client";

import Decimal, { type DecimalSource } from "break_infinity.js";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Maximize, Minus, Plus, RotateCcw } from "lucide-react";
import { CURRENCY_NAME, NODES, NODE_MAP, type Currency, type NodeDef } from "@/game/nodes";
import {
  BAL, allocate, applyTap, autoEquip, blackHole, devMaxAll, forge, forgeAll, buy, canBuy, cost, darkGain, equip, fmt, isHinted, isUnlocked, load, lv,
  newGame, save, takeAway, type Away, scan, colonize, startBuild, civUnlocked, demolish, studyAnomaly, maxLv, aetherGain, bigBang, BANG_MIN, isExcluded, setAuto, startChallenge, abandonChallenge, CHALLENGES, queueTech, unqueueTech, togglePolicy, ascend, sacrifice, autoOwned, legacyGain, setShip, setZone, entropyGain, entropyPull, unequip, stats, supernova, tick, wipe, type GameState,
} from "@/game/engine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { usePanZoom, type View } from "./usePanZoom";
import { skyLayout, useStarfield } from "./starfield";
import { Rich } from "./rich";
import { AutomationPanel, ChallengePanel } from "./meta";
import { PolicyPanel, POLICY_PANEL_W, StarMap, TechPanel, fmtTime, starMapSize } from "./StarMap";
import { FleetPanel, ForgePanel, GEAR_W, GearPanel, PANEL_W, ResearchPanel } from "./panels";
import { DESCENT_W, DescentPanel, RITE_W, RitePanel, Shrine, WITNESS_W, WitnessPanel } from "./sleeper";
import {
  RITES, anoint, assign, beginRitual, descentOpen, dreadTier, equipItem, fightTitan, rewrite, setDescentZone, setSocket, sleeperOpen,
  unequipItem, castRite,
} from "@/game/sleeper";

const COL = 130;
const ROW = 124;
const NODE = 84;
const CORE = 148;
const RES = 112;
type Pt = { left: number; top: number };
// grid cell -> canvas px (y grows upward)
const pos = (n: { x: number; y: number }): Pt => ({ left: (n.x + 6) * COL, top: (10 - n.y) * ROW });

const CORE_POS = pos({ x: 0, y: -0.2 });
const MATTER_POS = pos({ x: 4, y: 2 });
const DARK_POS = pos({ x: -2, y: 6 });
const ENTROPY_POS = pos({ x: -2, y: 10 });
// side panels sit just outside the outermost columns, level with the node that unlocks them
const RESEARCH_AT: Pt = { left: pos({ x: -4.7, y: 0 }).left - 300, top: pos({ x: 0, y: 2 }).top - 140 };
const FLEET_AT: Pt = { left: pos({ x: 5.7, y: 0 }).left, top: pos({ x: 0, y: 4 }).top - 150 };
// fleet, ship and forge flow in one stack from here so growing panels never overlap
// star map hangs left of the entropy branch (its right edge fixed), tech above it, policies to its left
const STAR_RIGHT = pos({ x: -4.3, y: 0 }).left;
const STAR_TOP = pos({ x: 0, y: 16.5 }).top;
const LEGACY_POS = pos({ x: 2, y: 16 });
const AETHER_POS = pos({ x: 1, y: 15 });
// automation beside Autobuyer and Auto-Supernova; challenges beside their rewards
const AUTO_AT: Pt = { left: pos({ x: 4.6, y: 0 }).left, top: pos({ x: 0, y: 10.4 }).top };
const META_AT: Pt = { left: pos({ x: 7.1, y: 0 }).left, top: pos({ x: 0, y: 14.4 }).top };
const FLEET_STACK_W = GEAR_W + PANEL_W + 24;
// the Sleeper: whispers under its first node, panels to the right of its cluster
const WHISPER_POS = pos({ x: 9, y: 16 });
const SLEEPER_AT: Pt = { left: pos({ x: 11.7, y: 0 }).left, top: pos({ x: 0, y: 21.5 }).top };
const SLEEPER_W = RITE_W + DESCENT_W + WITNESS_W + 48;

/** at Watched dread and up, some words go dark (stable per word) */
const redact = (text: string, tier: number) =>
  tier < 2
    ? text
    : text
        .split(" ")
        .map((w, i) => ([...w].reduce((a, c) => a + c.charCodeAt(0), i) % (tier >= 3 ? 3 : 5) === 0 && w.length > 3 ? "█".repeat(w.length) : w))
        .join(" ");

// one accent per currency, used sparingly
const DOT: Record<Currency, string> = { energy: "bg-amber-300", matter: "bg-sky-400", dark: "bg-violet-400", entropy: "bg-rose-400", alloys: "bg-orange-300", science: "bg-teal-300", legacy: "bg-yellow-100", aether: "bg-fuchsia-200", whispers: "bg-lime-300" };
const LINE: Record<Currency, string> = { energy: "#fcd34d", matter: "#38bdf8", dark: "#a78bfa", entropy: "#fb7185", alloys: "#fdba74", science: "#5eead4", legacy: "#fef9c3", aether: "#f5d0fe", whispers: "#bef264" };
const TINT: Record<Currency, string> = {
  energy: "text-amber-300", matter: "text-sky-400", dark: "text-violet-400", entropy: "text-rose-400", alloys: "text-orange-300",
  science: "text-teal-300", legacy: "text-yellow-100", aether: "text-fuchsia-200", whispers: "text-lime-300",
};

const RING: Record<Currency, string> = {
  energy: "border-amber-300/60 outline-solid outline-4 outline-offset-0 outline-amber-300/30",
  matter: "border-sky-400/60 outline-solid outline-4 outline-offset-0 outline-sky-400/30",
  dark: "border-violet-400/60 outline-solid outline-4 outline-offset-0 outline-violet-400/30",
  entropy: "border-rose-400/60 outline-solid outline-4 outline-offset-0 outline-rose-400/30",
  alloys: "border-orange-300/60 outline-solid outline-4 outline-offset-0 outline-orange-300/30",
  science: "border-teal-300/60 outline-solid outline-4 outline-offset-0 outline-teal-300/30",
  legacy: "border-yellow-100/70 outline-solid outline-4 outline-offset-0 outline-yellow-100/30",
  aether: "border-fuchsia-200/70 outline-solid outline-4 outline-offset-0 outline-fuchsia-300/30",
  whispers: "border-lime-300/70 outline-solid outline-4 outline-offset-0 outline-lime-300/30",
};

// core near the bottom center at 100%
const startView = (w: number, h: number): View => ({ s: 1, x: w / 2 - CORE_POS.left, y: h - CORE_POS.top - CORE });

// fit the given points in the viewport
const fitView = (pts: Pt[]) => (w: number, h: number): View => {
  const pad = CORE;
  const minX = Math.min(...pts.map((p) => p.left)) - pad;
  const maxX = Math.max(...pts.map((p) => p.left)) + pad;
  const minY = Math.min(...pts.map((p) => p.top)) - pad;
  const maxY = Math.max(...pts.map((p) => p.top)) + pad;
  const s = Math.min(1.5, w / (maxX - minX), h / (maxY - minY));
  return { s, x: (w - (minX + maxX) * s) / 2, y: (h - (minY + maxY) * s) / 2 };
};

// org-chart edge: up from parent, across on a bus half a row below the child, up into the child
const R = 14;
const elbow = (a: Pt, b: Pt) => {
  if (Math.abs(a.left - b.left) < 1) return `M${a.left},${a.top} V${b.top}`;
  const mid = b.top + ROW / 2;
  const d = Math.sign(b.left - a.left);
  return `M${a.left},${a.top} V${mid + R} Q${a.left},${mid} ${a.left + d * R},${mid} H${b.left - d * R} Q${b.left},${mid} ${b.left},${mid - R} V${b.top}`;
};
const straight = (a: Pt, b: Pt) => `M${a.left},${a.top} L${b.left},${b.top}`;

const NOTICE_KEY = "starward-notice-seen";

type Pop = { id: number; x: number; y: number; v: DecimalSource; auto?: boolean };

export default function Game() {
  const [state, setState] = useState<GameState | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  /** "wipe" or the id of a prestige node */
  const [confirm, setConfirm] = useState<string | null>(null);
  // one-time note that the game is a work in progress (only rendered after load, so no hydration mismatch)
  const [notice, setNotice] = useState(() => typeof window !== "undefined" && !localStorage.getItem(NOTICE_KEY));
  const [away, setAway] = useState<Away | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const { ref: canvasRef, view, zoom, reset } = usePanZoom(startView);
  const sky = useStarfield();

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let last = performance.now();
    let loaded = false;
    const loop = setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      if (!loaded) {
        // load outside the updater so the time-away summary is read exactly once
        loaded = true;
        const s = load();
        setAway(takeAway());
        setState(s);
        return;
      }
      setState((s) => (s ? tick(s, dt) : s));
    }, 50);
    const autosave = setInterval(() => stateRef.current && save(stateRef.current), 5000);
    const onHide = () => stateRef.current && save(stateRef.current);
    window.addEventListener("beforeunload", onHide);
    return () => {
      clearInterval(loop);
      clearInterval(autosave);
      window.removeEventListener("beforeunload", onHide);
    };
  }, []);

  // dev console helpers: starward.maxAll(), starward.levels({...}), starward.reset()
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const w = window as unknown as { starward?: object };
    w.starward = {
      maxAll: () => setState((s) => s && devMaxAll(s)),
      /** set node levels, e.g. starward.levels({ autopilot: 5 }) */
      levels: (l: Record<string, number>) => setState((s) => s && { ...s, levels: { ...s.levels, ...l } }),
      reset: () => {
        wipe();
        setState(newGame());
      },
    };
    return () => {
      delete w.starward;
    };
  }, []);

  // rites on keys 1–0
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const r = RITES.find((x) => x.key === e.key);
      if (r && stateRef.current && descentOpen(stateRef.current)) setState((s) => s && castRite(s, r.id));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const addPop = useCallback((x: number, y: number, v: DecimalSource, auto = false) => {
    const pop = { id: Math.random(), x, y, v, auto };
    setPops((p) => [...p.slice(-12), pop]);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== pop.id)), 800);
  }, []);

  const onTap = useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (!s) return;
    // pop position in core-local canvas space, independent of zoom
    const rect = e.currentTarget.getBoundingClientRect();
    const k = CORE / rect.width;
    addPop((e.clientX - rect.left) * k, (e.clientY - rect.top) * k, stats(s).tap);
    setState((s) => (s ? applyTap(s) : s));
  }, [addPop]);

  // auto-taps (Autopilot) pop on the core too: at most 4 a second, each showing the taps it stands for
  useEffect(() => {
    const STEP = 0.25;
    let owed = 0;
    const id = setInterval(() => {
      const s = stateRef.current;
      if (!s) return;
      const st = stats(s);
      if (!st.autoTaps || st.tap.lte(0)) return;
      owed += st.autoTaps * STEP;
      if (owed < 1) return;
      const n = Math.floor(owed);
      owed -= n;
      const a = Math.random() * Math.PI * 2, r = CORE * (0.18 + Math.random() * 0.22);
      addPop(CORE / 2 + Math.cos(a) * r, CORE / 2 + Math.sin(a) * r, st.tap.mul(n), true);
    }, STEP * 1000);
    return () => clearInterval(id);
  }, [addPop]);

  if (!state) return <div className="flex flex-1 items-center justify-center text-muted-foreground">Loading…</div>;

  const st = stats(state);
  const dark = darkGain(state);
  const entropy = entropyGain(state);
  const visible = NODES.filter((n) => isUnlocked(state, n) || isHinted(state, n));
  const novaReady = lv(state, "collapse") > 0;
  const holeReady = lv(state, "horizon") > 0;
  const hasMatter = lv(state, "accretion") > 0;
  const hasDark = novaReady || state.darkTotal.gt(0);
  const hasEntropy = holeReady || state.entropyTotal.gt(0);

  // once bought, these nodes become their prestige button
  const PRESTIGE: Record<string, { label: string; gain: DecimalSource; currency: Currency; need: string; resets: string; run: (s: GameState) => GameState }> = {
    collapse: {
      label: "Supernova", gain: dark, currency: "dark", run: supernova,
      need: `Needs ${fmt(BAL.darkBase)} energy earned this run.`,
      resets: "Energy, matter, research and normal upgrades reset. Dark matter, dark and entropy upgrades, gear and sectors stay.",
    },
    egg: {
      label: "Big Bang", gain: aetherGain(state), currency: "aether", run: bigBang,
      need: `Needs ${fmt(BANG_MIN)} entropy earned this universe.`,
      resets: "Run, dark and entropy progress reset (one-time entropy unlocks stay). Civilization, legacy, aether, gear and sectors stay.",
    },
    horizon: {
      label: "Black Hole", gain: entropy, currency: "entropy", run: blackHole,
      need: `Needs ${fmt(BAL.entropyBase)} dark matter earned this cycle.`,
      resets: "Everything a Supernova resets, plus dark matter and dark upgrades. Entropy upgrades stay; gear and sectors stay only with Wormhole.",
    },
  };
  const legacy = legacyGain(state);
  const ascension = {
    label: "Ascension", gain: legacy, currency: "legacy" as Currency, run: ascend,
    need: "Build the Stellar Gate.",
    resets: "Your civilization, civ upgrades, alloys and science reset, and a bigger galaxy opens. Legacy upgrades, researched hulls and everything else stay.",
  };
  const prestigeOf = (n: NodeDef) => (lv(state, n.id) > 0 ? PRESTIGE[n.id] : undefined);
  const pending = confirm === "ascend" ? ascension : confirm && confirm !== "wipe" ? PRESTIGE[confirm] : null;
  const hasLab = lv(state, "lab") > 0;
  const hasFleet = lv(state, "hangar") > 0;
  const hasCiv = civUnlocked(state);
  const hasAether = lv(state, "egg") > 0 || state.aetherTotal.gt(0);
  const hasAuto = ["autobuy", "autodark", "autoentropy", "autolab", "autonova", "autohole", "autoforge"].some((id) => autoOwned(state, id));
  const hasTrials = lv(state, "trials") > 0;
  const hasLegacy = state.legacyTotal > 0 || legacy > 0;
  const hasSleeper = sleeperOpen(state);
  const hasDescent = descentOpen(state);
  const tier = hasSleeper ? dreadTier(state) : 0;
  const sm = starMapSize(state);
  const STAR_AT: Pt = { left: STAR_RIGHT - sm.w, top: STAR_TOP };
  const TECH_AT: Pt = { left: STAR_AT.left, top: STAR_AT.top - 24 };
  const POLICY_AT: Pt = { left: STAR_AT.left - 24 - POLICY_PANEL_W, top: STAR_AT.top };

  const onNode = (n: NodeDef, max: boolean) => {
    const p = prestigeOf(n);
    if (p) {
      if (Decimal.gte(p.gain, 1)) setConfirm(n.id);
      return;
    }
    setState((s) => s && buy(s, n.id, max ? 1000 : 1));
  };

  const fitPoints = [
    ...visible.map(pos), CORE_POS, MATTER_POS, ...(hasDark ? [DARK_POS] : []), ...(hasEntropy ? [ENTROPY_POS] : []),
    ...(hasLab ? [RESEARCH_AT, { left: RESEARCH_AT.left + PANEL_W, top: RESEARCH_AT.top + 420 }] : []),
    ...(hasCiv ? [POLICY_AT, { left: STAR_RIGHT, top: STAR_AT.top + sm.h }, { left: TECH_AT.left, top: TECH_AT.top - 480 }] : []),
    ...(hasLegacy ? [LEGACY_POS] : []),
    ...(hasSleeper ? [WHISPER_POS, SLEEPER_AT, { left: SLEEPER_AT.left + SLEEPER_W, top: SLEEPER_AT.top + 1100 }] : []),
    ...(hasAether ? [AETHER_POS, pos({ x: 6, y: 20 })] : []),
    ...(hasAuto ? [AUTO_AT, { left: AUTO_AT.left + 300, top: AUTO_AT.top + 260 }] : []),
    ...(hasTrials ? [META_AT, { left: META_AT.left + 300, top: META_AT.top + 560 }] : []),
    ...(hasFleet ? [FLEET_AT, { left: FLEET_AT.left + FLEET_STACK_W, top: FLEET_AT.top + 1000 }] : []),
  ];

  const hov = hovered ? NODE_MAP[hovered] : null;
  const link = (d: string, c: Currency, w = 3) => <path d={d} fill="none" stroke={LINE[c]} strokeOpacity={0.45} strokeWidth={w} />;

  return (
    <div
      ref={canvasRef}
      className={cn("space-bg relative h-dvh w-full cursor-grab touch-none overflow-hidden select-none", tier > 0 && `dread-${tier}`)}
      style={{
        ...(sky && { backgroundImage: sky.image, ...skyLayout(view, window.innerWidth, window.innerHeight) }),
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}
      >
        <svg className="absolute top-0 left-0 overflow-visible" width={1} height={1}>
          {link(straight(CORE_POS, pos(NODE_MAP.ignition)), "energy", 4)}
          {hasMatter && link(straight(pos(NODE_MAP.accretion), MATTER_POS), "matter")}
          {novaReady && link(straight(pos(NODE_MAP.collapse), DARK_POS), "dark")}
          {state.darkTotal.gt(0) && link(straight(pos(NODE_MAP.collapse), pos(NODE_MAP.remnant)), "dark")}
          {holeReady && link(straight(pos(NODE_MAP.horizon), ENTROPY_POS), "entropy")}
          {state.entropyTotal.gt(0) && link(straight(pos(NODE_MAP.horizon), pos(NODE_MAP.secondlaw)), "entropy")}
          {hasLab && link(straight(pos(NODE_MAP.lab), { left: RESEARCH_AT.left + PANEL_W, top: pos(NODE_MAP.lab).top }), "energy", 2)}
          {hasCiv && link(straight(pos(NODE_MAP.starcharts), { left: STAR_RIGHT, top: pos(NODE_MAP.starcharts).top }), "alloys", 2)}
          {hasLegacy && link(straight(pos(NODE_MAP.heritage), LEGACY_POS), "legacy")}
          {hasAether && link(straight(pos(NODE_MAP.egg), AETHER_POS), "aether")}
          {hasSleeper && link(straight(pos(NODE_MAP.stirs), WHISPER_POS), "whispers")}
          {state.aetherTotal.gt(0) &&
            link(`M${AETHER_POS.left},${AETHER_POS.top} H${pos(NODE_MAP.firstlight).left} V${pos(NODE_MAP.firstlight).top}`, "aether")}
          {hasFleet && link(straight(pos(NODE_MAP.hangar), { left: FLEET_AT.left, top: pos(NODE_MAP.hangar).top }), "matter", 2)}
          {visible.flatMap((n) =>
            n.requires
              .filter((r) => visible.includes(NODE_MAP[r]))
              .map((r) => {
                const lit = lv(state, r) > 0 && isUnlocked(state, n);
                return (
                  <path
                    key={`${r}-${n.id}`}
                    d={elbow(pos(NODE_MAP[r]), pos(n))}
                    fill="none"
                    stroke={lit ? LINE[n.currency] : "var(--border)"}
                    strokeOpacity={lit ? 0.45 : 1}
                    strokeWidth={lit ? 2 : 1.5}
                    strokeDasharray={lit ? undefined : "4 6"}
                  />
                );
              }),
          )}
        </svg>

        {/* resources */}
        <Resource at={CORE_POS} size={CORE} currency="energy" value={state.energy} rate={st.energyPerSec.add(st.tap.mul(st.autoTaps))} onClick={onTap}>
          <span className="text-[10px] text-muted-foreground">tap +{fmt(st.tap)}</span>
          {tier >= 2 && <Eye className="dread-eye absolute top-3 size-4 text-lime-300/80" />}
          {pops.map((p) => (
            <span key={p.id} className={cn("pop pointer-events-none absolute text-sm", p.auto ? "text-xs text-amber-200/60" : "text-amber-200")} style={{ left: p.x, top: p.y }}>
              +{fmt(p.v)}
            </span>
          ))}
        </Resource>
        {hasMatter && <Resource at={MATTER_POS} size={RES} currency="matter" value={state.matter} rate={st.matterPerSec} />}
        {hasDark && (
          <Resource
            at={DARK_POS} size={RES} currency="dark" value={state.dark}
            tip={[["All energy", `×${fmt(st.darkBonus)}`], ["Next Supernova", `+${fmt(dark)}`]]}
          />
        )}
        {hasEntropy && (
          <Resource
            at={ENTROPY_POS} size={RES} currency="entropy" value={state.entropy}
            tip={[["Dark matter from Supernova", `×${fmt(entropyPull(state))}`], ["Next Black Hole", `+${fmt(entropy)}`]]}
          />
        )}

        {/* systems */}
        {hasLab && (
          <ResearchPanel at={RESEARCH_AT} state={state} st={st} onAlloc={(id, d) => setState((s) => s && allocate(s, id, d))} />
        )}
        {hasCiv && (
          <StarMap
            at={STAR_AT}
            state={state}
            st={st}
            onScan={(id) => setState((s) => s && scan(s, id))}
            onColonize={(id) => setState((s) => s && colonize(s, id))}
            onBuild={(sys, slot, id) => setState((s) => s && startBuild(s, sys, slot, id))}
            onDemolish={(sys, slot) => setState((s) => s && demolish(s, sys, slot))}
            onStudy={(sys, o) => setState((s) => s && studyAnomaly(s, sys, o))}
            onAscend={() => setConfirm("ascend")}
          />
        )}
        {hasCiv && (
          <TechPanel
            at={TECH_AT}
            state={state}
            onQueue={(id) => setState((s) => s && queueTech(s, id))}
            onUnqueue={(id) => setState((s) => s && unqueueTech(s, id))}
          />
        )}
        {hasCiv && <PolicyPanel at={POLICY_AT} state={state} onToggle={(id) => setState((s) => s && togglePolicy(s, id))} />}
        {hasAuto && (
          <div className="absolute" style={{ left: AUTO_AT.left, top: AUTO_AT.top }}>
            <AutomationPanel state={state} onSet={(patch) => setState((s) => s && setAuto(s, patch))} />
          </div>
        )}
        {hasTrials && (
          <div className="absolute" style={{ left: META_AT.left, top: META_AT.top }}>
            <ChallengePanel
              state={state}
              onStart={(id) => setState((s) => s && startChallenge(s, id))}
              onAbandon={() => setState((s) => s && abandonChallenge(s))}
            />
          </div>
        )}
        {hasAether && (
          <Resource at={AETHER_POS} size={RES} currency="aether" value={state.aether} tip={[["Next Big Bang", `+${fmt(aetherGain(state))}`]]} />
        )}
        {hasLegacy && (
          <Resource at={LEGACY_POS} size={RES} currency="legacy" value={state.legacy} tip={[["Next Ascension", `+${fmt(legacy)}`]]} />
        )}
        {hasSleeper && (
          <Resource at={WHISPER_POS} size={RES} currency="whispers" value={state.whispers} />
        )}
        {hasSleeper && (
          <div className="absolute flex items-start gap-6" style={{ left: SLEEPER_AT.left, top: SLEEPER_AT.top }}>
            <RitePanel
              state={state}
              onSocket={(i, sig) => setState((s) => s && setSocket(s, i, sig))}
              onRitual={() => setState((s) => s && beginRitual(s))}
              onAssign={(role, d) => setState((s) => s && assign(s, role, d))}
              onRewrite={(id, o) => setState((s) => s && rewrite(s, id, o))}
              onSacrifice={() => setState((s) => s && sacrifice(s))}
            />
            {hasDescent && (
              <DescentPanel
                state={state}
                onZone={(z) => setState((s) => s && setDescentZone(s, z))}
                onTitan={(id) => setState((s) => s && fightTitan(s, id))}
                onRite={(id) => setState((s) => s && castRite(s, id))}
              />
            )}
            {hasDescent && (
              <WitnessPanel
                state={state}
                onEquip={(id) => setState((s) => s && equipItem(s, id))}
                onUnequip={(i) => setState((s) => s && unequipItem(s, i))}
                onAnoint={(id) => setState((s) => s && anoint(s, id))}
              />
            )}
          </div>
        )}
        {hasFleet && (
          <div className="absolute flex flex-col items-start gap-6" style={{ left: FLEET_AT.left, top: FLEET_AT.top }}>
            <FleetPanel state={state} st={st} onZone={(z) => setState((s) => s && setZone(s, z))} />
            <div className="flex items-start gap-6">
              <GearPanel
              state={state}
              onEquip={(id, i) => setState((s) => s && equip(s, id, i))}
              onUnequip={(i) => setState((s) => s && unequip(s, i))}
              onShip={(id) => setState((s) => s && setShip(s, id))}
              onAuto={() => setState((s) => s && autoEquip(s))}
            />
              <ForgePanel
                state={state}
                onForge={(key, n) => setState((s) => s && forge(s, key, n))}
                onForgeAll={() => setState((s) => s && forgeAll(s))}
              />
            </div>
          </div>
        )}

        {/* upgrades */}
        {visible.map((n) => {
          const { left, top } = pos(n);
          const unlocked = isUnlocked(state, n);
          const level = lv(state, n.id);
          const p = prestigeOf(n);
          const afford = p ? Decimal.gte(p.gain, 1) : canBuy(state, n);
          return (
            <button
              key={n.id}
              onClick={(e) => onNode(n, e.shiftKey)}
              onPointerEnter={() => setHovered(n.id)}
              onPointerLeave={() => setHovered((h) => (h === n.id ? null : h))}
              className={cn(
                "absolute flex flex-col items-center justify-center gap-0.5 rounded-full border bg-card px-2 text-card-foreground shadow-xs transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                !unlocked && "border-dashed bg-background/60 text-muted-foreground",
                afford && "border-foreground/50",
                p && RING[p.currency],
              )}
              style={{ left: left - NODE / 2, top: top - NODE / 2, width: NODE, height: NODE }}
            >
              {afford && <span className={cn("absolute top-2 right-3 size-1.5 rounded-full", DOT[p ? p.currency : n.currency])} />}
              <span className="text-[11px] leading-tight font-medium">{p ? p.label : unlocked || isExcluded(state, n) || state.seen.includes(n.id) ? n.name : "?"}</span>
              {p ? (
                <span className="font-mono text-[10px] text-muted-foreground">+{fmt(p.gain)}</span>
              ) : (
                unlocked && (
                  <>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {level >= maxLv(state, n) ? "max" : fmt(cost(n, level))}
                    </span>
                    <Progress value={(level / maxLv(state, n)) * 100} className="w-11" />
                  </>
                )
              )}
            </button>
          );
        })}

        {/* details for the hovered node */}
        {hov && (
          <Card
            size="sm"
            className={cn("pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full shadow-lg", hov.desc.includes("$") ? "w-[22rem]" : "w-56")}
            style={{ left: pos(hov).left, top: pos(hov).top - NODE / 2 - 8 }}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className={cn("size-2 rounded-full", DOT[hov.currency])} />
                {isUnlocked(state, hov) || isExcluded(state, hov) || state.seen.includes(hov.id) ? hov.name : "???"}
              </CardTitle>
              <CardDescription>
                {prestigeOf(hov)
                  ? Decimal.gte(prestigeOf(hov)!.gain, 1)
                    ? `Click for +${fmt(prestigeOf(hov)!.gain)} ${CURRENCY_NAME[prestigeOf(hov)!.currency]}. ${prestigeOf(hov)!.resets}`
                    : prestigeOf(hov)!.need
                  : isUnlocked(state, hov)
                    ? <><Rich text={(t) => redact(t, tier)}>{hov.desc}</Rich>{hov.excludes && `. Can't be taken with ${NODE_MAP[hov.excludes].name}.`}</>
                    : isExcluded(state, hov)
                      ? <><Rich>{hov.desc}</Rich>. You took {NODE_MAP[hov.excludes!].name}; switch after the next reset.</>
                      : hov.afterNova && !state.supernovas && hov.requires.every((r) => lv(state, r) > 0)
                        ? "Go Supernova once to unlock."
                        : hov.challenge && hov.requires.every((r) => lv(state, r) > 0)
                        ? `Clear the ${CHALLENGES.find((c) => c.id === hov.challenge)!.name} challenge.`
                        : state.seen.includes(hov.id)
                          ? <><Rich>{hov.desc}</Rich>. Requires {hov.requires.map((r) => NODE_MAP[r].name).join(" + ")}.</>
                          : `Requires ${hov.requires.map((r) => NODE_MAP[r].name).join(" + ")}`}
              </CardDescription>
              <CardAction>
                <Badge variant="secondary" className="font-mono">{lv(state, hov.id)}/{maxLv(state, hov)}</Badge>
              </CardAction>
              {isUnlocked(state, hov) && !prestigeOf(hov) && lv(state, hov.id) < maxLv(state, hov) && (
                <p className="col-span-full font-mono text-xs text-muted-foreground">
                  {fmt(cost(hov, lv(state, hov.id)))} {CURRENCY_NAME[hov.currency]}
                  {maxLv(state, hov) > 1 && " · shift-click buys max"}
                </p>
              )}
            </CardHeader>
          </Card>
        )}
      </div>

      {hasSleeper && <Shrine state={state} />}
      {tier > 0 && <div className={`dread-veil pointer-events-none absolute inset-0 dread-veil-${tier}`} />}
      <div className="absolute right-4 bottom-4 flex items-center gap-1 rounded-lg border bg-popover p-1 shadow-sm" data-no-pan>
        <Button variant="ghost" size="icon-sm" aria-label="Zoom out" onClick={() => zoom(1 / 1.25)}>
          <Minus />
        </Button>
        <span className="w-11 text-center font-mono text-xs text-muted-foreground">{Math.round(view.s * 100)}%</span>
        <Button variant="ghost" size="icon-sm" aria-label="Zoom in" onClick={() => zoom(1.25)}>
          <Plus />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Fit everything" onClick={() => reset(fitView(fitPoints))}>
          <Maximize />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Wipe save" onClick={() => setConfirm("wipe")}>
          <RotateCcw />
        </Button>
      </div>

      <AlertDialog open={notice}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Starward is a work in progress</AlertDialogTitle>
            <AlertDialogDescription>
              Everything is subject to change: balance, features, and the way progress is saved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              onClick={() => {
                localStorage.setItem(NOTICE_KEY, "1");
                setNotice(false);
              }}
            >
              Got it
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!notice && away !== null} onOpenChange={(o) => !o && setAway(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>While you were away</AlertDialogTitle>
            <AlertDialogDescription>
              Gone {fmtTime(away?.seconds ?? 0)}
              {away && Math.round(away.counted) !== Math.round(away.seconds) && `, counted as ${fmtTime(away.counted)}`}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {away && away.gains.length > 0 && (
            <ul className="space-y-1 text-sm">
              {away.gains.map((g) => (
                <li key={g.name} className="flex justify-between">
                  <span className="text-muted-foreground">{g.name}</span>
                  <span className="font-mono">+{fmt(g.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          <AlertDialogFooter>
            <Button onClick={() => setAway(null)}>Nice</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending ? `${pending.label} for ${fmt(pending.gain)} ${CURRENCY_NAME[pending.currency]}?` : "Wipe save?"}
            </AlertDialogTitle>
            <AlertDialogDescription>{pending ? pending.resets : "All progress is deleted. This can't be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant={confirm === "wipe" ? "destructive" : "default"}
              onClick={() => {
                if (pending) setState((s) => s && pending.run(s));
                else {
                  wipe();
                  setState(newGame());
                }
                setConfirm(null);
              }}
            >
              {pending ? pending.label : "Wipe"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Resource({
  at, size, currency, value, rate, onClick, tip, children,
}: {
  /** [label, value] rows shown on hover */
  tip?: [string, string][];
  at: Pt;
  size: number;
  currency: Currency;
  value: DecimalSource;
  rate?: DecimalSource;
  onClick?: (e: React.MouseEvent) => void;
  children?: React.ReactNode;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={cn(
        "group absolute flex flex-col items-center justify-center gap-0.5 rounded-full border-2 bg-card font-mono text-card-foreground outline-none",
        RING[currency],
        onClick && "transition-transform hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
      )}
      style={{ left: at.left - size / 2, top: at.top - size / 2, width: size, height: size }}
    >
      <span className={cn("font-semibold tracking-tight", size > 120 ? "text-2xl" : "text-lg")}>{fmt(value)}</span>
      <span className="text-[10px] text-muted-foreground">
        {CURRENCY_NAME[currency]}
        {rate !== undefined && ` · +${fmt(rate)}/s`}
      </span>
      {children}
      {tip && (
        <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-3 hidden w-max min-w-48 -translate-x-1/2 flex-col gap-1.5 rounded-xl border bg-popover/95 p-3 text-xs text-popover-foreground shadow-xl backdrop-blur-sm group-hover:flex">
          <span className={cn("font-sans text-[10px] font-semibold tracking-wider uppercase", TINT[currency])}>{CURRENCY_NAME[currency]}</span>
          {tip.map(([label, value]) => (
            <span key={label} className="flex items-baseline justify-between gap-6">
              <span className="font-sans text-muted-foreground">{label}</span>
              <span className="font-mono font-medium">{value}</span>
            </span>
          ))}
          <span className="absolute top-full left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r border-b bg-popover" />
        </span>
      )}
    </Tag>
  );
}
