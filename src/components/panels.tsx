"use client";

import { useState } from "react";
import { Crosshair, Flame, Lock, Minus, Plus, Radar, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  ITEM_MAP, ITEM_TIER, KILLS_TO_ADVANCE, LABS, SHIPS, SHIP_MAP, ZONES, itemLevel, itemValue, type ItemDef, type Slot,
} from "@/game/content";
import { fmt, labMult, labUnlocked, shipUnlocked, type GameState, type stats } from "@/game/engine";

type Stats = ReturnType<typeof stats>;
type At = { left: number; top: number };

export const PANEL_W = 300;

function Panel({ at, className, children }: { at: At; className?: string; children: React.ReactNode }) {
  return (
    <Card size="sm" className={cn("absolute shadow-lg", className)} style={{ left: at.left, top: at.top, width: PANEL_W }}>
      {children}
    </Card>
  );
}

function Bar({ value, className }: { value: number; className: string }) {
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

export function FleetPanel({ at, state, st, onZone }: {
  at: At;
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
    <Panel at={at}>
      <CardHeader>
        <CardTitle>Fleet</CardTitle>
        <CardDescription className="font-mono text-xs">
          atk {fmt(st.attack)}/s · hull {fmt(st.maxHull)} · regen {fmt(st.regen)}/s
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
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

        <div className="flex justify-between font-mono text-xs text-muted-foreground">
          <span>+{fmt(z.energy)} energy · +{fmt(z.matter)} matter</span>
          <span>{advancing ? `${f.kills[f.zone]}/${KILLS_TO_ADVANCE} to next` : `${f.kills[f.zone]} kills`}</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {/* unlocked sectors plus the next one */}
          {ZONES.slice(0, f.maxZone + 2).map((zone, i) => (
            <Button
              key={zone.name}
              size="xs"
              variant={i === f.zone ? "default" : "outline"}
              disabled={i > f.maxZone}
              onClick={() => onZone(i)}
              className="justify-start"
            >
              <span className="font-mono opacity-60">{i + 1}</span>
              {i > f.maxZone ? "???" : zone.name}
            </Button>
          ))}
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
/** rarity by the sector band that drops the item */
const TIER = [
  "border-zinc-500 text-zinc-300",
  "border-sky-400 text-sky-300",
  "border-violet-400 text-violet-300",
  "border-amber-300 text-amber-200",
];
const SQ = 44;
const DRAG_TYPE = "application/x-starward-item";

/** each stat gets its own corner and color; level sits in the opposite corner */
const STAT_BADGE: Record<ItemDef["stat"], { corner: string; opposite: string; color: string }> = {
  attack: { corner: "-top-1.5 -right-1.5", opposite: "bottom-0.5 left-1", color: "bg-rose-500 text-white" },
  hull: { corner: "-bottom-1.5 -right-1.5", opposite: "top-0.5 left-1", color: "bg-sky-500 text-white" },
  energy: { corner: "-top-1.5 -left-1.5", opposite: "bottom-0.5 right-1", color: "bg-amber-400 text-black" },
  matter: { corner: "-bottom-1.5 -left-1.5", opposite: "top-0.5 right-1", color: "bg-emerald-500 text-white" },
};

function ItemSquare({ id, level, onClick, draggable, className }: {
  id: string;
  level: number;
  onClick: () => void;
  draggable?: boolean;
  className?: string;
}) {
  const def = ITEM_MAP[id];
  const Icon = SLOT_ICON[def.slot];
  const badge = STAT_BADGE[def.stat];
  const value = itemValue(def, level);
  return (
    <button
      type="button"
      title={`${def.name} · Lv ${level} · ${statText(def, level)}`}
      onClick={onClick}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, id);
        e.dataTransfer.setData(`${DRAG_TYPE}-${def.slot}`, "");
      }}
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-md border-2 bg-card transition-colors hover:bg-muted",
        TIER[ITEM_TIER[id]] ?? TIER[0],
        className,
      )}
      style={{ width: SQ, height: SQ }}
    >
      <Icon className="size-6" strokeWidth={1.75} />
      <span className={cn("absolute font-mono text-[8px] leading-none text-muted-foreground", badge.opposite)}>{level}</span>
      <span
        className={cn(
          "absolute z-10 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[8px] leading-none font-semibold shadow-sm",
          badge.corner,
          badge.color,
        )}
      >
        {fmt(value)}
        {def.stat === "energy" || def.stat === "matter" ? "%" : ""}
      </span>
    </button>
  );
}

export function GearPanel({ at, state, onEquip, onUnequip, onShip, onAuto }: {
  at: At;
  state: GameState;
  onEquip: (id: string, index?: number) => void;
  onUnequip: (index: number) => void;
  onShip: (id: string) => void;
  onAuto: () => void;
}) {
  const ship = SHIP_MAP[state.ship];
  const stored = Object.keys(state.items).filter((id) => !state.equipped.includes(id));
  const [over, setOver] = useState<number | null>(null);
  return (
    <Panel at={at}>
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
        <div className="relative overflow-hidden rounded-lg border bg-background/60" style={{ width: 276, height: 170 }}>
          <svg className="absolute inset-0" width={276} height={170} viewBox="0 0 276 170">
            <defs>
              <radialGradient id="thrust">
                <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx={18} cy={85} rx={22} ry={14} fill="url(#thrust)" />
            <path d={ship.outline} fill="var(--card)" stroke="var(--muted-foreground)" strokeOpacity={0.5} strokeWidth={1.5} strokeLinejoin="round" />
          </svg>
          {ship.slots.map((slot, i) => {
            const id = state.equipped[i];
            const Icon = SLOT_ICON[slot.type];
            const pos = { left: slot.x - SQ / 2, top: slot.y - SQ / 2 };
            const dropProps = {
              onDragOver: (e: React.DragEvent) => {
                if (!e.dataTransfer.types.includes(`${DRAG_TYPE}-${slot.type}`)) return;
                e.preventDefault();
                setOver(i);
              },
              onDragLeave: () => setOver((o) => (o === i ? null : o)),
              onDrop: (e: React.DragEvent) => {
                setOver(null);
                const dropped = e.dataTransfer.getData(DRAG_TYPE);
                if (dropped) onEquip(dropped, i);
              },
            };
            return (
              <div key={i} className={cn("absolute rounded-md", over === i && "ring-2 ring-ring")} style={pos} {...dropProps}>
                {id ? (
                  <ItemSquare id={id} level={itemLevel(state.items[id])} onClick={() => onUnequip(i)} draggable />
                ) : (
                  <div
                    title={`Empty ${slot.type} slot`}
                    className="flex items-center justify-center rounded-md border-2 border-dashed border-muted-foreground/40 bg-background/70 text-muted-foreground/60"
                    style={{ width: SQ, height: SQ }}
                  >
                    <Icon className="size-6" strokeWidth={1.75} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Stored · click or drag onto a slot</span>
            <span className="font-mono">{stored.length}</span>
          </div>
          {stored.length ? (
            <div className="grid max-h-[124px] grid-cols-5 gap-3 overflow-y-auto p-2" data-scroll>
              {stored.map((id) => (
                <ItemSquare key={id} id={id} level={itemLevel(state.items[id])} onClick={() => onEquip(id)} draggable />
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Gear drops from sectors. Duplicates level it up.</p>
          )}
        </div>
      </CardContent>
    </Panel>
  );
}
