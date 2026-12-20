// Autopilot bot: flies the real physics through rings, drops and landing.
// Proves each sortie is winnable and measures the bot win-rate per sortie.
import { PLANES, SORTIES, clamp } from '../game/src/config.js';
import { newPlane, stepPlane } from '../game/src/flight.js';
import { newSortie, stepSortie, dropCrate, dropWater, snapPhoto, framingOf, objectiveOf } from '../game/src/missions.js';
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
  if (def.id === 'dash') Object.assign(plane, { x: 60, y: 150, z: -420, heading: 0.45 });
  if (def.id === 'photo') Object.assign(plane, { x: -160, y: 215, z: 1250, heading: 0.34 });
  if (def.id === 'fire') Object.assign(plane, { x: 380, y: 170, z: 1280, heading: 1.15 });
  if (def.id === 'tour') Object.assign(plane, { x: 0, y: 210, z: 980, heading: 0 });
  let droppedAt = -9, goAround = false;
  for (let t = 0; t < 420 && !sortie.done; t += 1 / 30) {
    let target = objectiveOf(sortie, t);
    if (def.id === 'landing' && sortie.idx >= sortie.targets.length) {
      // Final approach northbound onto runway 36: fly the PAPI glidepath
      // (touchdown z=520, slope 0.055) at ~165 km/h, flare over the numbers.
      if (plane.z < 300 && plane.y > 34) goAround = true;
      if (goAround && plane.z > 1150) goAround = false;
      if (goAround) target = { x: 0, y: 190, z: 1450 }; // go around, regroup south
      else target = { x: 0, y: 19 + Math.max(0, plane.z - 520) * 0.055, z: 520 };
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
    if (def.id === 'photo' && framingOf(sortie, plane) > 0.62) snapPhoto(sortie, plane);
    if (def.id === 'fire') {
      // Scoop run: stay high until close to the sea point, then skim.
      if (sortie.tank < 85 && Math.hypot(target.x - plane.x, target.z - plane.z) > 750) target = { ...target, y: 165 };
      else if (sortie.tank < 85) target = { ...target, y: 20 };
      const f = sortie.fires[sortie.doused];
      if (f && sortie.tank >= 85) {
        const dx = f.x - plane.x, dz = f.z - plane.z;
        const ahead = Math.hypot(dx, dz);
        const fwd = Math.sin(plane.heading) * dx - Math.cos(plane.heading) * dz;
        if (ahead < 300 && ahead > 120 && fwd > ahead * 0.82 && plane.y > 110) dropWater(sortie, plane);
      }
    }
    const inp = steer(plane, target);
    if (def.id === 'fire' && sortie.tank < 85) inp.pitch = clamp((20 - plane.y) / 110, -0.34, 0.42); // committed scoop dive
    if (def.id === 'fire' && sortie.tank < 85 && plane.y < 42) inp.pitch = Math.max(inp.pitch, clamp((20 - plane.y) / 60, -0.08, 0.3)); // skim floor
    if (def.id === 'fire' && sortie.tank >= 85) inp.pitch = clamp((185 - plane.y) / 130, -0.4, 0.55);
    if (def.id === 'landing' && sortie.idx >= 2) {
      // Speed discipline: hold ~46 m/s on final, pitch tracks the glidepath.
      const wantThr = clamp(0.42 + (46 - plane.speed) * 0.02, 0.18, 0.85);
      inp.throttleDelta = clamp((wantThr - plane.throttle) * 3, -0.9, 0.9);
      inp.boost = false;
      if (!goAround && sortie.idx >= sortie.targets.length) {
        const glideY = 20 + Math.max(0, plane.z - 560) * 0.055;
        // Pitch input is scaled 0.42 by the flight model: -0.13 input ≈ -2.6 m/s sink.
        inp.pitch = clamp((glideY - plane.y) / 120 - 0.13, -0.5, 0.35);
        if (plane.y < 46) inp.pitch = clamp(inp.pitch, -0.19, 0.22); // flare: sink under 3.8 m/s
        if (plane.z < 640 && plane.y < 32) inp.pitch = -0.15; // settle onto the strip
        inp.roll = clamp(clamp(-plane.x / 70, -0.6, 0.6) + clamp(-Math.sin(plane.heading) * 1.4, -0.5, 0.5), -1, 1);
      }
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
  return { won: sortie.won, score: sortie.score, idx: sortie.idx, delivered: sortie.delivered, doused: sortie.doused, feats: sortie.feats, hull: Math.round(plane.hull), fuel: Math.round(plane.fuel), t: Math.round(sortie.t), landing: sortie.landing };
}
let fails = 0;
for (let si = 0; si < SORTIES.length; si++) {
  const r = flySortie(si, PLANES[0]);
  console.log(`${SORTIES[si].name}: won=${r.won} score=${r.score} objectives=${SORTIES[si].id === 'drop' ? r.delivered + '/3' : SORTIES[si].id === 'fire' ? r.doused + '/3' : r.idx} hull=${r.hull} fuel=${r.fuel} t=${r.t}s feats=${r.feats.length}${r.landing ? ' landing=' + r.landing.score + ' ' + r.landing.word : ''}`);
  if (!r.won) fails++;
}
// Win-rate across planes and skill levels (balance evidence).
let wins = 0, runs = 0;
for (const p of PLANES) for (let si = 0; si < SORTIES.length; si++) for (const skill of [1, 0.82]) {
  runs++; if (flySortie(si, p, skill).won) wins++;
}
console.log(`bot win-rate: ${wins}/${runs} = ${(100 * wins / runs).toFixed(0)}% across ${PLANES.length} planes × ${SORTIES.length} sorties × 2 skills`);
if (fails) { console.log('BOT GATE FAILED'); process.exit(1); }
console.log(`BOT GATE PASS — all ${SORTIES.length} sorties winnable by autopilot`);
