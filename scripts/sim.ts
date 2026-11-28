// Headless pacing check: a greedy bot plays the game and logs milestones.
// Run: npx tsx scripts/sim.ts [hours] [taps/s] [minutes of tapping]
import { NODES } from "../src/game/nodes";
import { LABS, SHIPS, ZONES } from "../src/game/content";
import { BUILDINGS, type BuildingId } from "../src/game/galaxy";
import { TECHS, type PolicyId } from "../src/game/tech";
import {
  allocate, applyTap, autoEquip, blackHole, forgeAll, buy, canBuy, darkGain, labUnlocked, lv, newGame, setShip, setZone, shipUnlocked,
  entropyGain, stats, galaxy, civUnlocked, sysState, slotCount, canScan, scan, canColonize, colonize, canBuild, startBuild, civStats,
  buildable, canQueue, overflowed, affordRatio, fmt, maxLv, aetherGain, bigBang, queueTech, canStudy, studyAnomaly, togglePolicy, policySlots, legacyGain, ascend, hasTech, wonderBuilt, demolish, supernova, tick, type GameState,
} from "../src/game/engine";

const HOURS = Number(process.argv[2] ?? 24);
const TAPS = Number(process.argv[3] ?? 2);
/** stop tapping after this many minutes (default: never) */
const TAP_MIN = Number(process.argv[4] ?? Infinity);
const DT = 1;

let s: GameState = newGame();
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

const PRESTIGE = new Set(["collapse", "horizon"]);
let novasThisLog = 0;

for (let t = 0; t < HOURS * 3600; t += DT) {
  if (t < TAP_MIN * 60) for (let i = 0; i < TAPS * DT; i++) s = applyTap(s);

  // beeline unlocks on the path to the next prestige layer, then
  // buy the upgrade that costs the smallest share of its currency, repeatedly
  for (const id of ["remnant", "echo", "horizon"]) {
    const n = NODES.find((x) => x.id === id)!;
    if (!lv(s, id) && canBuy(s, n)) s = buy(s, id);
  }
  const saving = !lv(s, "horizon") && lv(s, "echo") > 0;
  for (let guard = 0; guard < 300; guard++) {
    const options = NODES.filter((n) => !(PRESTIGE.has(n.id) && lv(s, n.id)))
      .filter((n) => !(saving && n.currency === "dark"))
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
    mark(t, `bang${s.bangs + 1}`, `BIG BANG #${s.bangs + 1}: +${fmt(ag)} aether (total ${fmt(s.aetherTotal.add(ag))})`);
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
  if (t % 3600 === 0 && t > 0) {
    const maxed = NODES.filter((n) => lv(s, n.id) >= maxLv(s, n)).length;
    console.log(
      `${fmtT(t).padStart(7)}  · e/s ${stats(s).energyPerSec.toExponential(1)}  darkT ${s.darkTotal.toExponential(1)}  entT ${s.entropyTotal.toExponential(1)}  aeT ${fmt(s.aetherTotal)}  ` +
        `col ${civStats(s).colonies} al ${s.alloys.toExponential(1)} sci ${s.science.toExponential(1)} ${JSON.stringify(Object.fromEntries(Object.entries(s.civ.res).map(([k, v]) => [k[0], Math.round(v)])))}  zone ${s.fleet.maxZone + 1}  novas +${novasThisLog}  maxed ${maxed}/${NODES.length}`,
    );
    novasThisLog = 0;
    if (process.env.DEBUG) console.log(`         entropy ${fmt(s.entropy)} evap ${lv(s, "evaporation")} wormhole ${lv(s, "wormhole")} egg ${lv(s, "egg")}`);
    if (civUnlocked(s)) console.log(`         queue ${s.civ.queue.join(",")} | ${JSON.stringify(civStats(s).counts)}`);
  }
}
