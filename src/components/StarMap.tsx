"use client";

import { useState } from "react";
import {
  Atom, Box, Check, CircleAlert, Flame, Landmark, Leaf, Factory, FlaskConical, Gem, Home, Infinity as InfinityIcon, Library, Lock, Orbit, Pickaxe, Plus, Radar,
  Rocket, Satellite, Ship, Shovel, Sprout, Sun, Trash2, Wind, X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  ANOMALIES, BUILDINGS, BUILDING_IDS, COLONY_TRAVEL_S, RARES, RES_COLOR, SYS_TYPES, TRAITS,
  type BuildingId, type Rare, type Res,
} from "@/game/galaxy";
import { POLICIES, POLICY_IDS, TECHS, TECH_MAP, type PolicyId } from "@/game/tech";
import {
  buildCost, buildTime, buildable, canBuild, canColonize, canQueue, canScan, canStudy, colonyCost, fmt, galaxy, hasTech, have,
  inFlight, isFrontier, legacyGain, payout, policySlots, scanCost, slotCount, sysState, techBlocked, techCost, techTime,
  type Cost, type GameState, type stats,
} from "@/game/engine";

type Stats = ReturnType<typeof stats>;
type At = { left: number; top: number };

const SIDE_W = 320;
/** star map card size for the current galaxy */
export const starMapSize = (s: GameState) => {
  const g = galaxy(s);
  return { w: g.w + SIDE_W + 64, h: g.h + 110 };
};

export const BUILDING_ICON: Record<BuildingId, typeof Pickaxe> = {
  mine: Pickaxe, lab: FlaskConical, habitat: Home, shipyard: Ship, outpost: Satellite, foundry: Factory,
  extractor: Gem, siphon: Wind, digsite: Shovel, farm: Sprout, dyson: Sun, ring: Orbit, archive: Library, gate: InfinityIcon,
};
const CIV = "#34d399";

const RES_ICON: Record<Res, typeof Pickaxe> = {
  alloys: Box, science: Atom, crystals: Gem, plasma: Flame, relics: Landmark, biomass: Leaf,
};
/** colored icon for a resource; the name shows on hover */
export function ResIcon({ r, className }: { r: Res; className?: string }) {
  const Icon = RES_ICON[r];
  return (
    <span title={r} className="inline-flex">
      <Icon className={cn("size-3 shrink-0", className)} style={{ color: RES_COLOR[r] }} aria-label={r} />
    </span>
  );
}

