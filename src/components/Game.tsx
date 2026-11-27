"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NODES, NODE_MAP, type Currency, type NodeDef } from "@/game/nodes";
import {
  applyTap, buy, canBuy, cost, fmt, isHinted, isUnlocked, load, lv, newGame,
  save, seedGain, shed, stats, tapGain, tick, wipe, type GameState,
} from "@/game/engine";

const COL = 118;
const ROW = 96;
const NODE = 76;
const WIDTH = 8 * COL;
const HEIGHT = 10.4 * ROW;
const pos = (n: NodeDef) => ({ left: (n.x + 4) * COL, top: (9.8 - n.y) * ROW });

const TINT: Record<Currency, { ring: string; fill: string; text: string; line: string }> = {
  sap: { ring: "ring-amber-400", fill: "bg-amber-400", text: "text-amber-300", line: "#f59e0b" },
  leaves: { ring: "ring-emerald-400", fill: "bg-emerald-400", text: "text-emerald-300", line: "#34d399" },
  seeds: { ring: "ring-violet-400", fill: "bg-violet-400", text: "text-violet-300", line: "#a78bfa" },
};

type Pop = { id: number; x: number; y: number; v: number };

export default function Game() {
  const [state, setState] = useState<GameState | null>(null);
  const [selected, setSelected] = useState<string>("seedling");
  const [pops, setPops] = useState<Pop[]>([]);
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

  // scroll to the trunk when the tree first mounts
  const treeRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  const onTap = useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (!s) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pop = { id: Math.random(), x: e.clientX - rect.left, y: e.clientY - rect.top, v: tapGain(s) };
    setPops((p) => [...p.slice(-12), pop]);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== pop.id)), 800);
    setState((s) => (s ? applyTap(s) : s));
  }, []);

  if (!state) return <div className="flex flex-1 items-center justify-center text-stone-500">Loading…</div>;

  const st = stats(state);
  const sel = NODE_MAP[selected];
  const selLevel = lv(state, selected);
  const seeds = seedGain(state);
  const visible = NODES.filter((n) => isUnlocked(state, n) || isHinted(state, n));

  return (
    <div className="flex h-dvh flex-col bg-stone-950 text-stone-200 md:flex-row">
      {/* sidebar */}
      <aside className="flex w-full shrink-0 flex-col gap-5 border-b border-stone-800 bg-stone-900/60 p-5 md:w-80 md:border-r md:border-b-0">
        <h1 className="font-serif text-2xl tracking-tight text-stone-100">Canopy</h1>

        <div className="space-y-2 font-mono text-sm">
          <Res label="Sap" value={state.sap} rate={st.sapPerSec + st.autoTaps * st.tap} cls="text-amber-300" />
          {lv(state, "bark") > 0 && <Res label="Leaves" value={state.leaves} rate={st.leavesPerSec} cls="text-emerald-300" />}
          {state.seedsTotal > 0 && <Res label="Seeds" value={state.seeds} cls="text-violet-300" />}
        </div>

        <button
          onClick={onTap}
          className="relative h-28 select-none overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/20 to-amber-700/10 text-lg font-medium text-amber-100 transition active:scale-[0.97]"
        >
          Tap the trunk
          <span className="block font-mono text-xs text-amber-300/70">+{fmt(st.tap)} sap</span>
          {pops.map((p) => (
            <span key={p.id} className="pop pointer-events-none absolute font-mono text-sm text-amber-200" style={{ left: p.x, top: p.y }}>
              +{fmt(p.v)}
            </span>
          ))}
        </button>

        {sel && (
          <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-4">
            <div className="flex items-baseline justify-between">
              <h2 className={`font-medium ${TINT[sel.currency].text}`}>{sel.name}</h2>
              <span className="font-mono text-xs text-stone-500">{selLevel}/{sel.max}</span>
            </div>
            <p className="mt-1 text-sm text-stone-400">{isUnlocked(state, sel) ? sel.desc : `Requires ${sel.requires.map((r) => NODE_MAP[r].name).join(" + ")}`}</p>
            {selLevel < sel.max ? (
              <div className="mt-3 flex gap-2">
                <button
                  disabled={!canBuy(state, sel)}
                  onClick={() => setState((s) => s && buy(s, sel.id))}
                  className="flex-1 rounded-lg bg-stone-100 px-3 py-2 text-sm font-medium text-stone-900 disabled:bg-stone-800 disabled:text-stone-500"
                >
                  Buy · {fmt(cost(sel, selLevel))} {sel.currency}
                </button>
                {sel.max > 1 && (
                  <button
                    disabled={!canBuy(state, sel)}
                    onClick={() => setState((s) => s && buy(s, sel.id, 1000))}
                    className="rounded-lg border border-stone-700 px-3 py-2 text-sm disabled:text-stone-600"
                  >
                    Max
                  </button>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-stone-500">Maxed</p>
            )}
          </div>
        )}

        {lv(state, "blossom") > 0 && (
          <button
            disabled={seeds < 1}
            onClick={() => confirm(`Shed for ${seeds} seeds? Sap, leaves and non-seed upgrades reset.`) && setState((s) => s && shed(s))}
            className="rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-3 text-sm text-violet-200 disabled:opacity-40"
          >
            Shed · +{seeds} seeds
            <span className="block text-xs text-violet-300/60">{seeds < 1 ? "Needs 1M sap this run" : `Each seed ever earned boosts sap`}</span>
          </button>
        )}

        <div className="mt-auto flex justify-between font-mono text-xs text-stone-600">
          <span>×{fmt(st.mult)} sap mult</span>
          <button
            onClick={() => {
              if (!confirm("Wipe save and start over?")) return;
              wipe();
              setState(newGame());
            }}
            className="hover:text-red-400"
          >
            wipe save
          </button>
        </div>
      </aside>

      {/* tree */}
      <div ref={treeRef} className="tree-bg relative flex-1 overflow-auto">
        <div className="relative mx-auto" style={{ width: WIDTH, height: HEIGHT }}>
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
                      stroke={lit ? TINT[n.currency].line : "#44403c"}
                      strokeOpacity={lit ? 0.55 : 0.6}
                      strokeWidth={lit ? 3 : 2}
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
            const maxed = level >= n.max;
            const afford = canBuy(state, n);
            const t = TINT[n.currency];
            return (
              <button
                key={n.id}
                onClick={() => setSelected(n.id)}
                onDoubleClick={() => setState((s) => s && buy(s, n.id))}
                className={[
                  "absolute flex flex-col items-center justify-center rounded-2xl border text-center transition",
                  unlocked ? "border-stone-700 bg-stone-900" : "border-dashed border-stone-800 bg-stone-950/80",
                  selected === n.id ? `ring-2 ${t.ring}` : "",
                  afford ? "shadow-[0_0_24px_-4px] shadow-current" : "",
                  afford ? t.text : "",
                ].join(" ")}
                style={{ left: left - NODE / 2, top: top - NODE / 2, width: NODE, height: NODE }}
              >
                <span className={`px-1 text-[11px] leading-tight ${unlocked ? "text-stone-200" : "text-stone-600"}`}>
                  {unlocked ? n.name : "?"}
                </span>
                {unlocked && (
                  <>
                    <span className="mt-1 font-mono text-[10px] text-stone-500">{maxed ? "max" : `${level}/${n.max}`}</span>
                    <span className="absolute inset-x-2 bottom-1.5 h-1 overflow-hidden rounded-full bg-stone-800">
                      <span className={`block h-full ${t.fill}`} style={{ width: `${(level / n.max) * 100}%` }} />
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Res({ label, value, rate, cls }: { label: string; value: number; rate?: number; cls: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-stone-500">{label}</span>
      <span>
        <span className={`text-lg ${cls}`}>{fmt(value)}</span>
        {rate !== undefined && <span className="ml-2 text-xs text-stone-500">+{fmt(rate)}/s</span>}
      </span>
    </div>
  );
}
