// Headless pacing check: a greedy bot plays the game and logs milestones.
// Run: npx tsx scripts/sim.ts [hours] [taps/s] [minutes of tapping]
import Decimal from "break_infinity.js";
import { NODES } from "../src/game/nodes";
import { LABS, SHIPS, ZONES } from "../src/game/content";
import { BUILDINGS, type BuildingId } from "../src/game/galaxy";
import { TECHS, type PolicyId } from "../src/game/tech";
import {
  RECORDS, RITES, SIGIL_IDS, SLOTS, TITANS, ZONES_S, ITEM_DEFS, acolytes, anoint, anointCost, assign, assigned, beginRitual, canRitual,
  castRite, descentOpen, mult, dreadTier, equipItem, fightTitan, gearSum, itemStat, ministryOpen, pairOf, rewrite, rewriteCost, riteOpen, ringPairs,
  setDescentZone, setSocket, sleeperOpen, sockets, titanReady, whispersPerSec, witness, type SigilId, type Effect,
} from "../src/game/sleeper";
import {
  allocate, applyTap, autoEquip, blackHole, forgeAll, buy, canBuy, darkGain, labUnlocked, lv, newGame, setShip, setZone, shipUnlocked,
  entropyGain, stats, galaxy, civUnlocked, sysState, slotCount, canScan, scan, canColonize, colonize, canBuild, startBuild, civStats,
  buildable, canQueue, overflowed, affordRatio, fmt, maxLv, aetherGain, bigBang, queueTech, canStudy, studyAnomaly, togglePolicy, policySlots, legacyGain, ascend, hasTech, wonderBuilt, demolish, supernova, tick, type GameState,
  BANG_MIN,
} from "../src/game/engine";

const HOURS = Number(process.argv[2] ?? 24);
const TAPS = Number(process.argv[3] ?? 2);
/** stop tapping after this many minutes (default: never) */
const TAP_MIN = Number(process.argv[4] ?? Infinity);
const DT = 1;

let s: GameState = newGame();
// SHRINE=furnace,oth seeds enshrined gods to time a run after sacrifices
if (process.env.SHRINE) s = { ...s, sleeper: { ...s.sleeper, shrine: process.env.SHRINE.split(",") as GameState["sleeper"]["shrine"] } };
const fmtT = (t: number) => `${Math.floor(t / 3600)}h${String(Math.floor((t % 3600) / 60)).padStart(2, "0")}m`;
const seen = new Set<string>();
const mark = (t: number, key: string, msg = key) => {
  if (seen.has(key)) return;
  seen.add(key);
  console.log(`${fmtT(t).padStart(7)}  ${msg}`);
};

/** highest unlocked zone the fleet can beat without dying */
function bestZone(st: ReturnType<typeof stats>) {
  let best = 0;
  for (let i = 0; i <= s.fleet.maxZone; i++) {
    const z = ZONES[i];
    const ttk = z.hp / st.attack;
    if ((z.atk - st.regen) * ttk < st.maxHull) best = i;
  }
  return best;
}

const WONDERS: BuildingId[] = ["archive", "dyson", "ring", "gate"];
const SPECIAL: BuildingId[] = ["foundry", "extractor", "siphon", "digsite", "farm"];
const POLICY_PICK: PolicyId[] = ["academic", "mercantile", "expansion"];

