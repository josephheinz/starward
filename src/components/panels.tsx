"use client";

import { useState } from "react";
import {
  CircleDashed, Cloud, CloudLightning, Disc3, FlipHorizontal2, Hourglass, Mountain, Orbit, Satellite, Snowflake, Sparkle, Sparkles, Sunset, Waves,
} from "lucide-react";
import { ArrowRight, CircleDot, Crosshair, Flame, Hammer, Lock, Minus, Plus, Radar, Shield, Skull, Wrench, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  ITEM_MAP, KILLS_TO_ADVANCE, LABS, SHIPS, SHIP_H, SHIP_MAP, SHIP_W, ZONES, itemKey, itemValue, parseKey,
  type ItemDef, type Slot,
} from "@/game/content";
import { canForge, fmt, itemCap, labMult, labUnlocked, shipUnlocked, type GameState, type stats } from "@/game/engine";

type Stats = ReturnType<typeof stats>;
type At = { left: number; top: number };

export const PANEL_W = 300;
/** the gear panel is wide enough for the ship view */
export const GEAR_W = SHIP_W + 34;

/** a card on the canvas: absolutely placed when `at` is given, otherwise it flows in its container */
export function Panel({ at, className, width = PANEL_W, children }: { at?: At; className?: string; width?: number; children: React.ReactNode }) {
  return (
    <Card
      size="sm"
      className={cn("shadow-lg", at && "absolute", className)}
      style={{ ...(at && { left: at.left, top: at.top }), width }}
    >
      {children}
    </Card>
  );
}

export function Bar({ value, className }: { value: number; className: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full transition-[width] duration-100", className)} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function ResearchPanel({ at, state, st, onAlloc }: {
  at: At;
  state: GameState;
  st: Stats;
  onAlloc: (id: string, delta: number) => void;
}) {
  return (
    <Panel at={at}>
      <CardHeader>
        <CardTitle>Research</CardTitle>
        <CardDescription>Assign power to projects. Each level is permanent until Supernova.</CardDescription>
        <CardAction>
          <Badge variant="secondary" className="font-mono">⚡ {st.powerUsed}/{st.power}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        {LABS.filter((def) => labUnlocked(state, def.id)).map((def) => {
          const lab = state.labs[def.id];
          return (
            <div key={def.id} className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">{def.name}</span>
                <span className="font-mono text-xs text-muted-foreground">Lv {lab.level}</span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">×{labMult(state, def.id).toFixed(2)} {def.desc}</span>
              </div>
              <div className="flex items-center gap-2">
                <Progress value={lab.progress * 100} className="flex-1" />
                <Button variant="outline" size="icon-xs" aria-label={`Less power to ${def.name}`} onClick={(e) => onAlloc(def.id, e.shiftKey ? -Infinity : -1)}>
                  <Minus />
                </Button>
                <span className="w-5 text-center font-mono text-xs">{lab.alloc}</span>
                <Button variant="outline" size="icon-xs" aria-label={`More power to ${def.name}`} onClick={(e) => onAlloc(def.id, e.shiftKey ? Infinity : 1)}>
                  <Plus />
                </Button>
              </div>
            </div>
          );
        })}
        <p className="text-xs text-muted-foreground">Shift-click to move all power.</p>
      </CardContent>
    </Panel>
  );
}

const SECTOR = 96;
export const FLEET_W = 3 * SECTOR + 2 * 8 + 32 + 10;
/** one icon and color per sector, in order */
const ZONE_ICON: [typeof Lock, string][] = [
  [Mountain, "#d6a77a"], [Snowflake, "#a5f3fc"], [Cloud, "#c4b5fd"], [Skull, "#fca5a5"],
  [Satellite, "#cbd5e1"], [CloudLightning, "#7dd3fc"], [CircleDashed, "#a78bfa"], [Disc3, "#e879f9"],
  [Sparkles, "#fde68a"], [Waves, "#5eead4"], [Sparkle, "#f1f5f9"], [Orbit, "#fdba74"],
  [Flame, "#fb923c"], [FlipHorizontal2, "#93c5fd"], [Sunset, "#fda4af"], [Hourglass, "#fcd34d"],
];

