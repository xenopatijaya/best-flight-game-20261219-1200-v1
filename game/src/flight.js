// Flight model: throttle/turn discipline, stall, boost, fuel, hull, landings.
// Pure and DOM-free so the bot harness can fly the same physics headless.
import { TUNING, clamp, lerp, kmh } from './config.js';
import { terrainHeight, onRunway, gustAt } from './world.js';

export function newPlane(planeDef, fuel) {
  return {
    x: 0, y: 150, z: 900, heading: 0, pitch: 0.02, bank: 0,
    speed: 52, throttle: 0.72, fuel, hull: planeDef.hull, boost: 70,
    vy: 0, stalled: false, boosting: false, grounded: false, crashed: false,
    def: planeDef, prop: 0, gForce: 1, heat: 18, overheated: false, flaps: false,
  };
}
export const forwardVec = (p) => ({ x: Math.sin(p.heading), z: -Math.cos(p.heading) });
export const headingDeg = (p) => ((p.heading * 180 / Math.PI) % 360 + 360) % 360;

// input: {roll:-1..1, pitch:-1..1, throttleDelta, boost:bool}
export function stepPlane(p, input, dt, time, windStrength) {
  if (p.crashed) return { event: null };
  const gust = gustAt(time, windStrength);
  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  // Engine heat: boost and firewall throttle cook her; cruise air cools her.
  // Overheat caps power and kills boost until she drops back under 55.
  p.heat = clamp(p.heat + dt * (p.boosting ? 11 : p.throttle > 0.93 ? 5 : -10), 0, 100);
  if (p.heat >= 100) p.overheated = true;
  if (p.overheated && p.heat < 55) p.overheated = false;
  p.boosting = !!input.boost && p.boost > 1 && p.fuel > 0 && !p.overheated;
  if (p.boosting) p.boost = Math.max(0, p.boost - TUNING.boostDrain * dt);
  const topMs = (p.def.topKmh / 3.6) * (p.flaps ? 0.82 : 1);
  const power = p.fuel > 0 ? Math.min(p.throttle, p.overheated ? 0.55 : 1) : 0;
  const target = 14 + power * (topMs - 14) + (p.boosting ? 26 : 0) - Math.sin(p.pitch) * 34;
  p.speed = lerp(p.speed, clamp(target, 9, topMs + 30), 1 - Math.exp(-dt * 0.55));
  // Flaps (F): stall speed drops 26 km/h and she floats — at a drag price.
  p.stalled = kmh(p.speed) < TUNING.stallKmh - (p.flaps ? 26 : 0) && !p.grounded;
  const authority = clamp(kmh(p.speed) / 220, 0.35, 1.15) * p.def.agility;
  const targetBank = clamp((input.roll || 0), -1, 1) * 1.05;
  p.bank = lerp(p.bank, targetBank, 1 - Math.exp(-dt * 3.2));
  p.heading += Math.tan(p.bank) * 9.81 / Math.max(24, p.speed) * dt * 2.0;
  const pitchIn = clamp(input.pitch || 0, -1, 1);
  p.pitch = clamp(lerp(p.pitch, pitchIn * 0.42, 1 - Math.exp(-dt * 2.4)), -0.55, 0.5);
  if (p.stalled) p.pitch = lerp(p.pitch, -0.38, 1 - Math.exp(-dt * 1.8));
  p.gForce = 1 / Math.max(0.42, Math.cos(p.bank));
  const f = forwardVec(p);
  const sink = p.stalled ? 9.5 : 0;
  p.vy = Math.sin(p.pitch) * p.speed * authority - sink + gust.lift + (p.flaps && !p.stalled ? 2.2 : 0);
  p.x += (f.x * p.speed * Math.cos(p.pitch) + gust.x * 0.55) * dt;
  p.z += (f.z * p.speed * Math.cos(p.pitch) + gust.z * 0.55) * dt;
  p.y += p.vy * dt;
  p.y = Math.min(p.y, 980);
  p.fuel = Math.max(0, p.fuel - dt * (0.1 + power * 0.58 + (p.boosting ? 0.55 : 0)));
  p.prop += dt * (6 + power * 46);
  p.grounded = false;
  const ground = terrainHeight(p.x, p.z);
  if (p.y <= ground + 4.6) {
    const gentle = kmh(p.speed) <= TUNING.landingMaxKmh && p.vy >= -TUNING.landingMaxSink && Math.abs(p.bank) < 0.24;
    if (onRunway(p.x, p.z) && gentle && Math.abs(Math.sin(p.heading)) < 0.35) {
      p.y = ground + 3.2; p.grounded = true;
      p.speed = Math.max(0, p.speed - dt * 16);
      return { event: 'touchdown', sink: p.vy, kmh: kmh(p.speed) };
    }
    if (ground < 2 && kmh(p.speed) < 165 && p.vy >= -3.4 && Math.abs(p.bank) < 0.3) {
      // Seaplane water landing: survivable, slow, can take off again.
      p.y = 3.2; p.grounded = true; p.speed = Math.max(0, p.speed - dt * 9);
      if (power > 0.85) { p.y += dt * 7; p.grounded = false; }
      return { event: 'splashdown' };
    }
    const dmg = clamp((kmh(p.speed) - 120) * 0.55 + Math.max(0, -p.vy - 3) * 9, 18, 130);
    p.hull -= dmg; p.y = ground + 3.2; p.speed *= 0.42; p.pitch = 0; p.bank *= 0.3;
    if (p.hull <= 0) { p.crashed = true; return { event: 'crashed', damage: dmg }; }
    return { event: 'hard-impact', damage: Math.round(dmg) };
  }
  return { event: null };
}

export function gradeLanding(sink, speedKmh, centreOffset) {
  const score = clamp(100 - Math.max(0, -sink - 0.6) * 16 - Math.max(0, speedKmh - 150) * 0.55 - Math.abs(centreOffset) * 1.1, 0, 100);
  const word = score >= 88 ? 'GREASED IT' : score >= 72 ? 'SMOOTH' : score >= 52 ? 'FIRM' : score >= 32 ? 'ROUGH' : 'ARRIVAL, BARELY';
  return { score: Math.round(score), word };
}
