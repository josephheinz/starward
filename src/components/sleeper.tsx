"use client";

import { useState } from "react";
import { Eye, Lock, Minus, Plus, Skull } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { fmt, lv, tithe, type GameState } from "@/game/engine";
import {
  CURSES, EFFECT_TEXT, ITEM_DEFS, ITEM_MAX, ITEMS, KILLS_TO_OPEN, RECORDS, RITES, SIGILS, SIGIL_IDS, SLOTS, SLOT_NAME, STAT_NAME, TIER_NAME,
  TITANS, WATCHERS_MAX, ZONES_S, acolytes, anointCost, assigned, canRitual, choirOpen, dreadTier, enemyOf, itemStat, ministryOpen, pairOf,
  rewriteCost, riteOpen, ringPairs, ritualCost, ritualTime, setCounts, sockets, taint, titanReady, whisperMult, whispersPerSec, witness,
  type Choir, type RiteId, type SigilId, type Stat, type TitanId,
} from "@/game/sleeper";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { GiPentagramRose, GiStarAltar } from "react-icons/gi";
import { GODS, GOD_MAP, PERKS, SHRINE_MAX, godFor, type GodDef, type GodId } from "@/game/gods";
import { canSacrifice, vowGod } from "@/game/sleeper";
import { GOD_ICON, ICON_CREDIT, SIGIL_ICON } from "./icons";
import { Bar, Panel } from "./panels";

export const RITE_W = 520;
export const DESCENT_W = 600;
export const WITNESS_W = 520;