function StatCell({ icon: Icon, color, value, label }: { icon: typeof Shield; color: string; value: string; label: string }) {
  return (
    <div className="rounded-md border bg-muted/30 px-2 py-1.5" title={`${value} ${label}`}>
      <p className="font-mono text-[13px] font-medium whitespace-nowrap">{value}</p>
      <p className="mt-0.5 flex items-center gap-1 text-[10px] whitespace-nowrap text-muted-foreground">
        <Icon className={cn("size-3 shrink-0", color)} />
        {label}
      </p>
    </div>
  );
}

export function FleetPanel({ at, state, st, onZone }: {
  at?: At;
  state: GameState;
  st: Stats;
  onZone: (zone: number) => void;
}) {
  const f = state.fleet;
  const z = ZONES[f.zone];
  const hull = f.hull < 0 ? st.maxHull : f.hull;
  const advancing = f.zone === f.maxZone && f.zone < ZONES.length - 1;
  const drop = state.lastDrop;
  return (
    <Panel at={at} width={FLEET_W}>
      <CardHeader>
        <CardTitle>Fleet</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-1.5">
          <StatCell icon={Crosshair} color="text-rose-400" value={fmt(st.attack)} label="attack/s" />
          <StatCell icon={Shield} color="text-sky-400" value={fmt(st.maxHull)} label="hull" />
          <StatCell icon={Wrench} color="text-emerald-400" value={fmt(st.regen)} label="regen/s" />
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="font-medium">{z.enemy}</span>
            <span className="font-mono text-xs text-muted-foreground">{fmt(Math.max(0, f.enemyHp))}/{fmt(z.hp)}</span>
          </div>
          <Bar value={f.enemyHp / z.hp} className="bg-rose-400" />
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{f.downFor > 0 ? `Repairing… ${Math.ceil(f.downFor)}s` : "Your hull"}</span>
            <span className="font-mono text-xs text-muted-foreground">{fmt(hull)}/{fmt(st.maxHull)}</span>
          </div>
          <Bar value={hull / st.maxHull} className="bg-sky-400" />
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <StatCell icon={Zap} color="text-amber-300" value={`+${fmt(z.energy)}`} label="energy/kill" />
          <StatCell icon={CircleDot} color="text-sky-400" value={`+${fmt(z.matter)}`} label="matter/kill" />
          <StatCell
            icon={Skull}
            color="text-muted-foreground"
            value={advancing ? `${f.kills[f.zone]}/${KILLS_TO_ADVANCE}` : `${f.kills[f.zone]}`}
            label={advancing ? "to next sector" : "kills"}
          />
        </div>

        {/* unlocked sectors plus the next one; scrolls past 3 rows */}
        <div
          className="thin-scroll grid gap-2 overflow-x-hidden overflow-y-auto pr-1"
          style={{ gridTemplateColumns: `repeat(3, ${SECTOR}px)`, maxHeight: 3 * SECTOR + 2 * 8 }}
          data-no-pan
          data-scroll
        >
          {ZONES.slice(0, f.maxZone + 2).map((zone, i) => {
            const locked = i > f.maxZone;
            const [Icon, color] = locked ? [Lock, undefined] : ZONE_ICON[i % ZONE_ICON.length];
            return (
              <button
                key={zone.name}
                type="button"
                disabled={locked}
                onClick={() => onZone(i)}
                title={locked ? "Beat the previous sector" : `${zone.name}: ${zone.enemy}`}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1.5 rounded-lg border bg-card px-1.5 text-center transition-colors enabled:hover:bg-muted",
                  i === f.zone && "border-foreground/70 bg-muted ring-2 ring-foreground/30",
                  locked && "border-dashed text-muted-foreground",
                )}
                style={{ width: SECTOR, height: SECTOR }}
              >
                <span className="absolute top-1.5 left-2 font-mono text-[10px] opacity-60">{i + 1}</span>
                <Icon className="size-7" strokeWidth={1.5} style={{ color }} />
                <span className="text-[11px] leading-tight font-medium">{locked ? "???" : zone.name}</span>
              </button>
            );
          })}
        </div>

        {drop && (
          <p className="text-xs">
            Found <span className="font-medium text-amber-300">{ITEM_MAP[drop.id].name}</span>
            {` · Lv ${drop.level}`}
          </p>
        )}
      </CardContent>
    </Panel>
  );
}

