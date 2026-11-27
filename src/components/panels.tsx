"use client";

import { Minus, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { ITEM_MAP, KILLS_TO_ADVANCE, LABS, SLOTS, ZONES, itemLevel, itemValue, type ItemDef } from "@/game/content";
import { fmt, labMult, labUnlocked, type GameState, type stats } from "@/game/engine";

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

export function GearPanel({ at, state, onEquip }: { at: At; state: GameState; onEquip: (id: string) => void }) {
  const owned = Object.keys(state.items).filter((id) => !Object.values(state.equipped).includes(id));
  return (
    <Panel at={at}>
      <CardHeader>
        <CardTitle>Gear</CardTitle>
        <CardDescription>Drops from sectors. Duplicates level it up.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-1.5">
          {SLOTS.map((slot) => {
            const id = state.equipped[slot];
            const def = id ? ITEM_MAP[id] : null;
            return (
              <div key={slot} className="rounded-lg border p-2">
                <div className="text-[10px] tracking-wide text-muted-foreground uppercase">{slot}</div>
                {def ? (
                  <>
                    <div className="truncate text-xs font-medium">{def.name} <span className="font-mono text-muted-foreground">Lv{itemLevel(state.items[def.id])}</span></div>
                    <div className="font-mono text-[10px] text-muted-foreground">{statText(def, itemLevel(state.items[def.id]))}</div>
                  </>
                ) : (
                  <div className="text-xs text-muted-foreground">Empty</div>
                )}
              </div>
            );
          })}
        </div>
        {owned.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Stored · click to equip</div>
            <div className="flex flex-wrap gap-1.5">
              {owned.map((id) => (
                <Button key={id} size="xs" variant="outline" onClick={() => onEquip(id)} title={statText(ITEM_MAP[id], itemLevel(state.items[id]))}>
                  {ITEM_MAP[id].name} <span className="font-mono opacity-60">Lv{itemLevel(state.items[id])}</span>
                </Button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Panel>
  );
}