function civBot(s: GameState): GameState {
  const g = galaxy(s);
  for (const x of g.systems) if (canColonize(s, x.id)) s = colonize(s, x.id);
  const frontier = g.systems.filter((x) => canScan(s, x.id));
  if (frontier.length) s = scan(s, frontier[0].id);
  for (const tch of [...TECHS].sort((a, b) => a.cost - b.cost)) if (canQueue(s, tch.id)) s = queueTech(s, tch.id);
  for (const x of g.systems) if (canStudy(s, x.id)) s = studyAnomaly(s, x.id, x.anomaly === "lost" ? 0 : 1);
  for (const p of POLICY_PICK) if (s.civ.policies.length < policySlots(s) && !s.civ.policies.includes(p)) s = togglePolicy(s, p);

  const c = civStats(s).counts;
  const n = (b: BuildingId) => c[b] ?? 0;
  for (const x of g.systems) {
    const ss = sysState(s, x.id);
    if (!ss.owned || ss.build) continue;
    let slot = Array.from({ length: slotCount(s, x.id) }, (_, i) => i).find((i) => !(ss.buildings ?? [])[i]);
    // once a specialized building is available, replace a mine/lab with it
    const special = SPECIAL.find((b) => buildable(s, x.id, b) && !(ss.buildings ?? []).includes(b));
    if (slot === undefined && special) {
      slot = (ss.buildings ?? []).findIndex((b) => b === "mine" || b === "lab");
      if (slot >= 0) s = demolish(s, x.id, slot);
      else continue;
    }
    if (slot === undefined) continue;
    const wonder = WONDERS.find((w) => buildable(s, x.id, w) && canBuild(s, x.id, slot!, w));
    const pick: BuildingId =
      wonder ?? special ??
      (!n("shipyard") && buildable(s, x.id, "shipyard") ? "shipyard"
        : n("outpost") < 2 && buildable(s, x.id, "outpost") ? "outpost"
        : n("mine") <= n("lab") * 1.5 ? "mine" : n("habitat") < n("lab") / 2 ? "habitat" : "lab");
    if (canBuild(s, x.id, slot, pick)) s = startBuild(s, x.id, slot, pick);
  }
  return s;
}
void BUILDINGS;


// ---------- the Sleeper ----------

/** what the bot wants from rituals and rewrites, most first */
const EFFECT_W: Partial<Record<Effect, number>> = { whispers: 5, damage: 4, hp: 3, dark: 3, energy: 2, loot: 2, sigils: 2, ward: 2, calm: 1, sanity: 1, cooldown: 1, ministry: 1 };
const itemScore = (id: string, level: number) =>
  itemStat(id, level, "might") * 3 + itemStat(id, level, "ward") * 2 + itemStat(id, level, "hp") / 4 + itemStat(id, level, "whispers") * 2 +
  itemStat(id, level, "find") + itemStat(id, level, "regen") * 5;

/** can the Witness beat this enemy before it drops? auto-attack plus about 1.6 Might/s from rites */
function canBeat(s: GameState, hp: number, atk: number, sanity: number) {
  const w = witness(s);
  const dps = w.might * (w.autoMult + (lv(s, "autonomy") ? 1.6 : 1.2));
  const ttk = hp / dps;
  const hpLoss = (Math.max(atk * 0.1, atk - w.ward) / 2 - w.maxHp * w.regen) * ttk;
  return hpLoss < w.maxHp * 0.8 && (sanity / 2) * ttk < 90;
}

