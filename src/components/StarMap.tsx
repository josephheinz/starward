"use client";

import { useState } from "react";
import { FlaskConical, Home, Lock, Pickaxe, Plus, Radar, Rocket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { BUILDINGS, BUILDING_IDS, COLONY_TRAVEL_S, MAP_H, MAP_W, SYS_TYPES, type BuildingId } from "@/game/galaxy";
import {
  buildCost, buildTime, canBuild, canColonize, canScan, colonyCost, fmt, galaxy, inFlight, isFrontier, scanCost,
  slotCount, sysState, type GameState, type stats,
} from "@/game/engine";

type Stats = ReturnType<typeof stats>;
type At = { left: number; top: number };

export const STAR_MAP_W = MAP_W + 340 + 24;
export const STAR_MAP_H = MAP_H + 110;

const BUILDING_ICON: Record<BuildingId, typeof Pickaxe> = { mine: Pickaxe, lab: FlaskConical, habitat: Home };
const CIV = "#34d399";

export function StarMap({ at, state, st, onScan, onColonize, onBuild }: {
  at: At;
  state: GameState;
  st: Stats;
  onScan: (id: number) => void;
  onColonize: (id: number) => void;
  onBuild: (sys: number, slot: number, id: BuildingId) => void;
}) {
  const g = galaxy(state);
  const [selected, setSelected] = useState<number>(g.home);
  const civ = st.civ;

  // fog: you see your colonies, what you've scanned, and anything one jump from a colony
  const visible = (id: number) => {
    const ss = sysState(state, id);
    return ss.owned || ss.scanned || isFrontier(state, id);
  };

  return (
    <Card size="sm" className="absolute shadow-lg" style={{ left: at.left, top: at.top, width: STAR_MAP_W }}>
      <CardHeader>
        <CardTitle>Star Map</CardTitle>
        <CardDescription className="flex flex-wrap gap-x-4 font-mono text-xs">
          <span><span className="text-orange-300">{fmt(state.alloys)}</span> alloys +{fmt(civ.alloysPerSec)}/s</span>
          <span><span className="text-teal-300">{fmt(state.data)}</span> data +{fmt(civ.dataPerSec)}/s</span>
          <span>{civ.colonies} colonies</span>
          <span>×{civ.bonus.toFixed(2)} energy and matter</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex gap-6">
        {/* the map */}
        <div
          className="relative shrink-0 overflow-hidden rounded-lg border"
          style={{
            width: MAP_W,
            height: MAP_H,
            background:
              "radial-gradient(ellipse at 30% 40%, rgb(124 58 237 / 0.12), transparent 55%), radial-gradient(ellipse at 75% 70%, rgb(14 165 233 / 0.1), transparent 50%), rgb(5 6 12 / 0.6)",
          }}
        >
          <svg className="absolute inset-0" width={MAP_W} height={MAP_H}>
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
            return (
              <button
                key={x.id}
                type="button"
                onClick={() => setSelected(x.id)}
                className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={{ left: x.x, top: x.y }}
              >
                <span
                  className={cn(
                    "block rounded-full border-2 transition-transform group-hover:scale-110",
                    selected === x.id && "ring-2 ring-white ring-offset-2 ring-offset-transparent",
                  )}
                  style={{
                    width: size,
                    height: size,
                    background: known ? t.color : "transparent",
                    borderColor: ss.owned ? CIV : known ? "transparent" : "var(--muted-foreground)",
                    borderStyle: known ? "solid" : "dashed",
                    boxShadow: known ? `0 0 14px -2px ${t.color}` : undefined,
                  }}
                />
                <span
                  className={cn(
                    "pointer-events-none absolute top-full mt-1 text-[10px] whitespace-nowrap",
                    ss.owned ? "text-emerald-300" : "text-muted-foreground",
                  )}
                >
                  {known ? x.name : "?"}
                </span>
              </button>
            );
          })}
        </div>

        {/* selected system */}
        <div className="w-[300px] shrink-0 space-y-3" data-no-pan>
          <SystemDetail
            state={state}
            id={selected}
            onScan={onScan}
            onColonize={onColonize}
            onBuild={onBuild}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function SystemDetail({ state, id, onScan, onColonize, onBuild }: {
  state: GameState;
  id: number;
  onScan: (id: number) => void;
  onColonize: (id: number) => void;
  onBuild: (sys: number, slot: number, id: BuildingId) => void;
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
        <p className="text-sm text-muted-foreground">One jump from your territory. Scan to reveal it.</p>
        <Button className="w-full" disabled={!canScan(state, id)} onClick={() => onScan(id)}>
          <Radar /> Scan · {fmt(scanCost(state))} data
        </Button>
      </div>
    );
  }

  const slots = slotCount(state, id);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="size-3 rounded-full" style={{ background: t.color }} />
        <h3 className="font-medium">{x.name}</h3>
        <Badge variant="secondary" className="ml-auto">{ss.owned ? (id === galaxy(state).home ? "Home" : "Colony") : t.name}</Badge>
      </div>
      <div className="grid grid-cols-3 gap-2 font-mono text-xs text-muted-foreground">
        <span>alloys ×{t.alloy}</span>
        <span>data ×{t.data}</span>
        <span>{slots} slots</span>
      </div>

      {!ss.owned ? (
        flight ? (
          <div className="space-y-1.5">
            <p className="text-sm">Colony ship en route · {Math.ceil((1 - flight.progress) * COLONY_TRAVEL_S)}s</p>
            <Progress value={flight.progress * 100} />
          </div>
        ) : (
          <Button className="w-full" disabled={!canColonize(state, id)} onClick={() => onColonize(id)}>
            <Rocket /> Colonize · {fmt(colonyCost(state))} alloys
          </Button>
        )
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: slots }, (_, i) => {
              const b = ss.buildings?.[i];
              const building = ss.build?.slot === i ? ss.build : null;
              const Icon = b ? BUILDING_ICON[b] : building ? BUILDING_ICON[building.id] : Plus;
              return (
                <button
                  key={i}
                  type="button"
                  title={b ? `${BUILDINGS[b].name}: ${BUILDINGS[b].desc}` : building ? `Building ${BUILDINGS[building.id].name}` : "Empty slot"}
                  disabled={!!b || !!building || !!ss.build}
                  onClick={() => setPicking(picking === i ? null : i)}
                  className={cn(
                    "relative flex size-11 items-center justify-center overflow-hidden rounded-md border-2",
                    b ? "border-emerald-400 bg-card text-emerald-300" : "border-dashed border-muted-foreground/40 text-muted-foreground",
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
              Building {BUILDINGS[ss.build.id].name} · {Math.ceil((1 - ss.build.progress) * buildTime(state, ss.build.id))}s
            </p>
          )}
          {picking !== null && !ss.build && !ss.buildings?.[picking] && (
            <div className="space-y-1.5">
              {BUILDING_IDS.map((bid) => {
                const Icon = BUILDING_ICON[bid];
                return (
                  <Button
                    key={bid}
                    variant="outline"
                    className="h-auto w-full justify-start py-1.5"
                    disabled={!canBuild(state, id, picking, bid)}
                    onClick={() => {
                      onBuild(id, picking, bid);
                      setPicking(null);
                    }}
                  >
                    <Icon />
                    <span className="flex flex-col items-start text-left">
                      <span>{BUILDINGS[bid].name}</span>
                      <span className="text-xs font-normal text-muted-foreground">{BUILDINGS[bid].desc}</span>
                    </span>
                    <span className="ml-auto font-mono text-xs">
                      {fmt(buildCost(state, bid))} · {Math.round(buildTime(state, bid))}s
                    </span>
                  </Button>
                );
              })}
            </div>
          )}
          {picking === null && !ss.build && (
            <p className="text-xs text-muted-foreground">Click an empty slot to build. One construction at a time per colony.</p>
          )}
        </>
      )}
      {!ss.owned && !isFrontier(state, id) && !inFlight(state, id) && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3" /> Colonize a neighbouring system first.
        </p>
      )}
    </div>
  );
}