/** at Unmade dread, the Sleeper's panels stop showing numbers */
const num = (s: GameState, n: Parameters<typeof fmt>[0]) => (dreadTier(s) >= 3 ? "▓▓▓" : fmt(n));
const time = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)}m ${Math.floor(sec % 60)}s` : `${Math.ceil(sec)}s`);
const multText = (m: number) => (m >= 1000 ? `×${fmt(m)}` : `×${+m.toFixed(2)}`);

function DreadMeter({ state }: { state: GameState }) {
  const d = state.sleeper.dread;
  const tier = dreadTier(state);
  return (
    <div className="col-span-full space-y-1.5">
      <div className="flex items-baseline gap-2 text-xs">
        <span className="font-medium">Dread · {TIER_NAME[tier]}</span>
        <span className="font-mono text-muted-foreground">{d.toFixed(0)}/100</span>
        {taint(state) > 0 && <span className="text-muted-foreground">floor {Math.min(60, taint(state))} from taint</span>}
        <span className="ml-auto font-mono text-muted-foreground">whispers ×{(1 + (d / 100) * (1 + lv(state, "eyecounts"))).toFixed(2)}</span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-gradient-to-r from-lime-300 via-amber-300 to-rose-400" style={{ width: `${d}%` }} />
        {[25, 50, 75].map((t) => (
          <span key={t} className="absolute top-0 h-full w-px bg-background" style={{ left: `${t}%` }} />
        ))}
      </div>
      {tier > 0 && <p className="text-xs text-rose-300">Curse: {CURSES[tier]}</p>}
    </div>
  );
}

// ---------- Rite ----------

type Tab = "circle" | "choir" | "ministry";

export function RitePanel({ state, onSocket, onRitual, onAssign, onRewrite, onSacrifice }: {
  state: GameState;
  onSacrifice: () => void;
  onSocket: (i: number, sigil: SigilId | null) => void;
  onRitual: () => void;
  onAssign: (role: keyof Choir, delta: number) => void;
  onRewrite: (id: string, option: number) => void;
}) {
  const [tab, setTab] = useState<Tab>("circle");
  const sealed = state.sleeper.records.filter((r) => !(r in state.sleeper.rewrites)).length;
  const tabs: [Tab, string, boolean][] = [
    ["circle", "Circle", true],
    ["choir", "Choir", choirOpen(state)],
    ["ministry", sealed ? `Ministry · ${sealed} sealed` : "Ministry", ministryOpen(state)],
  ];
  return (
    <Panel width={RITE_W} className="dread-card">
      <CardHeader>
        <CardTitle>Rite</CardTitle>
        <CardDescription>
          {num(state, state.whispers)} whispers · +{num(state, whispersPerSec(state))}/s
        </CardDescription>
        <DreadMeter state={state} />
      </CardHeader>
      <CardContent className="space-y-4" data-no-pan>
        {tabs.filter((t) => t[2]).length > 1 && (
          <div className="flex gap-1 border-b">
            {tabs.filter((t) => t[2]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn("-mb-px border-b-2 px-3 py-1.5 text-sm", tab === id ? "border-lime-300" : "border-transparent text-muted-foreground")}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {tab === "circle" && <CircleTab state={state} onSocket={onSocket} onRitual={onRitual} onSacrifice={onSacrifice} />}
        {tab === "choir" && choirOpen(state) && <ChoirTab state={state} onAssign={onAssign} />}
        {tab === "ministry" && ministryOpen(state) && <MinistryTab state={state} onRewrite={onRewrite} />}
      </CardContent>
    </Panel>
  );
}

function CircleTab({ state, onSocket, onRitual, onSacrifice }: {
  state: GameState; onSocket: (i: number, s: SigilId | null) => void; onRitual: () => void; onSacrifice: () => void;
}) {
  const [pick, setPick] = useState<SigilId | null>(null);
  const [codex, setCodex] = useState(false);
  const [offering, setOffering] = useState(false);
  const bound = vowGod(state);
  const sl = state.sleeper;
  const n = sockets(state);
  const circle = Array.from({ length: n }, (_, i) => sl.circle[i] ?? null);
  const running = sl.ritual > 0;
  const shown = running ? sl.chanting : circle;
  const R = 92, C = 120;
  const preview = ringPairs(circle);
  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <div className="relative shrink-0" style={{ width: C * 2, height: C * 2 }}>
          <div className="absolute rounded-full border" style={{ left: C - R, top: C - R, width: R * 2, height: R * 2 }} />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-xs text-muted-foreground">
            {running ? (
              <>
                <span>chanting</span>
                <span className="font-mono text-foreground">{time(sl.ritual)}</span>
              </>
            ) : (
              <span>{pick ? `place ${SIGILS[pick]}` : "pick a sigil"}</span>
            )}
          </div>
          {Array.from({ length: n }, (_, i) => {
            const a = (Math.PI * 2 * i) / n - Math.PI / 2;
            const sig = shown[i] ?? null;
            return (
              <button
                key={i}
                type="button"
                disabled={running}
                aria-label={sig ? `Socket ${i + 1}: ${SIGILS[sig]}` : `Empty socket ${i + 1}`}
                onClick={() => {
                  if (pick) {
                    onSocket(i, pick);
                    if ((sl.sigils[pick] ?? 0) <= 1) setPick(null);
                  } else if (sig) onSocket(i, null);
                }}
                className={cn(
                  "absolute flex size-13 items-center justify-center rounded-full border bg-background text-[11px] transition-colors",
                  sig ? "border-lime-300/70" : "border-dashed text-muted-foreground",
                  running && "animate-pulse",
                )}
                style={{ left: C + R * Math.cos(a) - 26, top: C + R * Math.sin(a) - 26 }}
              >
                {sig ? <SigilIcon id={sig} className="size-7" /> : "+"}
              </button>
            );
          })}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          {bound && (
            <div className="rounded-md border border-violet-400/50 bg-violet-400/5 px-2 py-1.5 text-xs">
              <p className="flex items-center gap-1.5 font-medium">
                <GodIcon id={bound.id} className="size-4 text-violet-300" /> Bound: {bound.name}
              </p>
              <p className="text-violet-300">{godText(bound, 0)} until Big Bang</p>
            </div>
          )}
          <p className="text-xs text-muted-foreground uppercase">Active</p>
          {sl.active.length === 0 && <p className="text-xs text-muted-foreground">Nothing yet. Neighbouring sigils form pairs.</p>}
          {sl.active.map((p, i) => {
            const def = pairOf(p)!;
            return (
              <p key={i} className="rounded-md border px-2 py-1.5 text-xs">
                {def.name}:{" "}
                <span className={p.inverted ? "text-rose-300" : "text-lime-300"}>
                  {EFFECT_TEXT[def.effect]} {multText(p.inverted ? 1 / def.mult : def.mult)}
                </span>
                {p.inverted && " (inverted)"}
              </p>
            );
          })}
          {!running && preview.length > 0 && (
            <>
              <p className="pt-1 text-xs text-muted-foreground uppercase">Next ritual</p>
              <CallsGod state={state} circle={circle} />
              {preview.map((p, i) => (
                <p key={i} className="text-xs text-muted-foreground">
                  {SIGILS[p.a]} + {SIGILS[p.b]}: {p.pair ? `${EFFECT_TEXT[p.pair.effect]} ${multText(p.pair.mult)}` : "silent"}
                </p>
              ))}
            </>
          )}
        </div>
      </div>
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground uppercase">Sigils</p>
        <div className="grid grid-cols-8 gap-1.5">
          {SIGIL_IDS.map((id) => {
            const have = sl.sigils[id] ?? 0;
            return (
              <button
                key={id}
                type="button"
                disabled={!have || running}
                onClick={() => setPick(pick === id ? null : id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2.5 text-[11px] leading-tight transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40",
                  pick === id && "border-lime-300/70 bg-lime-300/10",
                )}
              >
                <SigilIcon id={id} className="mb-0.5 size-7" />
                <span>{SIGILS[id]}</span>
                <span className="font-mono text-muted-foreground">{have}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button disabled={!canRitual(state)} onClick={onRitual}>
          Begin ritual · {num(state, ritualCost(state))} whispers
        </Button>
        <span className="text-xs text-muted-foreground">
          {time(ritualTime(state))}. Sigils are spent; effects last until the next ritual ends.
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setCodex(true)}>
          <GiPentagramRose /> Old gods
        </Button>
        {bound && (
          <Button size="sm" variant="destructive" disabled={!canSacrifice(state)} onClick={() => setOffering(true)}>
            Sacrifice the universe to {bound.name.split(",")[0]}
          </Button>
        )}
      </div>
      <GodsCodex state={state} open={codex} onClose={() => setCodex(false)} />
      <AlertDialog open={offering} onOpenChange={(o) => !o && setOffering(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sacrifice the universe to {bound?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Everything below the Sleeper resets: run, dark matter, entropy, civilization, legacy, aether and fleet. Whispers, gear, sigils and
              Sleeper upgrades stay. {bound && `${bound.name} is enshrined forever: ${godText(bound, 1)}.`} The tithe returns{" "}
              {Math.round(tithe(state).share * 100)}%: you start with {fmt(tithe(state).aether)} aether and {fmt(tithe(state).legacy)} legacy.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={() => {
                onSacrifice();
                setOffering(false);
              }}
            >
              Sacrifice
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ---------- old gods ----------

/** a god's pattern drawn as the circle it wants: sigils around a ring, first at the top */
function MiniRing({ circle }: { circle: SigilId[] }) {
  const C = 48, R = 34, n = circle.length;
  const at = (i: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return { x: C + R * Math.cos(a), y: C + R * Math.sin(a) };
  };
  return (
    <div className="relative shrink-0" style={{ width: C * 2, height: C * 2 }} role="img" aria-label={circle.map((s) => SIGILS[s]).join(", ")}>
      <svg className="absolute inset-0" width={C * 2} height={C * 2} aria-hidden>
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--border)" />
        <polygon points={circle.map((_, i) => `${at(i).x},${at(i).y}`).join(" ")} fill="rgb(167 139 250 / 0.06)" stroke="rgb(167 139 250 / 0.35)" />
      </svg>
      {circle.map((sig, i) => (
        <span
          key={i}
          title={SIGILS[sig]}
          className="absolute flex size-7 items-center justify-center rounded-full border bg-popover"
          style={{ left: at(i).x - 14, top: at(i).y - 14 }}
        >
          <SigilIcon id={sig} className="size-4.5" />
        </span>
      ))}
    </div>
  );
}

function SigilIcon({ id, className }: { id: SigilId; className?: string }) {
  const I = SIGIL_ICON[id];
  return <I className={className} aria-hidden />;
}
function GodIcon({ id, className }: { id: GodId; className?: string }) {
  const I = GOD_ICON[id];
  return <I className={className} aria-hidden />;
}

/** effects of a god while bound (0) or once enshrined (1) */
const godText = (g: GodDef, i: 0 | 1) =>
  [
    ...Object.entries(g.effects).map(([e, v]) => `${EFFECT_TEXT[e as keyof typeof EFFECT_TEXT]} ${multText(v[i])}`),
    ...(g.amp ? [`every other god's effects ${multText(g.amp[i])}`] : []),
  ].join(", ");

