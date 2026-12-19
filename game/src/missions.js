// Sortie objectives: ring threading, crate drops, graded landing, scoring.
import { TUNING, clamp } from './config.js';
import { RINGS, GATES, DASH, LANDMARKS, shipAt, terrainHeight, dist3 } from './world.js';
import { gradeLanding, forwardVec } from './flight.js';

export function newSortie(sortieDef) {
  const targets = sortieDef.id === 'rings' ? RINGS : sortieDef.id === 'landing' ? GATES : sortieDef.id === 'dash' ? DASH : [];
  return {
    def: sortieDef, t: 0, score: 0, idx: 0, targets,
    cratesLeft: sortieDef.id === 'drop' ? 5 : 0, delivered: 0, crates: [],
    banner: sortieDef.name.toUpperCase(), bannerSub: sortieDef.brief, bannerT: 5,
    done: false, won: false, note: '', landing: null, bestCombo: 0, combo: 0, clean: 0, buzzed: new Set(),
  };
}
export function objectiveOf(s, time) {
  if (s.def.id === 'drop') { const ship = shipAt(time); return { x: ship.x, y: 26, z: ship.z, label: 'FEVER SHIP' }; }
  const t = s.targets[s.idx];
  return t ? { ...t, label: s.def.id === 'rings' ? `RING ${s.idx + 1}/8` : s.def.id === 'dash' ? `CHECKPOINT ${s.idx + 1}/6` : `GATE ${s.idx + 1}/3` } : { x: 0, y: 19, z: 350, label: 'RUNWAY 36' };
}

export function dropCrate(s, plane) {
  if (s.cratesLeft <= 0) return null;
  s.cratesLeft--;
  const f = forwardVec(plane);
  const crate = { x: plane.x, y: plane.y - 4, z: plane.z, vx: f.x * plane.speed * 0.82, vz: f.z * plane.speed * 0.82, vy: plane.vy * 0.4, spin: 0, landed: false, hit: false };
  s.crates.push(crate);
  return crate;
}

export function stepSortie(s, plane, dt, time, flightEvent) {
  const events = [];
  if (s.done) return events;
  s.t += dt; s.bannerT = Math.max(0, s.bannerT - dt);
  // Rings / gates
  const target = s.targets[s.idx];
  if (target && dist3(plane, target) < TUNING.ringRadius) {
    const off = dist3(plane, target);
    const clean = off < 13;
    s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
    if (clean) { s.clean++; plane.boost = clamp(plane.boost + TUNING.boostRefill, 0, 100); }
    const pts = 300 + (clean ? 250 : 0) + s.combo * 40;
    s.score += pts; s.idx++;
    s.banner = clean ? 'CLEAN CENTRE +' + pts : 'THREADED +' + pts;
    s.bannerSub = clean ? 'Boost refilled. The lanterns approve.' : 'Through — centre it for bonus + boost.';
    s.bannerT = 2.4; events.push(clean ? 'ring-clean' : 'ring');
    if (s.idx >= s.targets.length && s.def.id === 'rings') finish(s, plane, true, 'Every lantern lit. The coast glows behind you.');
    if (s.idx >= s.targets.length && s.def.id === 'dash') finish(s, plane, true, 'Harbour sprint done. The fleet salutes with every lamp aboard.');
  }
  // Near-miss buzz bonuses: skim a landmark close and fast, once each.
  for (const lm of LANDMARKS) {
    const d = dist3(plane, lm);
    if (d < 95 && d > 26 && plane.speed > 55 && !s.buzzed.has(lm.name)) {
      s.buzzed.add(lm.name); s.score += 200; s.combo++;
      s.bestCombo = Math.max(s.bestCombo, s.combo);
      s.banner = lm.name + ' +200'; s.bannerSub = 'Near miss. The keeper is still waving — or shaking a fist.';
      s.bannerT = 2.4; events.push('buzz');
    }
  }
  // Crates
  for (const c of s.crates) {
    if (c.landed) continue;
    c.vy = Math.max(-21, c.vy - 24 * dt); // parachute terminal velocity
    // Lantern-guided fins: the crate steers gently toward the ship's lamp.
    const shipNow = shipAt(time);
    const gd = Math.hypot(shipNow.x - c.x, shipNow.z - c.z);
    if (gd < 340 && gd > 4) {
      c.vx += ((shipNow.x - c.x) / gd) * 13 * dt;
      c.vz += ((shipNow.z - c.z) / gd) * 13 * dt;
    }
    c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.spin += dt * 3;
    c.vx *= (1 - dt * 0.45); c.vz *= (1 - dt * 0.45);
    const ship = shipAt(time);
    if (c.y <= 24 && Math.hypot(c.x - ship.x, c.z - ship.z) < TUNING.dropTargetRadius) {
      c.landed = true; c.hit = true; c.y = 24; s.delivered++;
      const bull = Math.hypot(c.x - ship.x, c.z - ship.z) < 16;
      const pts = bull ? 900 : 600; s.score += pts;
      s.banner = (bull ? 'BULLSEYE DROP +' : 'MEDKIT DELIVERED +') + pts;
      s.bannerSub = `${s.delivered}/3 aboard the fever ship.`;
      s.bannerT = 2.8; events.push('drop-hit');
      if (s.delivered >= 3) finish(s, plane, true, 'Three medkits aboard. The fever ship signals thanks with her lamp.');
    } else if (c.y <= Math.max(2, terrainHeight(c.x, c.z))) {
      c.landed = true; s.combo = 0;
      s.banner = 'CRATE LOST TO THE SWELL'; s.bannerSub = `${s.cratesLeft} crates left — drop earlier, aim upwind.`;
      s.bannerT = 2.6; events.push('drop-miss');
      if (s.cratesLeft <= 0 && s.delivered < 3) finish(s, plane, false, 'Out of crates. The ship still waits in the squall.');
    }
  }
  // Landing sortie touchdown
  if (flightEvent?.event === 'touchdown' && s.def.id === 'landing' && s.idx >= s.targets.length) {
    s.landing = gradeLanding(flightEvent.sink, flightEvent.kmh, plane.x);
    s.score += s.landing.score * 12;
    finish(s, plane, true, `Touchdown graded ${s.landing.score}/100 — ${s.landing.word.toLowerCase()}.`);
    events.push('landed');
  }
  if (flightEvent?.event === 'crashed') finish(s, plane, false, 'Hull gone. The lanterns dim — fly her again.');
  if (plane.fuel <= 0 && plane.speed < 20 && !s.done) finish(s, plane, false, 'Tanks dry and speed gone. Dead-stick to the swell.');
  return events;
}
function finish(s, plane, won, note) {
  s.done = true; s.won = won; s.note = note;
  if (won) s.score += Math.round(plane.fuel * 4 + Math.max(0, plane.hull) * 5 + Math.max(0, s.def.timePar - s.t) * 6);
}
export function medalFor(s) {
  if (!s.won) return '—';
  return s.score >= 5200 ? '★★★' : s.score >= 3800 ? '★★' : '★';
}
