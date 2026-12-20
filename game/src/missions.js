// Sortie objectives: ring threading, crate drops, graded landing, scoring.
import { TUNING, clamp } from './config.js';
import { RINGS, GATES, DASH, PHOTOS, FIRES, TOUR, THERMALS, LANDMARKS, shipAt, terrainHeight, dist3 } from './world.js';
import { gradeLanding, forwardVec } from './flight.js';

// Mara, harbour master of Port Lantern, talks you through every sortie.
export const RADIO_START = {
  rings: '“Lanterns are lit, love.\nThread them clean for me.”',
  drop: '“Fever ship is signalling.\nThree crates, mind the gusts.”',
  landing: '“Wind is kind tonight.\nGrease her onto three-six.”',
  dash: '“Harbour sprint! Buzz my\nlighthouse and I will wave.”',
  photo: '“Aurora is out, postcard\nweather. Frame my coast.”',
};
RADIO_START.fire = '“Pinewood burns. Scoop the sea!”';
RADIO_START.tour = '“Grand tour — ten lanterns!”';
export function award(s, feat) { if (!s.feats.includes(feat)) s.feats.push(feat); }
export function newSortie(sortieDef) {
  const targets = sortieDef.id === 'rings' ? RINGS : sortieDef.id === 'landing' ? GATES
    : sortieDef.id === 'dash' ? DASH : sortieDef.id === 'photo' ? PHOTOS
    : sortieDef.id === 'tour' ? TOUR : [];
  return {
    def: sortieDef, t: 0, score: 0, idx: 0, targets,
    cratesLeft: sortieDef.id === 'drop' ? 5 : 0, delivered: 0, crates: [],
    banner: sortieDef.name.toUpperCase(), bannerSub: sortieDef.brief, bannerT: 5,
    radio: RADIO_START[sortieDef.id] || '', flashT: 0, photos: [],
    done: false, won: false, note: '', landing: null, bestCombo: 0, combo: 0, clean: 0, buzzed: new Set(),
    tank: 0, doused: 0, drops: [], scooping: false, feats: [], thermalT: 0,
    fires: FIRES.map((f) => ({ ...f, out: false })),
  };
}
export function objectiveOf(s, time) {
  if (s.def.id === 'drop') { const ship = shipAt(time); return { x: ship.x, y: 26, z: ship.z, label: 'FEVER SHIP' }; }
  if (s.def.id === 'fire') {
    const f = s.fires[s.doused];
    if (!f) return { x: 0, y: 120, z: 350, label: 'HOME FIELD' };
    return s.tank >= 85
      ? { x: f.x, y: 185, z: f.z, label: `DOUSE ${s.doused + 1}/3 · ${f.name}` }
      : { x: f.sx, y: 16, z: f.sz, label: `SCOOP THE SEA · TANK ${Math.round(s.tank)}%` };
  }
  const t = s.targets[s.idx];
  return t ? { ...t, label: s.def.id === 'rings' ? `RING ${s.idx + 1}/8` : s.def.id === 'dash' ? `CHECKPOINT ${s.idx + 1}/6`
    : s.def.id === 'tour' ? `LANTERN ${s.idx + 1}/10`
    : s.def.id === 'photo' ? `PHOTO ${s.idx + 1}/5 · ${t.name}` : `GATE ${s.idx + 1}/3` } : { x: 0, y: 19, z: 350, label: 'RUNWAY 36' };
}
// Release the belly tank: a falling curtain that douses the blaze it lands on.
export function dropWater(s, plane) {
  if (s.def.id !== 'fire' || s.done || s.tank < 45) return null;
  const f = forwardVec(plane);
  const drop = { x: plane.x, y: plane.y - 6, z: plane.z, vx: f.x * plane.speed * 0.8, vz: f.z * plane.speed * 0.8, vy: -4, landed: false };
  s.drops.push(drop); s.tank = 0;
  s.banner = 'WATER AWAY'; s.bannerSub = 'Curtain falling — hold her steady, watch it land.';
  s.bannerT = 2.2;
  return drop;
}
// Framing quality 0..1: close to the ideal camera point AND nose on subject.
export function framingOf(s, plane) {
  const t = s.targets[s.idx];
  if (!t || s.def.id !== 'photo') return 0;
  const d = dist3(plane, t);
  const bearing = Math.atan2(t.sx - plane.x, -(t.sz - plane.z));
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return clamp((1 - d / 460) * 0.72 + Math.max(0, 1 - Math.abs(rel) / 1.1) * 0.28, 0, 1);
}
export function snapPhoto(s, plane) {
  if (s.def.id !== 'photo' || s.done) return null;
  const t = s.targets[s.idx];
  if (!t) return null;
  const q = framingOf(s, plane);
  s.flashT = 0.45;
  if (q < 0.34) {
    s.banner = 'TOO FAR — FRAME IT CLOSER';
    s.bannerSub = `Get inside the viewfinder ring, nose on ${t.name.toLowerCase()}.`;
    s.bannerT = 2.2; s.radio = '“Blurry, love. Closer,\nand point her at it.”';
    return 'photo-miss';
  }
  const pts = Math.round(420 + q * 780);
  const word = q > 0.82 ? 'POSTCARD PERFECT' : q > 0.62 ? 'SHARP' : 'IN FRAME';
  s.score += pts; s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
  if (q > 0.82) { s.clean++; award(s, 'POSTCARD PERFECT'); }
  s.photos.push({ name: t.name, q: Math.round(q * 100), pts });
  s.banner = `${word} — ${t.name} +${pts}`;
  s.bannerSub = `Framing ${Math.round(q * 100)}% · ${s.idx + 1}/5 postcards for Mara.`;
  s.bannerT = 2.8;
  s.radio = q > 0.82 ? '“Oh, that one goes on\nthe harbour wall!”' : '“Got it. Next landmark,\nkeep her steady.”';
  s.idx++;
  if (s.idx >= s.targets.length) finish(s, plane, true, 'Five postcards under the aurora. Mara pins them over the harbour office desk.');
  return 'photo-hit';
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
  s.t += dt; s.bannerT = Math.max(0, s.bannerT - dt); s.flashT = Math.max(0, s.flashT - dt);
  // Rings / gates / checkpoints (photo targets are framed, not threaded)
  const target = s.def.id === 'photo' ? null : s.targets[s.idx];
  if (target && dist3(plane, target) < TUNING.ringRadius) {
    const off = dist3(plane, target);
    const clean = off < 13;
    s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
    if (clean) { s.clean++; award(s, 'CLEAN CENTRE'); plane.boost = clamp(plane.boost + TUNING.boostRefill, 0, 100); }
    const pts = 300 + (clean ? 250 : 0) + s.combo * 40;
    s.score += pts; s.idx++;
    s.banner = clean ? 'CLEAN CENTRE +' + pts : 'THREADED +' + pts;
    s.bannerSub = clean ? 'Boost refilled. The lanterns approve.' : 'Through — centre it for bonus + boost.';
    s.bannerT = 2.4; events.push(clean ? 'ring-clean' : 'ring');
    if (s.idx >= s.targets.length && s.def.id === 'rings') finish(s, plane, true, 'Every lantern lit. The coast glows behind you.');
    if (s.idx >= s.targets.length && s.def.id === 'dash') finish(s, plane, true, 'Harbour sprint done. The fleet salutes with every lamp aboard.');
    if (s.idx >= s.targets.length && s.def.id === 'tour') finish(s, plane, true, 'Ten lanterns, eleven islands, one coast. Mara logs the grand tour complete.');
  }
  // Near-miss buzz bonuses: skim a landmark close and fast, once each.
  for (const lm of LANDMARKS) {
    const d = dist3(plane, lm);
    if (d < 95 && d > 26 && plane.speed > 55 && !s.buzzed.has(lm.name)) {
      s.buzzed.add(lm.name); s.score += 200; s.combo++; award(s, 'LANDMARK BUZZ');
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
      if (bull) award(s, 'BULLSEYE DROP');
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
  // Pinewood Fire: skim the sea to scoop, drop the curtain on each blaze.
  if (s.def.id === 'fire') {
    const overSea = terrainHeight(plane.x, plane.z) < 2;
    s.scooping = overSea && plane.y < 34 && plane.y > 5 && plane.speed > 38 && s.tank < 100;
    if (s.scooping) {
      s.tank = clamp(s.tank + dt * 82, 0, 100);
      award(s, 'SEA SCOOP');
      if (s.tank >= 100) { award(s, 'FULL TANK'); s.banner = 'TANK FULL — CLIMB TO THE BLAZE'; s.bannerSub = 'SPACE drops the curtain. Lead the fire, wind pushes it.'; s.bannerT = 2.6; s.radio = '“Tank full! Drown that blaze!”'; }
    }
    for (const d of s.drops) {
      if (d.landed) continue;
      d.vy = Math.max(-46, d.vy - 38 * dt);
      d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt;
      d.vx *= (1 - dt * 0.5); d.vz *= (1 - dt * 0.5);
      if (d.y <= Math.max(3, terrainHeight(d.x, d.z))) {
        d.landed = true;
        const f = s.fires[s.doused];
        const dist = f ? Math.hypot(d.x - f.x, d.z - f.z) : 9999;
        if (f && dist < 205) {
          f.out = true; s.doused++; award(s, 'BLAZE DOUSED');
          const pts = Math.round(1150 - dist * 2.2);
          s.score += pts; s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
          s.banner = `BLAZE DOUSED +${pts}`;
          s.bannerSub = dist < 70 ? 'Dead centre — steam, then silence. ' + s.doused + '/3 out.' : 'Edge of the curtain caught it. ' + s.doused + '/3 out.';
          s.bannerT = 3; s.radio = '“Steam! Beautiful work, love.”';
          events.push('douse');
          if (s.doused >= 3) finish(s, plane, true, 'Three blazes drowned. The pinewood steams, then smells of rain.');
        } else {
          s.combo = 0;
          s.banner = 'CURTAIN MISSED THE BLAZE'; s.bannerSub = 'Scoop again — drop earlier, lead the fire.';
          s.bannerT = 2.8; events.push('douse-miss');
        }
      }
    }
  }
  // Thermals on the grand tour: free height inside the rising column.
  if (s.def.id === 'tour') {
    for (const th of THERMALS) {
      if (Math.hypot(plane.x - th.x, plane.z - th.z) < th.r && plane.y < 520) {
        plane.y += 15 * dt; s.thermalT += dt;
        if (s.thermalT > 1.2) award(s, 'THERMAL RIDE');
        if (!s.thermalMsg || s.t - s.thermalMsg > 14) {
          s.thermalMsg = s.t;
          s.banner = 'THERMAL — FREE HEIGHT'; s.bannerSub = 'Rising air under the wing. Ease the throttle, save the heat.';
          s.bannerT = 2.4; events.push('thermal');
        }
      }
    }
  }
  if (s.combo >= 5) award(s, 'COMBO ×5');
  if (plane.y < 34 && plane.speed > 72 && terrainHeight(plane.x, plane.z) < 2) award(s, 'LOW PASS');
  if (plane.flaps && plane.speed * 3.6 < 150 && !plane.stalled && plane.y > 30) award(s, 'FEATHER TOUCH');
  // Landing sortie touchdown
  if (flightEvent?.event === 'touchdown' && s.def.id === 'landing' && s.idx >= s.targets.length) {
    s.landing = gradeLanding(flightEvent.sink, flightEvent.kmh, plane.x);
    if (s.landing.score >= 88) award(s, 'GREASED LANDING');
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