function bestCircle(s: GameState) {
  const owned = SIGIL_IDS.flatMap((id) => Array(s.sleeper.sigils[id] ?? 0).fill(id) as SigilId[]);
  let best: (SigilId | null)[] = [];
  let bestScore = 0;
  for (let n = 2; n <= Math.min(sockets(s), owned.length); n++) {
    if (s.whispers.lt(new Decimal(50).mul(Decimal.pow(3, n)))) break;
    for (let k = 0; k < 400; k++) {
      const pool = [...owned];
      const circle = Array.from({ length: n }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      const score = ringPairs(circle).reduce((a, p) => a + (p.pair ? EFFECT_W[p.pair.effect] ?? 0 : 0), 0) / Math.sqrt(n);
      if (score > bestScore) [best, bestScore] = [circle, score];
    }
  }
  return best;
}

function sleeperBot(s: GameState): GameState {
  const sl = () => s.sleeper;
  // circle: chant the best affordable ring
  if (sl().ritual === 0) {
    const circle = bestCircle(s);
    if (circle.length) {
      for (let i = 0; i < sl().circle.length; i++) s = setSocket(s, i, null);
      circle.forEach((sig, i) => (s = setSocket(s, i, sig)));
      if (canRitual(s)) s = beginRitual(s);
    }
  }
  // choir: one watcher, the rest split between chanting, dreaming and fighting
  const free = acolytes(s) - assigned(sl().choir);
  for (let i = 0; i < free; i++) {
    const c = sl().choir;
    const role = c.watch < 1 ? "watch" : c.dream <= c.chant && c.dream <= c.fight ? "dream" : c.chant <= c.fight ? "chant" : "fight";
    s = assign(s, role, 1);
  }
  // ministry: take the better option, stop before an audit
  if (ministryOpen(s) && sl().watchers < 3)
    for (const r of RECORDS) {
      if (!sl().records.includes(r.id) || r.id in sl().rewrites || s.whispers.lt(rewriteCost(s).mul(2))) continue;
      const opt = r.options.map((o, i) => [EFFECT_W[o.effect] ?? 0, i] as const).sort((a, b) => b[0] - a[0])[0][1];
      s = rewrite(s, r.id, opt);
    }
  if (!descentOpen(s)) return s;
  // gear: best item in each slot, anoint with spare whispers
  for (const id of Object.keys(sl().items)) {
    const lvl = sl().items[id].level;
    const slotIdx = SLOTS.map((x, i) => [x, i] as const).filter(([x]) => x === ITEM_DEFS[id].slot).map(([, i]) => i);
    if (sl().equipped.includes(id)) continue;
    const worst = slotIdx.map((i) => [i, sl().equipped[i] ? itemScore(sl().equipped[i]!, sl().items[sl().equipped[i]!].level) : -1] as const).sort((a, b) => a[1] - b[1])[0];
    if (worst && itemScore(id, lvl) > worst[1]) s = equipItem(s, id, worst[0]);
  }
  for (const id of sl().equipped) if (id && anointCost(s, id).lt(s.whispers.mul(0.05))) s = anoint(s, id);
  // zone: deepest one it can farm
  const d = sl().descent;
  if (!d.titan) {
    let z = 0;
    for (let i = 0; i <= d.maxZone; i++) if (canBeat(s, ZONES_S[i].hp, ZONES_S[i].atk, ZONES_S[i].sanity)) z = i;
    if (z !== d.zone) s = setDescentZone(s, z);
    for (const t of TITANS)
      if (titanReady(s, t) && (t.id === "sleeper" || canBeat(s, t.hp, t.atk, t.sanity))) {
        s = fightTitan(s, t.id);
        break;
      }
  }
  // rites: everything ready; heals only when hurt
  if (!lv(s, "autonomy")) {
    const w = witness(s);
    for (const r of RITES) {
      if (!riteOpen(s, r)) continue;
      if (r.id === "mend" && sl().descent.hp > w.maxHp * 0.6) continue;
      if (r.id === "salt" && sl().descent.sanity > 60) continue;
      if (r.id === "martyr" && sl().descent.hp < w.maxHp * 0.6) continue;
      s = castRite(s, r.id);
    }
  }
  return s;
}

const PRESTIGE = new Set(["collapse", "horizon"]);
let novasThisLog = 0;

for (let t = 0; t < HOURS * 3600; t += DT) {
  if (t < TAP_MIN * 60) for (let i = 0; i < TAPS * DT; i++) s = applyTap(s);

  // beeline unlocks on the path to the next prestige layer, then
  // buy the upgrade that costs the smallest share of its currency, repeatedly
  for (const id of ["remnant", "echo", "horizon", "wormhole", "stirs", "door"]) {
    const n = NODES.find((x) => x.id === id)!;
    if (!lv(s, id) && canBuy(s, n)) s = buy(s, id);
  }
  const saving = !lv(s, "horizon") && lv(s, "echo") > 0;
  // close to the Big Bang: hold entropy for the Cosmic Egg
  const eggSaving = !process.env.NOBANG && !lv(s, "egg") && s.entropyTotal.gte(BANG_MIN * 0.5);
  for (let guard = 0; guard < 300; guard++) {
    const options = NODES.filter((n) => !(PRESTIGE.has(n.id) && lv(s, n.id)))
      .filter((n) => !(saving && n.currency === "dark"))
      .filter((n) => !(eggSaving && n.currency === "entropy" && n.id !== "egg"))
      .filter((n) => !(n.currency === "aether" && !lv(s, "stirs") && hasTech(s, "archaeology") && n.id !== "stirs"))
      .filter((n) => canBuy(s, n));
    if (!options.length) break;
    options.sort((a, b) => affordRatio(s, a) - affordRatio(s, b));
    s = buy(s, options[0].id);
  }

  // spread research power evenly over unlocked labs
  const st = stats(s);
  const open = LABS.filter((l) => labUnlocked(s, l.id));
  for (let free = st.power - st.powerUsed, i = 0; free > 0; i = (i + 1) % open.length, free--) s = allocate(s, open[i].id, 1);

  // every minute: fly the ship with the best attack × hull, fully kitted out
  if (t % 60 === 0) {
    s = forgeAll(s);
    let best = s;
    let score = -1;
    for (const ship of SHIPS.filter((sh) => shipUnlocked(s, sh.id))) {
      const trial = autoEquip(setShip(s, ship.id));
      const ts = stats(trial);
      if (ts.attack * ts.maxHull > score) [best, score] = [trial, ts.attack * ts.maxHull];
    }
    s = best;
  }

  // civ: colonize, scan, research everything in order, fill slots, study anomalies, adopt policies
  if (civUnlocked(s) && t % 10 === 0) s = civBot(s);

  if (sleeperOpen(s)) s = sleeperBot(s);

  if (lv(s, "hangar")) {
    const z = bestZone(st);
    if (s.fleet.zone !== z) s = setZone(s, z);
  }

  for (const id of process.env.NOBANG ? [] : ["egg"]) {
    const n = NODES.find((x) => x.id === id)!;
    if (!lv(s, id) && canBuy(s, n)) s = buy(s, id);
  }
  const ag = aetherGain(s);
  if (!process.env.NOBANG && ag.gte(1) && ag.gte(s.aetherTotal.mul(0.5))) {
    mark(t, `bang${s.bangs + 1}`, `BIG BANG #${s.bangs + 1}: +${fmt(ag)} aether (total ${fmt(s.aetherTotal.add(ag))}, entropy total ${fmt(s.entropyTotal)})`);
    s = bigBang(s);
  }
  if (legacyGain(s) > 0) {
    mark(t, `asc${s.ascensions + 1}`, `ASCENSION #${s.ascensions + 1}: +${legacyGain(s)} legacy`);
    s = ascend(s);
  }

  // prestige when it would at least grow the layer's total by half
  const sg = entropyGain(s);
  if (sg.gte(1) && sg.gte(s.entropyTotal.mul(0.5))) {
    mark(t, `bh${s.blackHoles + 1}`, `BLACK HOLE #${s.blackHoles + 1}: +${fmt(sg)} entropy (total ${fmt(s.entropyTotal.add(sg))})`);
    s = blackHole(s);
  }
  const dg = darkGain(s);
  if (dg.gte(1) && dg.gte(s.darkTotal.mul(0.5))) {
    if (s.supernovas < 5) mark(t, `nova${s.supernovas + 1}`, `supernova #${s.supernovas + 1}: +${fmt(dg)} dark (total ${fmt(s.darkTotal.add(dg))})`);
    novasThisLog++;
    s = supernova(s);
  }

  s = tick(s, DT);

  if (overflowed(s)) mark(t, "overflow", "!! OVERFLOW: a currency hit Infinity or NaN");
  if (lv(s, "lab")) mark(t, "lab", "research lab");
  if (lv(s, "hangar")) mark(t, "hangar", "hangar");
  if (lv(s, "collapse")) mark(t, "collapse", "collapse bought");
  if (lv(s, "observatory")) mark(t, "observatory", "observatory");
  if (lv(s, "horizon")) mark(t, "horizon", "event horizon bought");
  if (civUnlocked(s)) mark(t, "civ", "star charts");
  for (const n of [2, 5, 10, 20, 30]) if (civStats(s).colonies >= n) mark(t, `col${n}`, `${n} colonies`);
  for (const tch of TECHS) if (hasTech(s, tch.id)) mark(t, `tech-${tch.id}`, `tech: ${tch.name}`);
  for (const w of WONDERS) if (wonderBuilt(s, w)) mark(t, `w-${w}`, `WONDER: ${w}`);
  for (let i = 1; i < ZONES.length; i++) if (s.fleet.maxZone >= i) mark(t, `zone${i}`, `sector ${i + 1} unlocked`);
  for (const layer of ["run", "dark", "entropy", "civ", "legacy", "aether"] as const) {
    const ns = NODES.filter((n) => n.layer === layer);
    if (ns.every((n) => lv(s, n.id) >= maxLv(s, n))) mark(t, `max-${layer}`, `all ${layer} nodes maxed`);
  }
  if (process.env.DBG_S && sleeperOpen(s) && t % 60 === 0 && seen.has("stirs") && !seen.has("ti-hand")) {
    const sl = s.sleeper, w = witness(s);
    console.log(`  ${fmtT(t)} wh ${fmt(s.whispers)} +${fmt(whispersPerSec(s))}/s dread ${Math.round(sl.dread)} z${sl.descent.zone}/${sl.descent.maxZone} might ${fmt(w.might)} gear ${gearSum(s, "might").toFixed(0)} items ${sl.equipped.map((id) => id && `${id}:${sl.items[id].level}`).filter(Boolean).join(",")} nodes ${["resolve", "hymn", "longnight", "martyrs", "eyecounts", "socket", "hymnals"].map((k) => k + lv(s, k)).join(" ")} choir ${JSON.stringify(sl.choir)} dmg×${mult(s, "damage")} wh×${mult(s, "whispers")}`);
  }
  if (sleeperOpen(s)) mark(t, "stirs", "THE SLEEPER STIRS");
  if (descentOpen(s)) mark(t, "descent", "descent opens");
  for (let i = 1; i < ZONES_S.length; i++) if (s.sleeper.descent.maxZone >= i) mark(t, `sz${i}`, `descent: ${ZONES_S[i].name}`);
  for (const ti of TITANS) if (s.sleeper.descent.titanKills[ti.id]) mark(t, `ti-${ti.id}`, `titan down: ${ti.name}`);
  for (let i = 1; i <= 3; i++) if (dreadTier(s) >= i) mark(t, `dread${i}`, `dread tier ${i}`);
  if (t % 3600 === 0 && t > 0) {
    const maxed = NODES.filter((n) => lv(s, n.id) >= maxLv(s, n)).length;
    console.log(
      `${fmtT(t).padStart(7)}  · e/s ${stats(s).energyPerSec.toExponential(1)}  darkT ${s.darkTotal.toExponential(1)}  entT ${s.entropyTotal.toExponential(1)}  aeT ${fmt(s.aetherTotal)}  ` +
        `col ${civStats(s).colonies} al ${s.alloys.toExponential(1)} sci ${s.science.toExponential(1)} ${JSON.stringify(Object.fromEntries(Object.entries(s.civ.res).map(([k, v]) => [k[0], Math.round(v)])))}  zone ${s.fleet.maxZone + 1}  novas +${novasThisLog}  maxed ${maxed}/${NODES.length}`,
    );
    novasThisLog = 0;
    if (process.env.DEBUG) console.log(`         entropy ${fmt(s.entropy)} evap ${lv(s, "evaporation")} wormhole ${lv(s, "wormhole")} egg ${lv(s, "egg")}`);
    if (sleeperOpen(s)) {
      const w = witness(s), sl = s.sleeper;
      console.log(`         sleeper: wh ${fmt(s.whispers)} (${fmt(whispersPerSec(s))}/s) dread ${Math.round(sl.dread)} zone ${sl.descent.zone + 1}/${sl.descent.maxZone + 1} might ${fmt(w.might)} hp ${fmt(w.maxHp)} sigils ${Object.values(sl.sigils).reduce((a, b) => a + (b ?? 0), 0)} pairs ${sl.active.map((p) => pairOf(p)?.name).join("/")} rewrites ${Object.keys(sl.rewrites).length} gear ${fmt(gearSum(s, "might"))}`);
    }
    if (civUnlocked(s)) console.log(`         queue ${s.civ.queue.join(",")} | ${JSON.stringify(civStats(s).counts)}`);
  }
}