const statText = (def: ItemDef, level: number) => {
  const v = itemValue(def, level);
  return def.stat === "attack" || def.stat === "hull" ? `+${fmt(v)} ${def.stat}` : `+${fmt(v)}% ${def.stat}`;
};

const SLOT_ICON: Record<Slot, typeof Crosshair> = { weapon: Crosshair, hull: Shield, engine: Flame, scanner: Radar };
/** border color by item level: one per level to 5, then one per Stellar Forge step (2 levels); top tiers get a second border */
const LEVEL_BORDER = [
  "border-zinc-500 text-zinc-300", // 1
  "border-emerald-400 text-emerald-300", // 2
  "border-sky-400 text-sky-300", // 3
  "border-violet-400 text-violet-300", // 4
  "border-amber-300 text-amber-200", // 5
  "border-orange-500 text-orange-300", // 6-7
  "border-rose-500 text-rose-300", // 8-9
  "border-fuchsia-400 text-fuchsia-300", // 10-11
  "border-cyan-300 text-cyan-200 outline-solid outline-4 outline-offset-0 outline-cyan-300/30", // 12-13
  "border-white text-white outline-solid outline-4 outline-offset-0 outline-white/30", // 14-15
];
const borderFor = (level: number) => LEVEL_BORDER[level <= 5 ? level - 1 : Math.min(9, 5 + Math.floor((level - 6) / 2))];

/** each stat gets its own corner and color; a stack count sits in the opposite corner */
const STAT_BADGE: Record<ItemDef["stat"], { corner: string; opposite: string; color: string }> = {
  attack: { corner: "-top-1.5 -right-1.5", opposite: "bottom-0.5 left-1", color: "bg-rose-500 text-white" },
  hull: { corner: "-bottom-1.5 -right-1.5", opposite: "top-0.5 left-1", color: "bg-sky-500 text-white" },
  energy: { corner: "-top-1.5 -left-1.5", opposite: "bottom-0.5 right-1", color: "bg-amber-400 text-black" },
  matter: { corner: "-bottom-1.5 -left-1.5", opposite: "top-0.5 right-1", color: "bg-emerald-500 text-white" },
};
const SQ = 44;
const DRAG_TYPE = "application/x-starward-item";

function ItemSquare({ itemKey: key, count, onClick, draggable = true, ghost, hint }: {
  itemKey: string;
  count?: number;
  onClick?: () => void;
  draggable?: boolean;
  ghost?: boolean;
  /** what clicking does, shown in the tooltip */
  hint?: string;
}) {
  const { def, level } = parseKey(key);
  const Icon = SLOT_ICON[def.slot];
  const badge = STAT_BADGE[def.stat];
  return (
    <Tooltip>
      <TooltipTrigger
        render={<ItemButton />}
        delay={80}
        closeDelay={0}
        onClick={onClick}
        draggable={draggable}
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_TYPE, key);
          e.dataTransfer.setData(`${DRAG_TYPE}-${def.slot}`, "");
        }}
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-md border-2 bg-card transition-colors hover:bg-muted",
          borderFor(level),
          ghost && "opacity-50",
        )}
        style={{ width: SQ, height: SQ }}
      >
        <Icon className="size-6" strokeWidth={1.75} />
        {count !== undefined && count > 1 && (
          <span className={cn("absolute font-mono text-[9px] leading-none text-muted-foreground", badge.opposite)}>×{count}</span>
        )}
        <span
          className={cn(
            "absolute z-10 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[8px] leading-none font-semibold shadow-sm",
            badge.corner,
            badge.color,
          )}
        >
          {fmt(itemValue(def, level))}
          {def.stat === "energy" || def.stat === "matter" ? "%" : ""}
        </span>
      </TooltipTrigger>
      <TooltipContent className="flex-col items-start gap-1">
        <span className={cn("text-sm font-medium", borderFor(level))}>{def.name}</span>
        <span className="text-muted-foreground capitalize">
          Level {level} {def.slot}
          {count !== undefined && count > 1 && ` · ×${count} stored`}
        </span>
        <span className="font-mono">{statText(def, level)}</span>
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </TooltipContent>
    </Tooltip>
  );
}

