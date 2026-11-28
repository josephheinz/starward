"use client";

import Decimal, { type DecimalSource } from "break_infinity.js";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, Minus, Plus, RotateCcw } from "lucide-react";
import { CURRENCY_NAME, NODES, NODE_MAP, type Currency, type NodeDef } from "@/game/nodes";
import {
  BAL, allocate, applyTap, autoEquip, blackHole, devMaxAll, forge, forgeAll, buy, canBuy, cost, darkGain, equip, fmt, isHinted, isUnlocked, load, lv,
  newGame, save, scan, colonize, startBuild, civUnlocked, demolish, studyAnomaly, maxLv, aetherGain, bigBang, BANG_BASE, isExcluded, setAuto, startChallenge, abandonChallenge, CHALLENGES, queueTech, unqueueTech, togglePolicy, ascend, legacyGain, setShip, setZone, entropyGain, unequip, stats, supernova, tick, wipe, type GameState,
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
import { AutomationPanel, ChallengePanel } from "./meta";
import { PolicyPanel, POLICY_PANEL_W, StarMap, TechPanel, starMapSize } from "./StarMap";
import { FleetPanel, ForgePanel, GEAR_W, GearPanel, PANEL_W, ResearchPanel } from "./panels";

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
// automation and challenge panels stack right of the dark and entropy layers
const META_AT: Pt = { left: pos({ x: 5.6, y: 0 }).left, top: pos({ x: 0, y: 14.4 }).top };
const FLEET_STACK_W = GEAR_W + PANEL_W + 24;

// one accent per currency, used sparingly
const DOT: Record<Currency, string> = { energy: "bg-amber-300", matter: "bg-sky-400", dark: "bg-violet-400", entropy: "bg-rose-400", alloys: "bg-orange-300", science: "bg-teal-300", legacy: "bg-yellow-100", aether: "bg-fuchsia-200" };
const LINE: Record<Currency, string> = { energy: "#fcd34d", matter: "#38bdf8", dark: "#a78bfa", entropy: "#fb7185", alloys: "#fdba74", science: "#5eead4", legacy: "#fef9c3", aether: "#f5d0fe" };
const RING: Record<Currency, string> = {
  energy: "border-amber-300/60 shadow-[0_0_40px_-8px] shadow-amber-300/50",
  matter: "border-sky-400/60 shadow-[0_0_32px_-8px] shadow-sky-400/50",
  dark: "border-violet-400/60 shadow-[0_0_32px_-8px] shadow-violet-400/50",
  entropy: "border-rose-400/60 shadow-[0_0_32px_-8px] shadow-rose-400/50",
  alloys: "border-orange-300/60 shadow-[0_0_32px_-8px] shadow-orange-300/50",
  science: "border-teal-300/60 shadow-[0_0_32px_-8px] shadow-teal-300/50",
  legacy: "border-yellow-100/70 shadow-[0_0_40px_-8px] shadow-yellow-100/60",
  aether: "border-fuchsia-200/70 shadow-[0_0_48px_-6px] shadow-fuchsia-300/60",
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

type Pop = { id: number; x: number; y: number; v: DecimalSource };

export default function Game() {
  const [state, setState] = useState<GameState | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  /** "wipe" or the id of a prestige node */
  const [confirm, setConfirm] = useState<string | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const { ref: canvasRef, view, zoom, reset } = usePanZoom(startView);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let last = performance.now();
    const loop = setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setState((s) => (s ? tick(s, dt) : load()));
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

  // dev console helpers: starward.maxAll(), starward.reset()
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const w = window as unknown as { starward?: object };
    w.starward = {
      maxAll: () => setState((s) => s && devMaxAll(s)),
      reset: () => {
        wipe();
        setState(newGame());
      },
    };
    return () => {
      delete w.starward;
    };
  }, []);

  const onTap = useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (!s) return;
    // pop position in core-local canvas space, independent of zoom
    const rect = e.currentTarget.getBoundingClientRect();
    const k = CORE / rect.width;
    const pop = { id: Math.random(), x: (e.clientX - rect.left) * k, y: (e.clientY - rect.top) * k, v: stats(s).tap };
    setPops((p) => [...p.slice(-12), pop]);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== pop.id)), 800);
    setState((s) => (s ? applyTap(s) : s));
  }, []);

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
      need: `Needs ${fmt(BANG_BASE)} entropy earned this universe.`,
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
  const hasAuto = ["autobuy", "autolab", "autonova", "autohole", "autoforge"].some((id) => lv(state, id) > 0);
  const hasTrials = lv(state, "trials") > 0;
  const hasLegacy = state.legacyTotal > 0 || legacy > 0;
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
    ...(hasAether ? [AETHER_POS, pos({ x: 6, y: 20 })] : []),
    ...(hasAuto || hasTrials ? [META_AT, { left: META_AT.left + 300, top: META_AT.top + 800 }] : []),
    ...(hasFleet ? [FLEET_AT, { left: FLEET_AT.left + FLEET_STACK_W, top: FLEET_AT.top + 1000 }] : []),
  ];

  const hov = hovered ? NODE_MAP[hovered] : null;
  const link = (d: string, c: Currency, w = 3) => <path d={d} fill="none" stroke={LINE[c]} strokeOpacity={0.45} strokeWidth={w} />;

  return (
    <div
      ref={canvasRef}
      className="space-bg relative h-dvh w-full cursor-grab touch-none overflow-hidden select-none"
      style={{
        backgroundPosition: [0.15, 0.3, 0.5, 0.25].map((k) => `${view.x * k}px ${view.y * k}px`).join(", ") + ", 0 0, 0 0",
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
          {pops.map((p) => (
            <span key={p.id} className="pop pointer-events-none absolute text-sm text-amber-200" style={{ left: p.x, top: p.y }}>
              +{fmt(p.v)}
            </span>
          ))}
        </Resource>
        {hasMatter && <Resource at={MATTER_POS} size={RES} currency="matter" value={state.matter} rate={st.matterPerSec} />}
        {hasDark && (
          <Resource at={DARK_POS} size={RES} currency="dark" value={state.dark}>
            {dark.gt(0) && <span className="text-[10px] text-muted-foreground">nova +{fmt(dark)}</span>}
          </Resource>
        )}
        {hasEntropy && (
          <Resource at={ENTROPY_POS} size={RES} currency="entropy" value={state.entropy}>
            {entropy.gt(0) && <span className="text-[10px] text-muted-foreground">hole +{fmt(entropy)}</span>}
          </Resource>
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
        {(hasAuto || hasTrials) && (
          <div className="absolute flex flex-col gap-6" style={{ left: META_AT.left, top: META_AT.top }}>
            {hasAuto && <AutomationPanel state={state} onSet={(patch) => setState((s) => s && setAuto(s, patch))} />}
            {hasTrials && (
              <ChallengePanel
                state={state}
                onStart={(id) => setState((s) => s && startChallenge(s, id))}
                onAbandon={() => setState((s) => s && abandonChallenge(s))}
              />
            )}
          </div>
        )}
        {hasAether && (
          <Resource at={AETHER_POS} size={RES} currency="aether" value={state.aether}>
            {aetherGain(state).gt(0) && <span className="text-[10px] text-muted-foreground">bang +{fmt(aetherGain(state))}</span>}
          </Resource>
        )}
        {hasLegacy && (
          <Resource at={LEGACY_POS} size={RES} currency="legacy" value={state.legacy}>
            {legacy > 0 && <span className="text-[10px] text-muted-foreground">ascend +{fmt(legacy)}</span>}
          </Resource>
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
              <span className="text-[11px] leading-tight font-medium">{p ? p.label : unlocked || isExcluded(state, n) ? n.name : "?"}</span>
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
            className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 -translate-y-full shadow-lg"
            style={{ left: pos(hov).left, top: pos(hov).top - NODE / 2 - 8 }}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className={cn("size-2 rounded-full", DOT[hov.currency])} />
                {isUnlocked(state, hov) || isExcluded(state, hov) ? hov.name : "???"}
              </CardTitle>
              <CardDescription>
                {prestigeOf(hov)
                  ? Decimal.gte(prestigeOf(hov)!.gain, 1)
                    ? `Click for +${fmt(prestigeOf(hov)!.gain)} ${CURRENCY_NAME[prestigeOf(hov)!.currency]}. ${prestigeOf(hov)!.resets}`
                    : prestigeOf(hov)!.need
                  : isUnlocked(state, hov)
                    ? hov.desc + (hov.excludes ? `. Can't be taken with ${NODE_MAP[hov.excludes].name}.` : "")
                    : isExcluded(state, hov)
                      ? `${hov.desc}. You took ${NODE_MAP[hov.excludes!].name}; switch after the next reset.`
                      : hov.challenge && hov.requires.every((r) => lv(state, r) > 0)
                        ? `Clear the ${CHALLENGES.find((c) => c.id === hov.challenge)!.name} challenge.`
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
  at, size, currency, value, rate, onClick, children,
}: {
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
        "absolute flex flex-col items-center justify-center gap-0.5 rounded-full border-2 bg-card font-mono text-card-foreground outline-none",
        RING[currency],
        onClick && "transition-transform hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
      )}
      style={{ left: at.left - size / 2, top: at.top - size / 2, width: size, height: size }}
    >
      <span className={cn("font-semibold tracking-tight", size > 120 ? "text-2xl" : "text-lg")}>{fmt(value)}</span>
      <span className="text-[10px] text-muted-foreground">
        {currency}
        {rate !== undefined && ` · +${fmt(rate)}/s`}
      </span>
      {children}
    </Tag>
  );
}
