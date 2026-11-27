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
import { Separator } from "@/components/ui/separator";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { Maximize, Minus, Plus } from "lucide-react";
import { usePanZoom, type View } from "./usePanZoom";

const COL = 118;
const ROW = 96;
const NODE = 80;
const WIDTH = 8 * COL;
const HEIGHT = 10.4 * ROW;
const pos = (n: NodeDef) => ({ left: (n.x + 4) * COL, top: (9.8 - n.y) * ROW });

// one accent per currency, used sparingly
const DOT: Record<Currency, string> = { sap: "bg-amber-400", leaves: "bg-emerald-400", seeds: "bg-violet-400" };
const LINE: Record<Currency, string> = { sap: "#fbbf24", leaves: "#34d399", seeds: "#a78bfa" };

// trunk near the bottom center at 100%
const startView = (w: number, h: number): View => {
  const t = pos(NODE_MAP.seedling);
  return { s: 1, x: w / 2 - t.left, y: h - t.top - NODE };
};

// fit the given nodes in the viewport
const fitView = (nodes: NodeDef[]) => (w: number, h: number): View => {
  const ps = nodes.map(pos);
  const pad = NODE;
  const minX = Math.min(...ps.map((p) => p.left)) - pad;
  const maxX = Math.max(...ps.map((p) => p.left)) + pad;
  const minY = Math.min(...ps.map((p) => p.top)) - pad;
  const maxY = Math.max(...ps.map((p) => p.top)) + pad;
  const s = Math.min(1.5, w / (maxX - minX), h / (maxY - minY));
  return { s, x: (w - (minX + maxX) * s) / 2, y: (h - (minY + maxY) * s) / 2 };
};

type Pop = { id: number; x: number; y: number; v: number };

