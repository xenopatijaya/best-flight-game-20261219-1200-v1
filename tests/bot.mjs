// Autopilot bot: flies the real physics through rings, drops and landing.
// Proves each sortie is winnable and measures the bot win-rate per sortie.
import { PLANES, SORTIES, clamp } from '../game/src/config.js';
import { newPlane, stepPlane } from '../game/src/flight.js';
import { newSortie, stepSortie, dropCrate, objectiveOf } from '../game/src/missions.js';
import { shipAt } from '../game/src/world.js';

function steer(plane, target) {
  const bearing = Math.atan2(target.x - plane.x, -(target.z - plane.z));
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const roll = clamp(rel * 1.5, -1, 1);
  const dy = (target.y ?? plane.y) - plane.y;
  const pitch = clamp(dy / 230, -0.55, 0.55);
  return { roll, pitch, throttleDelta: plane.throttle < 0.86 ? 0.6 : 0, boost: Math.abs(rel) < 0.12 && dy > -30 };
}
function flySortie(si, planeDef, skill = 1) {
  const def = SORTIES[si];
  const plane = newPlane(planeDef, def.fuel);
  const sortie = newSortie(def);
  if (def.id === 'drop') Object.assign(plane, { x: -620, y: 300, z: -1250, heading: 0 });
  if (def.id === 'landing') Object.assign(plane, { x: 900, y: 320, z: -900, heading: -0.7 });
  let droppedAt = -9, goAround = false;
  for (let t = 0; t < 420 && !sortie.done; t += 1 / 30) {
    let target = objectiveOf(sortie, t);
    if (def.id === 'landing' && sortie.idx >= sortie.targets.length) {
      // Final approach northbound onto runway 36, bleed to ~170 km/h, flare.
      if (plane.z < -120 && plane.y > 30) goAround = true;
      if (goAround && plane.z > 950) goAround = false;
      if (goAround) target = { x: 0, y: 175, z: 1350 }; // go around, regroup south
      else if (plane.y > 35) target = { x: 0, y: -46, z: -600 }; // steep final
      else target = { x: 0, y: 12, z: -600 }; // flare: level off, settle onto the strip
      plane.throttle = clamp(plane.throttle - 0.006, 0.34, 1);
    }
    if (def.id === 'drop') {
      const ship = shipAt(t);
      // Fly a pattern: regroup south of the ship, then a straight northbound run.
      const aligned = Math.abs(plane.x - ship.x) < 170 && plane.z > ship.z + 240;
      target = aligned || (plane.z > ship.z && Math.abs(plane.x - ship.x) < 300)
        ? { x: ship.x + 95, y: 215, z: ship.z + 30 }
        : { x: ship.x + 95, y: 235, z: ship.z + 820 };
      const dx = ship.x - plane.x, dz = ship.z - plane.z;
      const ahead = Math.hypot(dx, dz);
      const fwd = Math.sin(plane.heading) * dx - Math.cos(plane.heading) * dz;
      if (ahead < 230 && ahead > 130 && Math.abs(dx) < 75 && fwd > ahead * 0.8 && t - droppedAt > 9 && sortie.cratesLeft > 0) {
        dropCrate(sortie, plane); droppedAt = t;
        if (process.env.DEBUG) console.log(`DROP t=${t.toFixed(1)} plane=${plane.x.toFixed(0)},${plane.y.toFixed(0)},${plane.z.toFixed(0)} ship=${ship.x.toFixed(0)},${ship.z.toFixed(0)} ahead=${ahead.toFixed(0)}`);
      }
    }
    const inp = steer(plane, target);
    if (def.id === 'landing' && sortie.idx >= 2) {
      inp.throttleDelta = plane.throttle > 0.30 ? -0.8 : 0;
      if (!goAround) inp.roll = clamp(inp.roll + clamp(-plane.x / 55, -0.75, 0.75), -1, 1);
    }
    if (skill < 1) { inp.roll *= skill; inp.pitch *= skill; }
    const ev = stepPlane(plane, inp, 1 / 30, t, def.wind);
    stepSortie(sortie, plane, 1 / 30, t, ev);
    if (process.env.DEBUG && def.id !== 'rings' && Math.round(t * 30) % 300 === 0)
      console.log(`t=${t.toFixed(0)} idx=${sortie.idx} delivered=${sortie.delivered} crates=${sortie.cratesLeft} pos=${plane.x.toFixed(0)},${plane.y.toFixed(0)},${plane.z.toFixed(0)} hdg=${(plane.heading * 57.3).toFixed(0)} spd=${(plane.speed * 3.6).toFixed(0)}`);
    if (process.env.DEBUG && ev.event) console.log(' EV', t.toFixed(1), ev.event);
    if (process.env.DEBUG) for (const c of sortie.crates) if (c.landed && !c.logged) { c.logged = 1; const sh = shipAt(t); console.log(` crate landed ${c.x.toFixed(0)},${c.z.toFixed(0)} ship ${sh.x.toFixed(0)},${sh.z.toFixed(0)} dist ${Math.hypot(c.x - sh.x, c.z - sh.z).toFixed(0)} hit=${c.hit}`); }
    if (plane.crashed) break;
  }
  return { won: sortie.won, score: sortie.score, idx: sortie.idx, delivered: sortie.delivered, hull: Math.round(plane.hull), fuel: Math.round(plane.fuel), t: Math.round(sortie.t), landing: sortie.landing };
}
let fails = 0;
for (let si = 0; si < 3; si++) {
  const r = flySortie(si, PLANES[0]);
  console.log(`${SORTIES[si].name}: won=${r.won} score=${r.score} objectives=${SORTIES[si].id === 'drop' ? r.delivered + '/3' : r.idx} hull=${r.hull} fuel=${r.fuel} t=${r.t}s${r.landing ? ' landing=' + r.landing.score + ' ' + r.landing.word : ''}`);
  if (!r.won) fails++;
}
// Win-rate across planes and skill levels (balance evidence).
let wins = 0, runs = 0;
for (const p of PLANES) for (let si = 0; si < 3; si++) for (const skill of [1, 0.82]) {
  runs++; if (flySortie(si, p, skill).won) wins++;
}
console.log(`bot win-rate: ${wins}/${runs} = ${(100 * wins / runs).toFixed(0)}% across 3 planes × 3 sorties × 2 skills`);
if (fails) { console.log('BOT GATE FAILED'); process.exit(1); }
console.log('BOT GATE PASS — all 3 sorties winnable by autopilot');
