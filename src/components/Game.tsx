"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NODES, NODE_MAP, type Currency, type NodeDef } from "@/game/nodes";
import {
  applyTap, buy, canBuy, cost, fmt, isHinted, isUnlocked, load, lv, newGame,
  save, seedGain, shed, stats, tapGain, tick, wipe, type GameState,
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
import { Maximize, Minus, Plus, RotateCcw } from "lucide-react";
import { usePanZoom, type View } from "./usePanZoom";

const COL = 118;
const ROW = 96;
const NODE = 80;
const TRUNK = 148;
const WIDTH = 8 * COL;
const HEIGHT = 12 * ROW;
const pos = (n: { x: number; y: number }) => ({ left: (n.x + 4) * COL, top: (9.8 - n.y) * ROW });
const TRUNK_POS = pos({ x: 0, y: -1.5 });
const LEAVES_POS = pos({ x: 3.6, y: 0.1 });
const SEEDS_POS = pos({ x: -1.9, y: 6.2 });
const RES = 112;

// one accent per currency, used sparingly
const DOT: Record<Currency, string> = { sap: "bg-amber-400", leaves: "bg-emerald-400", seeds: "bg-violet-400" };
const LINE: Record<Currency, string> = { sap: "#fbbf24", leaves: "#34d399", seeds: "#a78bfa" };

// trunk near the bottom center at 100%
const startView = (w: number, h: number): View => ({
  s: 1,
  x: w / 2 - TRUNK_POS.left,
  y: h - TRUNK_POS.top - TRUNK,
});

// fit the trunk and given nodes in the viewport
const fitView = (nodes: NodeDef[]) => (w: number, h: number): View => {
  const ps = [...nodes.map(pos), TRUNK_POS, LEAVES_POS, SEEDS_POS];
  const pad = TRUNK;
  const minX = Math.min(...ps.map((p) => p.left)) - pad;
  const maxX = Math.max(...ps.map((p) => p.left)) + pad;
  const minY = Math.min(...ps.map((p) => p.top)) - pad;
  const maxY = Math.max(...ps.map((p) => p.top)) + pad;
  const s = Math.min(1.5, w / (maxX - minX), h / (maxY - minY));
  return { s, x: (w - (minX + maxX) * s) / 2, y: (h - (minY + maxY) * s) / 2 };
};

const curve = (a: { left: number; top: number }, b: { left: number; top: number }) => {
  const my = (a.top + b.top) / 2;
  return `M${a.left},${a.top} C${a.left},${my} ${b.left},${my} ${b.left},${b.top}`;
};

type Pop = { id: number; x: number; y: number; v: number };

export default function Game() {
  const [state, setState] = useState<GameState | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  const [confirm, setConfirm] = useState<"shed" | "wipe" | null>(null);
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

  const onTap = useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (!s) return;
    // pop position in canvas space (trunk-local), independent of zoom
    const rect = e.currentTarget.getBoundingClientRect();
    const k = TRUNK / rect.width;
    const pop = { id: Math.random(), x: (e.clientX - rect.left) * k, y: (e.clientY - rect.top) * k, v: tapGain(s) };
    setPops((p) => [...p.slice(-12), pop]);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== pop.id)), 800);
    setState((s) => (s ? applyTap(s) : s));
  }, []);

  if (!state) return <div className="flex flex-1 items-center justify-center text-muted-foreground">Loading…</div>;

  const st = stats(state);
  const seeds = seedGain(state);
  const visible = NODES.filter((n) => isUnlocked(state, n) || isHinted(state, n));
  const shedReady = lv(state, "blossom") > 0;
  const hasLeaves = lv(state, "bark") > 0;
  const hasSeeds = shedReady || state.seedsTotal > 0;

  const onNode = (n: NodeDef, max: boolean) => {
    if (n.id === "blossom" && shedReady) {
      if (seeds >= 1) setConfirm("shed");
      return;
    }
    setState((s) => s && buy(s, n.id, max ? 1000 : 1));
  };

  const hov = hovered ? NODE_MAP[hovered] : null;

  return (
    <div
      ref={canvasRef}
      className="tree-bg relative h-dvh w-full cursor-grab touch-none overflow-hidden select-none"
      style={{
        backgroundSize: `${24 * view.s}px ${24 * view.s}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: WIDTH, height: HEIGHT, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}
      >
        <svg className="absolute inset-0 overflow-visible" width={WIDTH} height={HEIGHT}>
          <path d={curve(TRUNK_POS, pos(NODE_MAP.seedling))} fill="none" stroke={LINE.sap} strokeOpacity={0.5} strokeWidth={4} />
          {hasLeaves && <path d={curve(pos(NODE_MAP.bark), LEAVES_POS)} fill="none" stroke={LINE.leaves} strokeOpacity={0.5} strokeWidth={3} />}
          {hasSeeds && (
            <>
              {shedReady && <path d={curve(pos(NODE_MAP.blossom), SEEDS_POS)} fill="none" stroke={LINE.seeds} strokeOpacity={0.5} strokeWidth={3} />}
              {state.seedsTotal > 0 && <path d={curve(SEEDS_POS, pos(NODE_MAP.vault))} fill="none" stroke={LINE.seeds} strokeOpacity={0.5} strokeWidth={3} />}
            </>
          )}
          {visible.flatMap((n) =>
            n.requires
              .filter((r) => visible.includes(NODE_MAP[r]))
              .map((r) => {
                const lit = lv(state, r) > 0 && isUnlocked(state, n);
                return (
                  <path
                    key={`${r}-${n.id}`}
                    d={curve(pos(NODE_MAP[r]), pos(n))}
                    fill="none"
                    stroke={lit ? LINE[n.currency] : "var(--border)"}
                    strokeOpacity={lit ? 0.5 : 1}
                    strokeWidth={lit ? 2 : 1.5}
                    strokeDasharray={lit ? undefined : "4 6"}
                  />
                );
              }),
          )}
        </svg>

        {/* resources */}
        <Resource at={TRUNK_POS} size={TRUNK} currency="sap" value={state.sap} rate={st.sapPerSec + st.autoTaps * st.tap} onClick={onTap}>
          <span className="text-[10px] text-muted-foreground">tap +{fmt(st.tap)}</span>
          {pops.map((p) => (
            <span key={p.id} className="pop pointer-events-none absolute text-sm text-amber-300" style={{ left: p.x, top: p.y }}>
              +{fmt(p.v)}
            </span>
          ))}
        </Resource>
        {hasLeaves && <Resource at={LEAVES_POS} size={RES} currency="leaves" value={state.leaves} rate={st.leavesPerSec} />}
        {hasSeeds && (
          <Resource at={SEEDS_POS} size={RES} currency="seeds" value={state.seeds}>
            {seeds > 0 && <span className="text-[10px] text-muted-foreground">shed +{fmt(seeds)}</span>}
          </Resource>
        )}

        {visible.map((n) => {
          const { left, top } = pos(n);
          const unlocked = isUnlocked(state, n);
          const level = lv(state, n.id);
          const isShed = n.id === "blossom" && shedReady;
          const afford = isShed ? seeds >= 1 : canBuy(state, n);
          return (
            <button
              key={n.id}
              onClick={(e) => onNode(n, e.shiftKey)}
              onPointerEnter={() => setHovered(n.id)}
              onPointerLeave={() => setHovered((h) => (h === n.id ? null : h))}
              className={cn(
                "absolute flex flex-col items-center justify-center gap-1 rounded-xl border bg-card p-2 text-card-foreground shadow-xs transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                !unlocked && "border-dashed bg-background text-muted-foreground",
                afford && "border-foreground/40",
                isShed && "border-violet-400/60",
              )}
              style={{ left: left - NODE / 2, top: top - NODE / 2, width: NODE, height: NODE }}
            >
              {afford && <span className={cn("absolute top-1.5 right-1.5 size-1.5 rounded-full", DOT[isShed ? "seeds" : n.currency])} />}
              <span className="text-[11px] leading-tight font-medium">{isShed ? "Shed" : unlocked ? n.name : "?"}</span>
              {isShed ? (
                <span className="font-mono text-[10px] text-violet-300">+{seeds} seeds</span>
              ) : (
                unlocked && (
                  <>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {level >= n.max ? "max" : `${fmt(cost(n, level))} ${n.currency}`}
                    </span>
                    <Progress value={(level / n.max) * 100} className="w-full px-1" />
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
                {isUnlocked(state, hov) ? hov.name : "???"}
              </CardTitle>
              <CardDescription>
                {hov.id === "blossom" && shedReady
                  ? seeds >= 1
                    ? `Click to reset for ${seeds} seeds. Seeds and seed upgrades stay.`
                    : "Shed needs 1M sap earned this run."
                  : isUnlocked(state, hov)
                    ? hov.desc
                    : `Requires ${hov.requires.map((r) => NODE_MAP[r].name).join(" + ")}`}
              </CardDescription>
              <CardAction>
                <Badge variant="secondary" className="font-mono">{lv(state, hov.id)}/{hov.max}</Badge>
              </CardAction>
              {isUnlocked(state, hov) && lv(state, hov.id) < hov.max && (
                <p className="col-span-full font-mono text-xs text-muted-foreground">
                  {fmt(cost(hov, lv(state, hov.id)))} {hov.currency}
                  {hov.max > 1 && " · shift-click buys max"}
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
        <Button variant="ghost" size="icon-sm" aria-label="Fit tree" onClick={() => reset(fitView(visible))}>
          <Maximize />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Wipe save" onClick={() => setConfirm("wipe")}>
          <RotateCcw />
        </Button>
      </div>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "shed" ? `Shed for ${seeds} seeds?` : "Wipe save?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "shed"
                ? "Sap, leaves and non-seed upgrades reset. Seeds and seed upgrades stay."
                : "All progress is deleted. This can't be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant={confirm === "wipe" ? "destructive" : "default"}
              onClick={() => {
                if (confirm === "shed") setState((s) => s && shed(s));
                else {
                  wipe();
                  setState(newGame());
                }
                setConfirm(null);
              }}
            >
              {confirm === "shed" ? "Shed" : "Wipe"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const RING: Record<Currency, string> = {
  sap: "border-amber-400/50",
  leaves: "border-emerald-400/50",
  seeds: "border-violet-400/50",
};

function Resource({
  at, size, currency, value, rate, onClick, children,
}: {
  at: { left: number; top: number };
  size: number;
  currency: Currency;
  value: number;
  rate?: number;
  onClick?: (e: React.MouseEvent) => void;
  children?: React.ReactNode;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={cn(
        "absolute flex flex-col items-center justify-center gap-0.5 rounded-full border-2 bg-card font-mono text-card-foreground shadow-lg outline-none",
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