export default function Game() {
  const [state, setState] = useState<GameState | null>(null);
  const [selected, setSelected] = useState("seedling");
  const [pops, setPops] = useState<Pop[]>([]);
  const [confirm, setConfirm] = useState<"shed" | "wipe" | null>(null);
  const stateRef = useRef<GameState | null>(null);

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

  const { ref: canvasRef, view, zoom, reset } = usePanZoom(startView);

  const onTap = useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (!s) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pop = { id: Math.random(), x: e.clientX - rect.left, y: e.clientY - rect.top, v: tapGain(s) };
    setPops((p) => [...p.slice(-12), pop]);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== pop.id)), 800);
    setState((s) => (s ? applyTap(s) : s));
  }, []);

  if (!state) return <div className="flex flex-1 items-center justify-center text-muted-foreground">Loading…</div>;

  const st = stats(state);
  const sel = NODE_MAP[selected];
  const selLevel = lv(state, selected);
  const seeds = seedGain(state);
  const visible = NODES.filter((n) => isUnlocked(state, n) || isHinted(state, n));

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <aside className="flex w-full shrink-0 flex-col gap-4 border-b bg-sidebar p-4 md:w-80 md:border-r md:border-b-0">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold tracking-tight">Canopy</h1>
          <Badge variant="outline" className="font-mono">×{fmt(st.mult)}</Badge>
        </div>

        <Card size="sm">
          <CardContent className="space-y-2 font-mono text-sm">
            <Res label="Sap" dot={DOT.sap} value={state.sap} rate={st.sapPerSec + st.autoTaps * st.tap} />
            {lv(state, "bark") > 0 && <Res label="Leaves" dot={DOT.leaves} value={state.leaves} rate={st.leavesPerSec} />}
            {state.seedsTotal > 0 && <Res label="Seeds" dot={DOT.seeds} value={state.seeds} />}
          </CardContent>
        </Card>

        <Button variant="outline" onClick={onTap} className="relative h-24 flex-col gap-1 overflow-hidden text-base">
          Tap the trunk
          <span className="font-mono text-xs text-muted-foreground">+{fmt(st.tap)} sap</span>
          {pops.map((p) => (
            <span key={p.id} className="pop pointer-events-none absolute font-mono text-sm" style={{ left: p.x, top: p.y }}>
              +{fmt(p.v)}
            </span>
          ))}
        </Button>

        {sel && (
          <Card size="sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className={cn("size-2 rounded-full", DOT[sel.currency])} />
                {sel.name}
              </CardTitle>
              <CardDescription>
                {isUnlocked(state, sel) ? sel.desc : `Requires ${sel.requires.map((r) => NODE_MAP[r].name).join(" + ")}`}
              </CardDescription>
              <CardAction>
                <Badge variant="secondary" className="font-mono">{selLevel}/{sel.max}</Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="gap-2">
              {selLevel < sel.max ? (
                <>
                  <Button className="flex-1" disabled={!canBuy(state, sel)} onClick={() => setState((s) => s && buy(s, sel.id))}>
                    Buy · {fmt(cost(sel, selLevel))} {sel.currency}
                  </Button>
                  {sel.max > 1 && (
                    <Button variant="outline" disabled={!canBuy(state, sel)} onClick={() => setState((s) => s && buy(s, sel.id, 1000))}>
                      Max
                    </Button>
                  )}
                </>
              ) : (
                <span className="text-sm text-muted-foreground">Maxed</span>
              )}
            </CardFooter>
          </Card>
        )}

        {lv(state, "blossom") > 0 && (
          <Button variant="secondary" className="h-auto flex-col py-2" disabled={seeds < 1} onClick={() => setConfirm("shed")}>
            Shed · +{seeds} seeds
            <span className="text-xs font-normal text-muted-foreground">
              {seeds < 1 ? "Needs 1M sap this run" : "Reset for permanent seeds"}
            </span>
          </Button>
        )}

        <div className="mt-auto">
          <Separator className="mb-2" />
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConfirm("wipe")}>
            Wipe save
          </Button>
        </div>
      </aside>

      <div
        ref={canvasRef}
        className="tree-bg relative flex-1 cursor-grab touch-none overflow-hidden select-none"
        style={{
          backgroundSize: `${24 * view.s}px ${24 * view.s}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: WIDTH, height: HEIGHT, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}
        >
          <svg className="absolute inset-0" width={WIDTH} height={HEIGHT}>
            {visible.flatMap((n) =>
              n.requires
                .filter((r) => visible.includes(NODE_MAP[r]))
                .map((r) => {
                  const a = pos(NODE_MAP[r]);
                  const b = pos(n);
                  const lit = lv(state, r) > 0 && isUnlocked(state, n);
                  const my = (a.top + b.top) / 2;
                  return (
                    <path
                      key={`${r}-${n.id}`}
                      d={`M${a.left},${a.top} C${a.left},${my} ${b.left},${my} ${b.left},${b.top}`}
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

          {visible.map((n) => {
            const { left, top } = pos(n);
            const unlocked = isUnlocked(state, n);
            const level = lv(state, n.id);
            const afford = canBuy(state, n);
            return (
              <button
                key={n.id}
                onClick={() => setSelected(n.id)}
                onDoubleClick={() => setState((s) => s && buy(s, n.id))}
                className={cn(
                  "absolute flex flex-col items-center justify-center gap-1 rounded-xl border bg-card p-2 text-card-foreground shadow-xs transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                  !unlocked && "border-dashed bg-background text-muted-foreground",
                  afford && "border-foreground/40",
                  selected === n.id && "ring-2 ring-ring",
                )}
                style={{ left: left - NODE / 2, top: top - NODE / 2, width: NODE, height: NODE }}
              >
                {afford && <span className={cn("absolute top-1.5 right-1.5 size-1.5 rounded-full", DOT[n.currency])} />}
                <span className="text-[11px] leading-tight font-medium">{unlocked ? n.name : "?"}</span>
                {unlocked && (
                  <>
                    <span className="font-mono text-[10px] text-muted-foreground">{level >= n.max ? "max" : `${level}/${n.max}`}</span>
                    <Progress value={(level / n.max) * 100} className="w-full px-1" />
                  </>
                )}
              </button>
            );
          })}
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
        </div>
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
                  setSelected("seedling");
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

function Res({ label, dot, value, rate }: { label: string; dot: string; value: number; rate?: number }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="flex items-center gap-2 text-muted-foreground">
        <span className={cn("size-2 rounded-full", dot)} />
        {label}
      </span>
      <span>
        <span className="text-base text-foreground">{fmt(value)}</span>
        {rate !== undefined && <span className="ml-2 text-xs text-muted-foreground">+{fmt(rate)}/s</span>}
      </span>
    </div>
  );
}
