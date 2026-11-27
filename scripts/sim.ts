// Headless pacing check: a greedy bot plays the game and logs milestones.
// Run: npx tsx scripts/sim.ts [hours] [taps/s] [minutes of tapping]
import { NODES } from "../src/game/nodes";
import { LABS, SHIPS, ZONES } from "../src/game/content";
import {
  allocate, applyTap, autoEquip, blackHole, forgeAll, buy, canBuy, cost, darkGain, labUnlocked, lv, newGame, setShip, setZone, shipUnlocked,
  entropyGain, stats, galaxy, civUnlocked, sysState, slotCount, canScan, scan, canColonize, colonize, canBuild, startBuild, civStats, supernova, tick, type GameState,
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
    options.sort((a, b) => cost(a, lv(s, a.id)) / (s[a.currency] + 1) - cost(b, lv(s, b.id)) / (s[b.currency] + 1));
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

  // civ: colonize, scan the frontier, fill empty slots (mines first, then labs, habitats)
  if (civUnlocked(s) && t % 10 === 0) {
    const g = galaxy(s);
    for (const x of g.systems) if (canColonize(s, x.id)) s = colonize(s, x.id);
    const frontier = g.systems.filter((x) => canScan(s, x.id));
    if (frontier.length) s = scan(s, frontier[0].id);
    const c = civStats(s).counts;
    for (const x of g.systems) {
      const ss = sysState(s, x.id);
      if (!ss.owned || ss.build) continue;
      const slot = Array.from({ length: slotCount(s, x.id) }, (_, i) => i).find((i) => !(ss.buildings ?? [])[i]);
      if (slot === undefined) continue;
      const pick = c.mine <= c.lab * 1.5 ? "mine" : c.habitat < c.lab / 2 ? "habitat" : "lab";
      if (canBuild(s, x.id, slot, pick)) s = startBuild(s, x.id, slot, pick);
    }
  }

  if (lv(s, "hangar")) {
    const z = bestZone(st);
    if (s.fleet.zone !== z) s = setZone(s, z);
  }

  // prestige when it would at least grow the layer's total by half
  const sg = entropyGain(s);
  if (sg >= 1 && sg >= 0.5 * s.entropyTotal) {
    mark(t, `bh${s.blackHoles + 1}`, `BLACK HOLE #${s.blackHoles + 1}: +${sg} entropy (total ${s.entropyTotal + sg})`);
    s = blackHole(s);
  }
  const dg = darkGain(s);
  if (dg >= 1 && dg >= 0.5 * s.darkTotal) {
    if (s.supernovas < 5) mark(t, `nova${s.supernovas + 1}`, `supernova #${s.supernovas + 1}: +${dg} dark (total ${s.darkTotal + dg})`);
    novasThisLog++;
    s = supernova(s);
  }

  s = tick(s, DT);

  if (lv(s, "lab")) mark(t, "lab", "research lab");
  if (lv(s, "hangar")) mark(t, "hangar", "hangar");
  if (lv(s, "collapse")) mark(t, "collapse", "collapse bought");
  if (lv(s, "observatory")) mark(t, "observatory", "observatory");
  if (lv(s, "horizon")) mark(t, "horizon", "event horizon bought");
  if (civUnlocked(s)) mark(t, "civ", "star charts");
  for (const n of [2, 5, 10, 20, 36]) if (civStats(s).colonies >= n) mark(t, `col${n}`, `${n} colonies`);
  for (let i = 1; i < ZONES.length; i++) if (s.fleet.maxZone >= i) mark(t, `zone${i}`, `sector ${i + 1} unlocked`);
  for (const layer of ["run", "dark", "entropy", "civ"] as const) {
    const ns = NODES.filter((n) => n.layer === layer);
    if (ns.every((n) => lv(s, n.id) >= n.max)) mark(t, `max-${layer}`, `all ${layer} nodes maxed`);
  }
  if (t % 3600 === 0 && t > 0) {
    const maxed = NODES.filter((n) => lv(s, n.id) >= n.max).length;
    console.log(
      `${fmtT(t).padStart(7)}  · e/s ${stats(s).energyPerSec.toExponential(1)}  dark ${s.darkTotal}  entropy ${s.entropyTotal}  ` +
        `col ${civStats(s).colonies} alloys ${s.alloys.toFixed(0)}  zone ${s.fleet.maxZone + 1}  novas +${novasThisLog}  maxed ${maxed}/${NODES.length}`,
    );
    novasThisLog = 0;
  }
}
