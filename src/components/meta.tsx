"use client";

import { Check, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Rich } from "./rich";
import { NODE_MAP } from "@/game/nodes";
import type { ChallengeId } from "@/game/challenges";
import { CHALLENGES, CHALLENGE_GOAL, challengeProgress, fmt, autoOwned, type GameState } from "@/game/engine";

export const META_W = 300;
type Auto = GameState["auto"];
const THRESHOLDS = [0.25, 0.5, 1, 2];

function Toggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2 text-left text-sm">
      <span
        className={cn(
          "relative h-4 w-7 shrink-0 rounded-full border transition-colors",
          on ? "border-emerald-400/60 bg-emerald-400/30" : "bg-muted",
        )}
      >
        <span className={cn("absolute top-0.5 size-2.5 rounded-full bg-foreground transition-all", on ? "left-3.5" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

function Threshold({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1 pl-9">
      {THRESHOLDS.map((t) => (
        <Button key={t} size="xs" variant={t === value ? "secondary" : "ghost"} className="px-1.5 font-mono" onClick={() => onChange(t)}>
          {t}×
        </Button>
      ))}
    </div>
  );
}

export function AutomationPanel({ state, onSet }: { state: GameState; onSet: (patch: Partial<Auto>) => void }) {
  const a = state.auto;
  const has = (id: string) => autoOwned(state, id);
  return (
    <Card size="sm" className="shadow-lg" style={{ width: META_W }}>
      <CardHeader>
        <CardTitle>Automation</CardTitle>
        <CardDescription>Runs once a second. Prestige fires when the gain reaches the share of your total you pick.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2.5" data-no-pan>
        {has("autobuy") && <Toggle on={a.buy} label="Buy normal upgrades" onClick={() => onSet({ buy: !a.buy })} />}
        {has("autodark") && <Toggle on={a.dark} label="Buy dark matter upgrades" onClick={() => onSet({ dark: !a.dark })} />}
        {has("autoentropy") && <Toggle on={a.entropy} label="Buy entropy upgrades" onClick={() => onSet({ entropy: !a.entropy })} />}
        {has("autolab") && <Toggle on={a.lab} label="Assign research power" onClick={() => onSet({ lab: !a.lab })} />}
        {has("autoforge") && <Toggle on={a.forge} label="Forge and fit gear" onClick={() => onSet({ forge: !a.forge })} />}
        {has("autonova") && (
          <div className="space-y-1">
            <Toggle on={a.nova} label={`Supernova at ${a.novaAt}× total dark matter`} onClick={() => onSet({ nova: !a.nova })} />
            <Threshold value={a.novaAt} onChange={(v) => onSet({ novaAt: v })} />
          </div>
        )}
        {has("autohole") && (
          <div className="space-y-1">
            <Toggle on={a.hole} label={`Black Hole at ${a.holeAt}× total entropy`} onClick={() => onSet({ hole: !a.hole })} />
            <Threshold value={a.holeAt} onChange={(v) => onSet({ holeAt: v })} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ChallengePanel({ state, onStart, onAbandon }: {
  state: GameState;
  onStart: (id: ChallengeId) => void;
  onAbandon: () => void;
}) {
  const active = state.challenge;
  return (
    <Card size="sm" className="shadow-lg" style={{ width: META_W }}>
      <CardHeader>
        <CardTitle>Challenges</CardTitle>
        <CardDescription>
          Restart the run with prestige bonuses off. Earn {fmt(CHALLENGE_GOAL)} energy to clear it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2" data-no-pan>
        {CHALLENGES.map((c) => {
          const done = state.challengesDone.includes(c.id);
          const on = active === c.id;
          return (
            <div key={c.id} className={cn("space-y-1.5 rounded-lg border p-2.5", on && "border-amber-300/60", done && "border-emerald-400/40")}>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{c.name}</span>
                {done && <Check className="size-3.5 text-emerald-300" />}
                <span className="ml-auto">
                  {on ? (
                    <Button size="xs" variant="ghost" onClick={onAbandon}>
                      <X /> Abandon
                    </Button>
                  ) : (
                    <Button size="xs" variant="outline" disabled={!!active} onClick={() => onStart(c.id)}>
                      <Play /> {done ? "Replay" : "Start"}
                    </Button>
                  )}
                </span>
              </div>
              <p className="text-xs text-rose-300">− {c.desc}</p>
              <p className="text-xs text-emerald-300">+ Unlocks {NODE_MAP[c.reward].name}: <Rich>{NODE_MAP[c.reward].desc}</Rich></p>
              {on && (
                <div className="space-y-1 pt-1">
                  <Progress value={challengeProgress(state) * 100} />
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {fmt(state.runEnergy)} / {fmt(CHALLENGE_GOAL)} energy
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