/** plain button the tooltip trigger renders into */
const ItemButton = (props: React.ComponentProps<"button">) => <button type="button" {...props} />;

function EmptySquare({ icon: Icon, label, highlight }: { icon: typeof Crosshair; label: string; highlight?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger
        delay={80}
        closeDelay={0}
        render={<div />}
        className={cn(
          "flex items-center justify-center rounded-md border-2 border-dashed border-muted-foreground/40 bg-background/70 text-muted-foreground/60",
          highlight && "border-ring text-foreground",
        )}
        style={{ width: SQ, height: SQ }}
      >
        <Icon className="size-6" strokeWidth={1.75} />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** stored stacks, sorted by slot, item and level */
const storedKeys = (state: GameState) =>
  Object.keys(state.inv)
    .filter((k) => state.inv[k] > 0)
    .sort((a, b) => {
      const pa = parseKey(a), pb = parseKey(b);
      return pa.def.slot.localeCompare(pb.def.slot) || pa.def.name.localeCompare(pb.def.name) || pb.level - pa.level;
    });

export function GearPanel({ at, state, onEquip, onUnequip, onShip, onAuto }: {
  at?: At;
  state: GameState;
  onEquip: (key: string, index?: number) => void;
  onUnequip: (index: number) => void;
  onShip: (id: string) => void;
  onAuto: () => void;
}) {
  const ship = SHIP_MAP[state.ship];
  const stored = storedKeys(state);
  const [over, setOver] = useState<number | null>(null);
  return (
    <Panel at={at} width={GEAR_W}>
      <CardHeader>
        <CardTitle>{ship.name}</CardTitle>
        <CardDescription>{ship.desc}</CardDescription>
        <CardAction>
          <Button size="xs" variant="outline" onClick={onAuto} disabled={!stored.length}>
            Best fit
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3" data-no-pan>
        <div className="flex flex-wrap gap-1">
          {SHIPS.map((sh) => {
            const open = shipUnlocked(state, sh.id);
            return (
              <Button
                key={sh.id}
                size="xs"
                variant={sh.id === state.ship ? "default" : "outline"}
                disabled={!open}
                title={open ? sh.desc : `Reach sector ${sh.unlockZone + 1}`}
                onClick={() => onShip(sh.id)}
              >
                {!open && <Lock />}
                {sh.name}
              </Button>
            );
          })}
        </div>

        {/* ship view: hull drawing with a square per slot */}
        <div className="relative overflow-hidden rounded-lg border bg-background/60" style={{ width: SHIP_W, height: SHIP_H }}>
          <svg className="absolute inset-0" width={SHIP_W} height={SHIP_H} viewBox={`0 0 ${SHIP_W} ${SHIP_H}`}>
            <defs>
              <radialGradient id="thrust">
                <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
              </radialGradient>
            </defs>
            {ship.engines.map((e, i) => (
              <ellipse key={i} cx={e.x - 26} cy={e.y} rx={30} ry={11} fill="url(#thrust)" />
            ))}
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/ships/${ship.id}.svg`} alt="" className="pointer-events-none absolute inset-0" width={SHIP_W} height={SHIP_H} draggable={false} />
          {ship.slots.map((slot, i) => {
            const key = state.equipped[i];
            return (
              <div
                key={i}
                className={cn("absolute rounded-md", over === i && "ring-2 ring-ring")}
                style={{ left: slot.x - SQ / 2, top: slot.y - SQ / 2 }}
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes(`${DRAG_TYPE}-${slot.type}`)) return;
                  e.preventDefault();
                  setOver(i);
                }}
                onDragLeave={() => setOver((o) => (o === i ? null : o))}
                onDrop={(e) => {
                  setOver(null);
                  const dropped = e.dataTransfer.getData(DRAG_TYPE);
                  if (dropped) onEquip(dropped, i);
                }}
              >
                {key ? (
                  <ItemSquare itemKey={key} onClick={() => onUnequip(i)} draggable={false} hint="Click to unequip" />
                ) : (
                  <EmptySquare icon={SLOT_ICON[slot.type]} label={`Empty ${slot.type} slot`} />
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Stored · click to equip, drag to a slot or the forge</span>
            <span className="font-mono">{stored.reduce((a, k) => a + state.inv[k], 0)}</span>
          </div>
          {stored.length ? (
            <div className="thin-scroll grid max-h-[172px] grid-cols-8 gap-x-2 gap-y-3 overflow-x-hidden overflow-y-auto p-2" data-scroll>
              {stored.map((key) => (
                <ItemSquare key={key} itemKey={key} count={state.inv[key]} onClick={() => onEquip(key)} hint="Click to equip, or drag to the forge" />
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Gear drops from sectors.</p>
          )}
        </div>
      </CardContent>
    </Panel>
  );
}

export function ForgePanel({ at, state, onForge, onForgeAll }: {
  at?: At;
  state: GameState;
  onForge: (key: string, times: number) => void;
  onForgeAll: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const count = picked ? state.inv[picked] ?? 0 : 0;
  const { id, level } = picked ? parseKey(picked) : { id: "", level: 0 };
  const ready = picked ? canForge(state, picked) : false;
  const anyPairs = Object.keys(state.inv).some((k) => canForge(state, k));
  const cap = itemCap(state);
  return (
    <Panel at={at}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Hammer className="size-4" /> Forge
        </CardTitle>
        <CardDescription>Two of the same item and level make one a level higher. Level cap {cap}.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3" data-no-pan>
        <div
          className={cn("flex items-center justify-center gap-3 rounded-lg border bg-background/60 py-4", over && "ring-2 ring-ring")}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            setOver(false);
            const dropped = e.dataTransfer.getData(DRAG_TYPE);
            if (dropped) setPicked(dropped);
          }}
        >
          {[0, 1].map((n) =>
            picked && count > n ? (
              <ItemSquare key={n} itemKey={picked} onClick={() => setPicked(null)} draggable={false} />
            ) : (
              <EmptySquare key={n} icon={Plus} label={picked ? "Need another of the same item and level" : "Drag an item here"} highlight={over} />
            ),
          )}
          <ArrowRight className="size-4 text-muted-foreground" />
          {picked && level < cap ? (
            <ItemSquare itemKey={itemKey(id, level + 1)} draggable={false} ghost={!ready} />
          ) : (
            <EmptySquare icon={Hammer} label="Result" />
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {!picked
            ? "Drag a stored item here."
            : level >= cap
              ? `${ITEM_MAP[id].name} is at the level cap (${cap}). Stellar Forge raises it.`
              : count >= 2
                ? `${count} × ${ITEM_MAP[id].name} Lv ${level} → up to ${Math.floor(count / 2)} at Lv ${level + 1}`
                : `Need 2 × ${ITEM_MAP[id].name} Lv ${level} (have ${count}).`}
        </p>
        <div className="flex gap-2">
          <Button size="sm" className="flex-1" disabled={!ready} onClick={() => picked && onForge(picked, 1)}>
            Forge
          </Button>
          <Button size="sm" variant="outline" disabled={!ready} onClick={() => picked && onForge(picked, Infinity)}>
            Forge stack
          </Button>
          <Button size="sm" variant="outline" disabled={!anyPairs} onClick={onForgeAll} title="Forge every pair in storage, cascading upward">
            Forge all
          </Button>
        </div>
      </CardContent>
    </Panel>
  );
}