function CallsGod({ state, circle }: { state: GameState; circle: (SigilId | null)[] }) {
  const g = godFor(circle);
  if (!g) return null;
  const why = state.sleeper.shrine.includes(g.id) ? "already enshrined" : state.sleeper.vow ? "another god is bound" : null;
  return (
    <p className={cn("flex items-center gap-1.5 text-xs", why ? "text-muted-foreground" : "text-violet-300")}>
      <GodIcon id={g.id} className="size-4" />
      {why ? `Calls ${g.name} (${why})` : `Binds ${g.name}: ${godText(g, 0)}`}
    </p>
  );
}

function GodsCodex({ state, open, onClose }: { state: GameState; open: boolean; onClose: () => void }) {
  const sl = state.sleeper;
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent className="data-[size=default]:sm:max-w-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>The old gods</AlertDialogTitle>
          <AlertDialogDescription>
            Lay a god&apos;s sigils in the circle (any rotation, either direction, gaps ignored) and finish the ritual to bind it until your next
            Big Bang. Sacrifice the universe to a bound god to enshrine it forever, up to {SHRINE_MAX}. Shrine {sl.shrine.length}/{SHRINE_MAX}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="space-y-0.5 rounded-lg border border-violet-400/40 bg-violet-400/5 p-2.5 text-xs">
          {PERKS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <div className="-mx-1 max-h-[50vh] space-y-2 overflow-y-auto px-1" data-scroll>
          {GODS.map((g) => {
            const enshrined = sl.shrine.includes(g.id);
            const isBound = sl.vow === g.id;
            const fits = g.circle.length <= sockets(state);
            return (
              <div
                key={g.id}
                className={cn("flex gap-3 rounded-lg border p-2.5", enshrined && "border-violet-400/60 bg-violet-400/5", isBound && "border-lime-300/60")}
              >
                <GodIcon id={g.id} className={cn("size-10 shrink-0", enshrined ? "text-violet-300" : "text-muted-foreground")} />
                <div className="min-w-0 flex-1 space-y-1 text-xs">
                  <p className="flex flex-wrap items-baseline gap-2">
                    <span className="text-sm font-medium">{g.name}</span>
                    {enshrined && <Badge variant="secondary">Enshrined</Badge>}
                    {isBound && <Badge>Bound</Badge>}
                  </p>
                  <p className="text-muted-foreground italic">{g.lore}</p>
                  <p>
                    Bound: <span className="text-lime-300">{godText(g, 0)}</span>
                  </p>
                  <p>
                    Enshrined: <span className="text-violet-300">{godText(g, 1)}</span>
                  </p>
                  {!fits && <p className="text-muted-foreground">Needs {g.circle.length} sockets</p>}
                </div>
                <MiniRing circle={g.circle} />
              </div>
            );
          })}
        </div>
        <p className="text-[10px] text-muted-foreground">{ICON_CREDIT}</p>
        <AlertDialogFooter>
          <AlertDialogCancel>Close</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** enshrined gods, bottom left; hover for who they are */
export function Shrine({ state }: { state: GameState }) {
  const shrine = state.sleeper.shrine;
  if (!shrine.length && !state.sleeper.vow) return null;
  return (
    <div className="absolute bottom-4 left-4 flex items-center gap-1 rounded-lg border bg-popover p-1 shadow-sm" data-no-pan>
      <GiStarAltar className="mx-1 size-5 text-muted-foreground" aria-label="Shrine" />
      {Array.from({ length: SHRINE_MAX }, (_, i) => {
        const id = shrine[i];
        if (!id) return <span key={i} className="size-8 rounded-md border border-dashed" />;
        const g = GOD_MAP[id];
        return (
          <div key={id} className="group relative">
            <div className="flex size-8 items-center justify-center rounded-md bg-violet-400/10 text-violet-300" tabIndex={0} aria-label={g.name}>
              <GodIcon id={id} className="size-5" />
            </div>
            <div className="pointer-events-none absolute bottom-full left-0 mb-2 hidden w-64 rounded-lg border bg-popover p-2.5 text-xs shadow-md group-hover:block group-focus-within:block">
              <p className="font-medium">{g.name}</p>
              <p className="text-violet-300">{godText(g, 1)}</p>
              <p className="mt-1 text-muted-foreground italic">{g.lore}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const ROLES: [keyof Choir, string, string][] = [
  ["chant", "Chant", "Rituals finish faster"],
  ["watch", "Watch", "Loyalty up, Watchers fade faster"],
  ["fight", "Fight", "Descent damage +8% each"],
  ["dream", "Dream", "Find sigils over time"],
];

function ChoirTab({ state, onAssign }: { state: GameState; onAssign: (r: keyof Choir, d: number) => void }) {
  const c = state.sleeper.choir;
  const total = acolytes(state);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Cell label="Acolytes" value={`${assigned(c)}/${total}`} />
        <Cell label="Loyalty" value={`${state.sleeper.loyalty.toFixed(0)}%`} warn={state.sleeper.loyalty < 30} />
        <Cell label="Ritual time" value={time(ritualTime(state))} />
      </div>
      {ROLES.map(([id, name, desc]) => (
        <div key={id} className="flex items-center gap-2 rounded-lg border p-2.5">
          <div className="flex-1">
            <p className="text-sm font-medium">{name}</p>
            <p className="text-xs text-muted-foreground">{desc}</p>
          </div>
          <Button variant="outline" size="icon-xs" aria-label={`Fewer on ${name}`} onClick={(e) => onAssign(id, e.shiftKey ? -999 : -1)}>
            <Minus />
          </Button>
          <span className="w-6 text-center font-mono text-sm">{c[id]}</span>
          <Button variant="outline" size="icon-xs" aria-label={`More on ${name}`} onClick={(e) => onAssign(id, e.shiftKey ? 999 : 1)}>
            <Plus />
          </Button>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        4 acolytes, +1 per 3 habitats. Chanting and fighting wear loyalty down; below 30% dread rises.
      </p>
    </div>
  );
}

function MinistryTab({ state, onRewrite }: { state: GameState; onRewrite: (id: string, o: number) => void }) {
  const sl = state.sleeper;
  const cost = rewriteCost(state);
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <div className="flex text-xs">
          <span>Watchers</span>
          <span className="ml-auto font-mono text-muted-foreground">{sl.watchers.toFixed(1)}/{WATCHERS_MAX}</span>
        </div>
        <Bar value={sl.watchers / WATCHERS_MAX} className="bg-rose-400" />
        <p className="text-xs text-muted-foreground">Each rewrite adds one. At {WATCHERS_MAX} they audit: a random rewrite reverts, +20 dread.</p>
      </div>
      {RECORDS.filter((r) => sl.records.includes(r.id)).length === 0 && (
        <p className="text-xs text-muted-foreground">No records yet. Open a new zone or fell a titan to seal one.</p>
      )}
      {RECORDS.filter((r) => sl.records.includes(r.id)).map((r) => {
        const done = sl.rewrites[r.id];
        return (
          <div key={r.id} className="space-y-1.5 rounded-lg border p-2.5">
            <p className="font-mono text-[11px] text-muted-foreground">REC-{r.id.toUpperCase()}</p>
            <p className="text-sm">{done === undefined ? <Redacted text={r.fact} /> : r.fact}</p>
            {done === undefined ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {r.options.map((o, i) => (
                  <Button key={i} size="xs" variant="outline" disabled={state.whispers.lt(cost)} onClick={() => onRewrite(r.id, i)}>
                    {o.text}
                  </Button>
                ))}
                <span className="ml-auto text-xs text-muted-foreground">{num(state, cost)} whispers · +12 dread</span>
              </div>
            ) : (
              <p className="text-xs text-lime-300">Rewritten: {r.options[done].text}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** the middle words blacked out */
function Redacted({ text }: { text: string }) {
  const w = text.split(" ");
  return (
    <>
      {w.map((x, i) => (
        <span key={i}>
          {i > 0 && " "}
          {i > 0 && i < w.length - 1 && i % 2 === 1 ? <span className="rounded-sm bg-foreground text-foreground">{x}</span> : x}
        </span>
      ))}
    </>
  );
}

function Cell({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border p-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={cn("font-mono text-sm", warn && "text-rose-300")}>{value}</p>
    </div>
  );
}

// ---------- Descent ----------

export function DescentPanel({ state, onZone, onTitan, onRite }: {
  state: GameState;
  onZone: (z: number) => void;
  onTitan: (id: TitanId) => void;
  onRite: (id: RiteId) => void;
}) {
  const d = state.sleeper.descent;
  const w = witness(state);
  const e = enemyOf(state);
  const zone = ZONES_S[d.zone];
  const sleeper = d.titan === "sleeper";
  return (
    <Panel width={DESCENT_W} className="dread-card">
      <CardHeader>
        <CardTitle>The Descent</CardTitle>
        <CardDescription>
          {zone.name} · {d.kills[d.zone]} kills · {num(state, zone.whispers * whisperMult(state))} whispers each
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4" data-no-pan>
        <div className="flex gap-4">
          <div className="w-40 shrink-0 space-y-1.5">
            <p className="text-xs text-muted-foreground uppercase">Zones</p>
            {ZONES_S.map((z, i) => {
              const open = i <= d.maxZone;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!open}
                  onClick={() => onZone(i)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-xs",
                    !d.titan && d.zone === i && "border-lime-300/70",
                    !open && "border-dashed text-muted-foreground",
                  )}
                >
                  <span className="font-mono text-muted-foreground">{i + 1}</span>
                  {open ? z.name : "?"}
                  {!open && i === d.maxZone + 1 && (
                    <span className="ml-auto font-mono text-muted-foreground">{d.kills[d.maxZone]}/{KILLS_TO_OPEN}</span>
                  )}
                </button>
              );
            })}
            <p className="pt-2 text-xs text-muted-foreground uppercase">Titans</p>
            {TITANS.filter((t) => d.maxZone + 1 >= t.zone).map((t) => {
              const ready = titanReady(state, t);
              const weak = w.might < t.might;
              const cd = d.titanCd[t.id] ?? 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!ready || weak}
                  onClick={() => onTitan(t.id)}
                  title={t.gimmick}
                  className={cn("w-full rounded-md border px-2 py-1.5 text-left text-xs", d.titan === t.id && "border-rose-400/70", (!ready || weak) && "text-muted-foreground")}
                >
                  <span className="block">{t.name}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {cd > 0 ? `back in ${time(cd)}` : weak ? `needs ${fmt(t.might)} Might` : !ready ? "not yet" : "ready"}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <Fighter
              name={d.spawn > 0 ? "…" : e.name}
              sub={d.titan ? TITANS.find((t) => t.id === d.titan)!.gimmick : `${zone.name} · next spawns ${d.spawn > 0 ? time(d.spawn) : "after this one"}`}
              hp={sleeper ? `${num(state, d.sleeperDmg)} dealt` : `${num(state, Math.max(0, d.enemyHp))} / ${num(state, e.hp)}`}
              value={sleeper ? 1 : d.spawn > 0 ? 0 : d.enemyHp / e.hp}
              color="bg-rose-400"
              enemy
              status={[d.stun > 0 && "stunned", d.armour > 0 && `armour ×${(1 + d.armour).toFixed(2)}`].filter(Boolean).join(" · ")}
            />
            <Fighter
              name="The Witness"
              sub={`Might ${num(state, w.might)} · Ward ${num(state, w.ward)} · Regen ${(w.regen * 100).toFixed(1)}%/s`}
              hp={d.down > 0 ? `down ${time(d.down)}` : `${num(state, Math.max(0, d.hp))} / ${num(state, w.maxHp)}`}
              value={d.down > 0 ? 0 : d.hp / w.maxHp}
              color="bg-lime-300"
              sanity={d.sanity}
              status={[d.litany > 0 && "litany", d.block > 0 && (d.parry ? "parry" : "ward"), d.brand > 0 && "brand"].filter(Boolean).join(" · ")}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground uppercase">Rites · keys 1–0{state.levels.autonomy ? " · casting themselves" : ""}</p>
          <div className="grid grid-cols-5 gap-1.5">
            {RITES.map((r) => {
              const open = riteOpen(state, r);
              const cd = d.cds[r.id] ?? 0;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={!open || cd > 0}
                  onClick={() => onRite(r.id)}
                  title={r.desc}
                  className={cn(
                    "relative flex h-14 flex-col items-center justify-center overflow-hidden rounded-md border text-xs",
                    open && cd === 0 && "border-lime-300/60",
                    !open && "border-dashed text-muted-foreground",
                  )}
                >
                  {cd > 0 && <span className="absolute inset-x-0 bottom-0 bg-muted" style={{ height: `${Math.min(1, cd / r.cd) * 100}%` }} />}
                  <span className="relative font-mono text-[10px] text-muted-foreground">{r.key}</span>
                  <span className="relative">{open ? r.name : <Lock className="size-3" />}</span>
                  {cd > 0 && <span className="relative font-mono text-[10px] text-muted-foreground">{cd.toFixed(1)}s</span>}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-1">
          {d.log.map((l, i) => (
            <p key={i} className={cn("text-xs", i === 0 ? "text-foreground" : "text-muted-foreground")}>
              {l}
            </p>
          ))}
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground uppercase">{zone.name} loot · find ×{w.find.toFixed(2)}</p>
          {ITEMS.filter((i) => i.set === d.zone).map((it) => {
            const own = state.sleeper.items[it.id];
            return (
              <div key={it.id} className="grid grid-cols-[1fr_70px_56px_56px] gap-2 border-b py-1 text-xs last:border-0">
                <span>{own ? it.name : "???"}</span>
                <span className="text-muted-foreground">{SLOT_NAME[it.slot]}</span>
                <span className="font-mono text-muted-foreground">{(zone.drop * w.find * 100).toFixed(1)}%</span>
                <span className="font-mono text-muted-foreground">{own ? `L${own.level}` : "—"}</span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Panel>
  );
}

function Fighter({ name, sub, hp, value, color, sanity, status, enemy }: {
  name: string; sub: string; hp: string; value: number; color: string; sanity?: number; status?: string; enemy?: boolean;
}) {
  return (
    <div className="flex gap-3 rounded-lg border p-2.5">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-md border border-dashed text-muted-foreground">
        {enemy ? <Skull className="size-5" /> : <Eye className="size-5" />}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium">{name}</span>
          {status && <span className="truncate text-[11px] text-amber-200">{status}</span>}
        </div>
        <p className="truncate text-[11px] text-muted-foreground">{sub}</p>
        <div className="flex text-[11px]">
          <span>HP</span>
          <span className="ml-auto font-mono text-muted-foreground">{hp}</span>
        </div>
        <Bar value={value} className={color} />
        {sanity !== undefined && (
          <>
            <div className="flex text-[11px]">
              <span>Sanity</span>
              <span className="ml-auto font-mono text-muted-foreground">{sanity.toFixed(0)}/100</span>
            </div>
            <Bar value={sanity / 100} className="bg-violet-300" />
          </>
        )}
      </div>
    </div>
  );
}

// ---------- Witness ----------

export function WitnessPanel({ state, onEquip, onUnequip, onAnoint }: {
  state: GameState;
  onEquip: (id: string) => void;
  onUnequip: (i: number) => void;
  onAnoint: (id: string) => void;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const sl = state.sleeper;
  const w = witness(state);
  const owned = Object.keys(sl.items);
  const satchel = owned.filter((id) => !sl.equipped.includes(id));
  const sets = setCounts(state);
  const item = sel ? ITEM_DEFS[sel] : null;
  const it = sel ? sl.items[sel] : null;
  return (
    <Panel width={WITNESS_W} className="dread-card">
      <CardHeader>
        <CardTitle>The Witness</CardTitle>
        <CardDescription>Gear from the Descent. Duplicates feed into levels; whispers anoint.</CardDescription>
        <CardAction>
          <Badge variant="secondary" className="font-mono">taint {taint(state)}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4" data-no-pan>
        <div className="flex items-stretch gap-3">
          {[[0, 1, 2, 3], [4, 5, 6, 7]].map((col, c) => (
            <div key={c} className={cn("flex w-36 shrink-0 flex-col gap-2", c === 1 && "order-3")}>
              {col.map((i) => {
                const id = sl.equipped[i];
                const lvl = id ? sl.items[id]?.level ?? 0 : 0;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => id && setSel(id)}
                    onDoubleClick={() => id && onUnequip(i)}
                    className={cn(
                      "flex h-15 flex-col justify-center gap-0.5 rounded-md border px-2 text-left",
                      !id && "border-dashed",
                      sel && sel === id && "border-lime-300/70",
                    )}
                  >
                    <span className="text-[10px] text-muted-foreground">{SLOT_NAME[SLOTS[i]]}</span>
                    <span className="truncate text-xs">{id ? ITEM_DEFS[id].name : "empty"}</span>
                    {id && (
                      <div className="h-0.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full bg-lime-300" style={{ width: `${lvl}%` }} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
          <WitnessFigure equipped={sl.equipped} dread={sl.dread} />
        </div>
        <div className="grid grid-cols-5 gap-2">
          <Cell label="Might" value={num(state, w.might)} />
          <Cell label="Ward" value={num(state, w.ward)} />
          <Cell label="HP" value={num(state, w.maxHp)} />
          <Cell label="Regen" value={`${(w.regen * 100).toFixed(1)}%`} />
          <Cell label="Find" value={`×${w.find.toFixed(2)}`} />
        </div>
        {item && it && (
          <div className="space-y-2 rounded-lg border p-3">
            <div className="flex items-baseline gap-2">
              <span className="font-medium">{item.name}</span>
              <span className="ml-auto font-mono text-xs text-muted-foreground">
                {SLOT_NAME[item.slot]} · L{it.level}/{ITEM_MAX}
              </span>
            </div>
            <p className="text-xs">
              {(Object.keys(item.stats) as Stat[]).map((k) => `+${fmt(itemStat(item.id, it.level, k))} ${STAT_NAME[k]}`).join(" · ")}
            </p>
            {item.taint && <p className="text-xs text-rose-300">Taint {item.taint}: raises dread&apos;s floor while worn</p>}
            {item.set >= 0 && (
              <p className="text-xs text-muted-foreground">
                Set · {ZONES_S[item.set].name} ({sets[item.set] ?? 0}/5): 3 pieces = gear ×1.25, 5 = ×1.6
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {!sl.equipped.includes(item.id) && (
                <Button size="sm" onClick={() => onEquip(item.id)}>
                  Equip
                </Button>
              )}
              <Button size="sm" variant="outline" disabled={it.level >= ITEM_MAX || state.whispers.lt(anointCost(state, item.id))} onClick={() => onAnoint(item.id)}>
                Anoint · {num(state, anointCost(state, item.id))} whispers
              </Button>
              <span className="text-xs text-muted-foreground">Duplicates feed in automatically.</span>
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground uppercase">Satchel · {satchel.length} · double-click a slot to unequip</p>
          {satchel.length === 0 && <p className="text-xs text-muted-foreground">New drops go straight into empty slots.</p>}
          <div className="grid grid-cols-4 gap-1.5">
            {satchel.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setSel(id)}
                onDoubleClick={() => onEquip(id)}
                className={cn("truncate rounded-md border px-2 py-1.5 text-left text-xs", sel === id && "border-lime-300/70")}
              >
                {ITEM_DEFS[id].name} <span className="font-mono text-muted-foreground">L{sl.items[id].level}</span>
              </button>
            ))}
          </div>
        </div>
      </CardContent>
    </Panel>
  );
}

/** robed silhouette: worn pieces light up, relics orbit, eyes glow with dread */
function WitnessFigure({ equipped, dread }: { equipped: (string | null)[]; dread: number }) {
  const on = (i: number) => !!equipped[i];
  const part = (i: number) =>
    on(i)
      ? { fill: "rgb(190 242 100 / 0.14)", stroke: "rgb(190 242 100 / 0.8)", strokeDasharray: undefined }
      : { fill: "transparent", stroke: "var(--border)", strokeDasharray: "3 4" };
  const relics = [5, 6, 7].map((i, k) => ({ on: on(i), x: [28, 152, 90][k], y: [70, 70, 20][k] }));
  const glow = 0.25 + (dread / 100) * 0.75;
  return (
    <div className="order-2 flex min-w-0 flex-1 items-center justify-center rounded-lg border border-dashed">
      <svg viewBox="0 0 180 260" className="h-[260px] w-full" role="img" aria-label="The Witness, showing worn gear">
        {/* relics */}
        {relics.map((r, k) => (
          <g key={k}>
            <circle cx={r.x} cy={r.y} r={9} fill={r.on ? "rgb(190 242 100 / 0.2)" : "transparent"} stroke={r.on ? "rgb(190 242 100 / 0.8)" : "var(--border)"} strokeDasharray={r.on ? undefined : "3 4"} strokeWidth={1.5} />
            {r.on && <circle cx={r.x} cy={r.y} r={3} fill="rgb(190 242 100)" />}
          </g>
        ))}
        {/* weapon: a staff held at the right */}
        <path d="M140 92 L140 236" strokeWidth={4} strokeLinecap="round" {...part(4)} />
        <path d="M132 84 L140 70 L148 84 Z" strokeWidth={1.5} {...part(4)} />
        {/* legs */}
        <path d="M70 180 L66 226 L84 226 L88 182 Z M92 182 L96 226 L114 226 L110 180 Z" strokeWidth={1.5} {...part(2)} />
        {/* feet */}
        <path d="M60 226 L86 226 L86 238 L58 238 Q56 232 60 226 Z M94 226 L120 226 Q124 232 122 238 L94 238 Z" strokeWidth={1.5} {...part(3)} />
        {/* robe */}
        <path d="M66 84 Q90 74 114 84 L132 104 L124 116 L116 108 L118 190 L62 190 L64 108 L56 116 L48 104 Z" strokeWidth={1.5} {...part(1)} />
        {/* hood and face */}
        <path d="M90 22 Q114 24 116 52 Q118 74 104 84 L76 84 Q62 74 64 52 Q66 24 90 22 Z" strokeWidth={1.5} {...part(0)} />
        <ellipse cx={90} cy={56} rx={14} ry={17} fill="rgb(0 0 0 / 0.6)" />
        <circle cx={84} cy={55} r={2.2} fill="rgb(190 242 100)" opacity={glow} />
        <circle cx={96} cy={55} r={2.2} fill="rgb(190 242 100)" opacity={glow} />
      </svg>
    </div>
  );
}