export function fmtTime(sec: number) {
  if (sec < 60) return `${Math.ceil(sec)}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m${sec % 60 >= 1 ? ` ${Math.floor(sec % 60)}s` : ""}`;
  return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m`;
}

function CostLine({ cost, state }: { cost: Cost; state: GameState }) {
  return (
    <span className="inline-flex flex-wrap gap-x-2">
      {(Object.entries(cost) as [Res, number][]).map(([r, v]) => (
        <span key={r} title={r} className={cn("inline-flex items-center gap-1 font-mono text-xs", have(state, r) < v && "text-destructive")}>
          <ResIcon r={r} />
          {fmt(v)}
        </span>
      ))}
    </span>
  );
}

// ---------- star map ----------

export function StarMap({ at, state, st, onScan, onColonize, onBuild, onDemolish, onStudy, onAscend }: {
  at: At;
  state: GameState;
  st: Stats;
  onScan: (id: number) => void;
  onColonize: (id: number) => void;
  onBuild: (sys: number, slot: number, id: BuildingId) => void;
  onDemolish: (sys: number, slot: number) => void;
  onStudy: (sys: number, option: 0 | 1) => void;
  onAscend: () => void;
}) {
  const g = galaxy(state);
  const [selected, setSelected] = useState<number>(g.home);
  const sel = selected < g.systems.length ? selected : g.home;
  const civ = st.civ;
  const legacy = legacyGain(state);
  const { w } = starMapSize(state);

  // fog: you see your colonies, what you've scanned, and anything one jump from a colony
  const visible = (id: number) => {
    const ss = sysState(state, id);
    return ss.owned || ss.scanned || isFrontier(state, id);
  };

  return (
    <Card size="sm" className="absolute shadow-lg" style={{ left: at.left, top: at.top, width: w }}>
      <CardHeader>
        <CardTitle>Star Map</CardTitle>
        <CardDescription>
          {civ.colonies} colonies · ×{civ.bonus.toFixed(2)} energy and matter
        </CardDescription>
        {legacy > 0 && (
          <CardAction>
            <Button size="sm" onClick={onAscend}>
              <InfinityIcon /> Ascend +{legacy} legacy
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex gap-6">
        {/* the map */}
        <div
          className="relative shrink-0 overflow-hidden rounded-lg border"
          style={{
            width: g.w,
            height: g.h,
            background:
              "radial-gradient(ellipse at 30% 40%, rgb(124 58 237 / 0.12), transparent 55%), radial-gradient(ellipse at 75% 70%, rgb(14 165 233 / 0.1), transparent 50%), rgb(5 6 12 / 0.6)",
          }}
        >
          <svg className="absolute inset-0" width={g.w} height={g.h}>
            {/* territory */}
            {g.systems.filter((x) => sysState(state, x.id).owned).map((x) => (
              <circle key={`t${x.id}`} cx={x.x} cy={x.y} r={78} fill={CIV} fillOpacity={0.06} />
            ))}
            {/* hyperlanes */}
            {g.systems.flatMap((a) =>
              a.lanes
                .filter((b) => b > a.id && visible(a.id) && visible(b))
                .map((b) => {
                  const bb = g.systems[b];
                  const owned = sysState(state, a.id).owned && sysState(state, b).owned;
                  return (
                    <line
                      key={`${a.id}-${b}`}
                      x1={a.x} y1={a.y} x2={bb.x} y2={bb.y}
                      stroke={owned ? CIV : "#94a3b8"}
                      strokeOpacity={owned ? 0.7 : 0.5}
                      strokeWidth={owned ? 2.5 : 1.5}
                      strokeDasharray={owned ? undefined : "4 5"}
                    />
                  );
                }),
            )}
            {/* colony ships */}
            {state.civ.travel.map((t, i) => {
              const a = g.systems[t.from], b = g.systems[t.to];
              return (
                <circle key={i} cx={a.x + (b.x - a.x) * t.progress} cy={a.y + (b.y - a.y) * t.progress} r={4} fill={CIV}>
                  <animate attributeName="r" values="3;5;3" dur="1s" repeatCount="indefinite" />
                </circle>
              );
            })}
          </svg>

          {g.systems.filter((x) => visible(x.id)).map((x) => {
            const ss = sysState(state, x.id);
            const known = ss.scanned || ss.owned;
            const t = SYS_TYPES[x.type];
            const size = known ? 14 + x.slots * 3 : 10;
            const anomaly = known && x.anomaly && !ss.resolved;
            const wonder = ss.buildings?.some((b) => b && BUILDINGS[b].wonder);
            return (
              <Tooltip key={x.id}>
                <TooltipTrigger
                  render={<SysButton />}
                  delay={80}
                  closeDelay={0}
                  onClick={() => setSelected(x.id)}
                  className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                  style={{ left: x.x, top: x.y }}
                >
                  <span
                    className={cn(
                      "block rounded-full border-2 transition-transform group-hover:scale-110",
                      sel === x.id && "ring-2 ring-white ring-offset-2 ring-offset-transparent",
                    )}
                    style={{
                      width: size,
                      height: size,
                      background: known ? t.color : "transparent",
                      borderColor: ss.owned ? CIV : known ? "transparent" : "var(--muted-foreground)",
                      borderStyle: known ? "solid" : "dashed",
                      boxShadow: wonder
                        ? `0 0 0 4px rgb(255 255 255 / 0.15), 0 0 24px 2px ${t.color}`
                        : known ? `0 0 14px -2px ${t.color}` : undefined,
                    }}
                  />
                  {anomaly && <CircleAlert className="absolute -top-2.5 -right-3 size-3.5 text-amber-300" />}
                  <span
                    className={cn(
                      "pointer-events-none absolute top-full mt-1 text-[10px] whitespace-nowrap",
                      ss.owned ? "text-emerald-300" : "text-muted-foreground",
                    )}
                  >
                    {known ? x.name : "?"}
                  </span>
                </TooltipTrigger>
                {known && (
                  <TooltipContent side="right" className="flex-col items-start gap-1.5">
                    <SystemSummary state={state} id={x.id} />
                  </TooltipContent>
                )}
              </Tooltip>
            );
          })}
        </div>

        {/* selected system */}
        <div className="thin-scroll shrink-0 overflow-y-auto pr-1" style={{ width: SIDE_W, maxHeight: g.h }} data-no-pan data-scroll>
          <div className="mb-4 space-y-1 border-b pb-3 font-mono text-xs">
            {(["alloys", "science", ...RARES] as Res[])
              .filter((r) => r === "alloys" || r === "science" || state.civ.res[r] > 0 || civ.rares[r] > 0)
              .map((r) => {
                const rate = r === "alloys" ? civ.alloysPerSec : r === "science" ? civ.sciencePerSec : civ.rares[r as Rare];
                return (
                  <div key={r} className="flex items-center gap-2">
                    <ResIcon r={r} className="size-3.5" />
                    <span className="text-muted-foreground">{r}</span>
                    <span className="ml-auto">{fmt(have(state, r))}</span>
                    <span className="w-20 text-right text-muted-foreground">+{fmt(rate)}/s</span>
                  </div>
                );
              })}
          </div>
          <SystemDetail
            key={sel}
            state={state}
            id={sel}
            onScan={onScan}
            onColonize={onColonize}
            onBuild={onBuild}
            onDemolish={onDemolish}
            onStudy={onStudy}
          />
        </div>
      </CardContent>
    </Card>
  );
}

const SysButton = (props: React.ComponentProps<"button">) => <button type="button" {...props} />;

/** what a system holds, at a glance: buildings with counts, slots, traits, work in progress */
function SystemSummary({ state, id }: { state: GameState; id: number }) {
  const x = galaxy(state).systems[id];
  const ss = sysState(state, id);
  const t = SYS_TYPES[x.type];
  const counts = new Map<BuildingId, number>();
  for (const b of ss.buildings ?? []) if (b) counts.set(b, (counts.get(b) ?? 0) + 1);
  const used = [...counts.values()].reduce((a, b) => a + b, 0);
  return (
    <>
      <span className="flex w-full items-center gap-2">
        <span className="size-2.5 rounded-full" style={{ background: t.color }} />
        <span className="text-sm font-medium">{x.name}</span>
        <span className="ml-auto text-muted-foreground">{ss.owned ? `${used}/${slotCount(state, id)} slots` : t.name}</span>
      </span>
      {counts.size > 0 && (
        <span className="grid w-full grid-cols-2 gap-x-4 gap-y-1">
          {[...counts].map(([b, n]) => {
            const Icon = BUILDING_ICON[b];
            return (
              <span key={b} className="flex items-center gap-1.5">
                <Icon className="size-3.5 text-emerald-300" />
                <span>{BUILDINGS[b].name}</span>
                <span className="ml-auto font-mono text-muted-foreground">×{n}</span>
              </span>
            );
          })}
        </span>
      )}
      {ss.owned && counts.size === 0 && !ss.build && <span className="text-muted-foreground">No buildings yet</span>}
      {ss.build && <span className="text-muted-foreground">Building {BUILDINGS[ss.build.id].name}</span>}
      {x.traits.length > 0 && (
        <span className="flex flex-wrap gap-x-2">
          {x.traits.map((tr) => (
            <span key={tr} className={TRAITS[tr].good ? "text-emerald-300" : "text-rose-300"}>{TRAITS[tr].name}</span>
          ))}
        </span>
      )}
    </>
  );
}

function SystemDetail({ state, id, onScan, onColonize, onBuild, onDemolish, onStudy }: {
  state: GameState;
  id: number;
  onScan: (id: number) => void;
  onColonize: (id: number) => void;
  onBuild: (sys: number, slot: number, id: BuildingId) => void;
  onDemolish: (sys: number, slot: number) => void;
  onStudy: (sys: number, option: 0 | 1) => void;
}) {
  const [picking, setPicking] = useState<number | null>(null);
  const x = galaxy(state).systems[id];
  const ss = sysState(state, id);
  const known = ss.scanned || ss.owned;
  const t = SYS_TYPES[x.type];
  const flight = state.civ.travel.find((tr) => tr.to === id);

  if (!known) {
    return (
      <div className="space-y-2">
        <h3 className="font-medium">Unknown system</h3>
        <p className="text-sm text-muted-foreground">One jump from your territory.</p>
        <Button className="w-full" disabled={!canScan(state, id)} onClick={() => onScan(id)}>
          <Radar /> Scan · {fmt(scanCost(state))} science
        </Button>
      </div>
    );
  }

  const slots = slotCount(state, id);
  const picked = picking !== null ? ss.buildings?.[picking] : null;
  const options = BUILDING_IDS.filter((b) => buildable(state, id, b));
  const anomaly = x.anomaly && !ss.resolved ? ANOMALIES[x.anomaly] : null;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="size-3 rounded-full" style={{ background: t.color }} />
        <h3 className="font-medium">{x.name}</h3>
        <Badge variant="secondary" className="ml-auto">
          {ss.owned ? (id === galaxy(state).home ? "Home" : "Colony") : t.name}
        </Badge>
      </div>
      <div className="grid grid-cols-3 gap-2 font-mono text-xs text-muted-foreground">
        <span>alloys ×{t.alloy}</span>
        <span>science ×{t.science}</span>
        <span>{slots} slots</span>
      </div>
      {x.traits.length > 0 && (
        <div className="space-y-1">
          {x.traits.map((tr) => (
            <p key={tr} className="text-xs">
              <span className={TRAITS[tr].good ? "text-emerald-300" : "text-rose-300"}>{TRAITS[tr].name}</span>
              <span className="text-muted-foreground"> · {TRAITS[tr].desc}</span>
            </p>
          ))}
        </div>
      )}

      {anomaly && (
        <div className="space-y-2 rounded-lg border border-amber-300/30 bg-amber-300/5 p-3">
          <p className="flex items-center gap-1.5 text-sm font-medium text-amber-200">
            <CircleAlert className="size-4" /> {anomaly.name}
          </p>
          <p className="text-xs text-muted-foreground">{anomaly.text}</p>
          {hasTech(state, "xenology") ? (
            <div className="grid grid-cols-2 gap-2">
              {anomaly.options.map((o, i) => (
                <Button
                  key={o.label}
                  variant="outline"
                  className="h-auto flex-col items-start gap-0.5 py-1.5 text-left whitespace-normal"
                  disabled={!canStudy(state, id)}
                  onClick={() => onStudy(id, i as 0 | 1)}
                >
                  <span>{o.label}</span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {o.desc}
                    {o.payout && ` (${fmt(payout(state, o.payout[0], o.payout[1]))} now)`}
                  </span>
                </Button>
              ))}
            </div>
          ) : (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3" /> Research Xenology to study it.
            </p>
          )}
        </div>
      )}

      {!ss.owned ? (
        flight ? (
          <div className="space-y-1.5">
            <p className="text-sm">Colony ship en route · {Math.ceil((1 - flight.progress) * COLONY_TRAVEL_S)}s</p>
            <Progress value={flight.progress * 100} />
          </div>
        ) : (
          <>
            <Button className="w-full" disabled={!canColonize(state, id)} onClick={() => onColonize(id)}>
              <Rocket /> Colonize · {fmt(colonyCost(state))} alloys
            </Button>
            {!isFrontier(state, id) && !inFlight(state, id) && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3" /> Colonize a neighbouring system first.
              </p>
            )}
          </>
        )
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: slots }, (_, i) => {
              const b = ss.buildings?.[i];
              const building = ss.build?.slot === i ? ss.build : null;
              const Icon = b ? BUILDING_ICON[b] : building ? BUILDING_ICON[building.id] : Plus;
              const wonder = b && BUILDINGS[b].wonder;
              return (
                <button
                  key={i}
                  type="button"
                  title={b ? `${BUILDINGS[b].name}: ${BUILDINGS[b].desc}` : building ? `Building ${BUILDINGS[building.id].name}` : "Empty slot"}
                  disabled={!!building || (!b && !!ss.build)}
                  onClick={() => setPicking(picking === i ? null : i)}
                  className={cn(
                    "relative flex size-11 items-center justify-center overflow-hidden rounded-md border-2",
                    b ? "border-emerald-400 bg-card text-emerald-300" : "border-dashed border-muted-foreground/40 text-muted-foreground",
                    wonder && "border-amber-200 text-amber-100 outline-solid outline-4 outline-offset-0 outline-amber-200/30",
                    picking === i && "border-ring text-foreground",
                    building && "border-solid border-amber-300/60 text-amber-200",
                  )}
                >
                  <Icon className="size-5" />
                  {building && (
                    <span className="absolute bottom-0 left-0 h-1 bg-amber-300" style={{ width: `${building.progress * 100}%` }} />
                  )}
                </button>
              );
            })}
          </div>
          {ss.build && (
            <p className="text-xs text-muted-foreground">
              Building {BUILDINGS[ss.build.id].name} · {fmtTime((1 - ss.build.progress) * buildTime(state, id, ss.build.id))}
            </p>
          )}

          {picking !== null && picked && (
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">{BUILDINGS[picked].name}</p>
              <p className="text-xs text-muted-foreground">{BUILDINGS[picked].desc}</p>
              {!BUILDINGS[picked].wonder && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    onDemolish(id, picking);
                    setPicking(null);
                  }}
                >
                  <Trash2 /> Demolish
                </Button>
              )}
            </div>
          )}

          {picking !== null && !picked && !ss.build && (
            <div className="space-y-1.5">
              {options.map((bid) => {
                const Icon = BUILDING_ICON[bid];
                const def = BUILDINGS[bid];
                return (
                  <Button
                    key={bid}
                    variant="outline"
                    className={cn("h-auto w-full items-start justify-start gap-2.5 py-1.5", def.wonder && "border-amber-200/40")}
                    disabled={!canBuild(state, id, picking, bid)}
                    onClick={() => {
                      onBuild(id, picking, bid);
                      setPicking(null);
                    }}
                  >
                    <Icon className={cn("mt-0.5", def.wonder && "text-amber-200")} />
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left whitespace-normal">
                      <span>{def.name}</span>
                      <span className="text-xs font-normal text-muted-foreground">{def.desc}</span>
                      <span className="flex w-full items-center gap-2 font-normal">
                        <CostLine cost={buildCost(state, bid)} state={state} />
                        <span className="ml-auto font-mono text-xs text-muted-foreground">{fmtTime(buildTime(state, id, bid))}</span>
                      </span>
                    </span>
                  </Button>
                );
              })}
            </div>
          )}
          {picking === null && !ss.build && (
            <p className="text-xs text-muted-foreground">Click an empty slot to build, or a building to demolish it.</p>
          )}
        </>
      )}
    </div>
  );
}

// ---------- tech tree ----------

const TECH_W = 172;
const TECH_H = 66;
const COL_W = 208;
const ROW_H = 78;
const COLS = Math.max(...TECHS.map((t) => t.col)) + 1;
const ROWS = Math.max(...TECHS.map((t) => t.row)) + 1;
const TREE_W = (COLS - 1) * COL_W + TECH_W;
const TREE_H = (ROWS - 1) * ROW_H + TECH_H;
const QUEUE_W = 260;
export const TECH_PANEL_W = TREE_W + QUEUE_W + 24 + 32;

/** sits above `at`: its bottom edge is at at.top */
export function TechPanel({ at, state, onQueue, onUnqueue }: {
  at: At;
  state: GameState;
  onQueue: (id: string) => void;
  onUnqueue: (id: string) => void;
}) {
  const q = state.civ.queue;
  return (
    <Card size="sm" className="absolute -translate-y-full shadow-lg" style={{ left: at.left, top: at.top, width: TECH_PANEL_W }}>
      <CardHeader>
        <CardTitle>Technology</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>Click to queue. Each tech is paid for when it starts.</span>
          {(["science", ...RARES] as Res[]).map((r) => (
            <span key={r} className="inline-flex items-center gap-1 text-xs">
              <ResIcon r={r} /> {r}
            </span>
          ))}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex gap-6" data-no-pan>
        <div className="relative shrink-0" style={{ width: TREE_W, height: TREE_H }}>
          <svg className="absolute inset-0 overflow-visible" width={TREE_W} height={TREE_H}>
            {TECHS.flatMap((t) =>
              t.requires.map((r) => {
                const a = TECH_MAP[r];
                const x1 = a.col * COL_W + TECH_W, y1 = a.row * ROW_H + TECH_H / 2;
                const x2 = t.col * COL_W, y2 = t.row * ROW_H + TECH_H / 2;
                const mx = x2 - (COL_W - TECH_W) / 2;
                const lit = hasTech(state, r);
                return (
                  <path
                    key={`${r}-${t.id}`}
                    d={`M${x1},${y1} H${mx} V${y2} H${x2}`}
                    fill="none"
                    stroke={lit ? "#5eead4" : "var(--border)"}
                    strokeOpacity={lit ? 0.5 : 1}
                    strokeWidth={1.5}
                    strokeDasharray={lit ? undefined : "4 5"}
                  />
                );
              }),
            )}
          </svg>
          {TECHS.map((t) => {
            const done = hasTech(state, t.id);
            const qi = q.indexOf(t.id);
            const can = canQueue(state, t.id);
            return (
              <button
                key={t.id}
                type="button"
                title={t.desc}
                disabled={done || (qi < 0 && !can)}
                onClick={() => (qi >= 0 ? onUnqueue(t.id) : onQueue(t.id))}
                className={cn(
                  "absolute flex flex-col items-start gap-0.5 overflow-hidden rounded-lg border bg-card px-2.5 py-1.5 text-left transition-colors enabled:hover:bg-muted",
                  done && "border-teal-300/50 bg-teal-950/40",
                  qi === 0 && "border-amber-300/70",
                  qi > 0 && "border-foreground/40",
                  !done && qi < 0 && !can && "border-dashed text-muted-foreground",
                )}
                style={{ left: t.col * COL_W, top: t.row * ROW_H, width: TECH_W, height: TECH_H }}
              >
                <span className="flex w-full items-center gap-1 text-xs font-medium">
                  {t.hull && <Ship className="size-3 shrink-0 text-muted-foreground" />}
                  <span className="truncate">{t.name}</span>
                  {done && <Check className="ml-auto size-3.5 shrink-0 text-teal-300" />}
                  {qi >= 0 && <span className="ml-auto font-mono text-[10px] text-muted-foreground">#{qi + 1}</span>}
                </span>
                <span className="line-clamp-1 text-[10px] text-muted-foreground">{t.desc}</span>
                {!done && (
                  <span className="flex w-full items-center gap-2">
                    <CostLine cost={techCost(t.id)} state={state} />
                    <span className="ml-auto font-mono text-[10px] text-muted-foreground">{fmtTime(techTime(state, t.id))}</span>
                  </span>
                )}
                {qi === 0 && state.civ.paid && (
                  <span className="absolute bottom-0 left-0 h-0.5 bg-amber-300" style={{ width: `${state.civ.progress * 100}%` }} />
                )}
              </button>
            );
          })}
        </div>

        <div className="shrink-0 space-y-2" style={{ width: QUEUE_W }}>
          <p className="text-xs font-medium text-muted-foreground">Queue</p>
          {!q.length && <p className="text-xs text-muted-foreground">Nothing queued.</p>}
          {q.map((id, i) => {
            const blocked = i === 0 ? techBlocked(state, id) : null;
            return (
              <div key={id} className="space-y-1 rounded-md border px-2.5 py-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-muted-foreground">{i + 1}</span>
                  <span className="truncate font-medium">{TECH_MAP[id].name}</span>
                  <Button size="icon-xs" variant="ghost" className="ml-auto" aria-label="Remove" onClick={() => onUnqueue(id)}>
                    <X />
                  </Button>
                </div>
                {i === 0 && (
                  <>
                    <Progress value={state.civ.progress * 100} />
                    <p className="text-[11px] text-muted-foreground">
                      {blocked ?? `${fmtTime((1 - state.civ.progress) * techTime(state, id))} left`}
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- policies ----------

export const POLICY_PANEL_W = 300;

export function PolicyPanel({ at, state, onToggle }: { at: At; state: GameState; onToggle: (id: PolicyId) => void }) {
  const slots = policySlots(state);
  const active = state.civ.policies;
  const cd = state.civ.policyCd;
  return (
    <Card size="sm" className="absolute shadow-lg" style={{ left: at.left, top: at.top, width: POLICY_PANEL_W }}>
      <CardHeader>
        <CardTitle>Policies</CardTitle>
        <CardDescription>
          {slots ? `${active.length}/${slots} adopted` : "Research Civics to adopt policies."}
          {cd > 0 && ` · next in ${fmtTime(cd)}`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-1.5" data-no-pan>
        {POLICY_IDS.map((id) => {
          const on = active.includes(id);
          return (
            <Button
              key={id}
              variant={on ? "secondary" : "outline"}
              className={cn("h-auto w-full flex-col items-start gap-0.5 py-1.5 text-left whitespace-normal", on && "border border-emerald-400/50")}
              disabled={!on && (active.length >= slots || cd > 0)}
              onClick={() => onToggle(id)}
            >
              <span className="flex w-full items-center gap-1.5">
                {POLICIES[id].name}
                {on && <Check className="ml-auto size-3.5 text-emerald-300" />}
              </span>
              {POLICIES[id].effects.map(([text, good]) => (
                <span key={text} className={cn("text-xs font-normal", good ? "text-emerald-300" : "text-rose-300")}>
                  {good ? "+ " : "− "}
                  {text}
                </span>
              ))}
            </Button>
          );
        })}
      </CardContent>
    </Card>
  );
}
