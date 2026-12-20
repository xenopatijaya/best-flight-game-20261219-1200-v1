// Lantern Coast archipelago: islands, home runway, ring course, storm ship.
import { mulberry, clamp } from './config.js';

export const RUNWAY = { x: 0, z0: 60, z1: 640, halfWidth: 36, y: 16, headingDeg: 0 };
export const ISLANDS = [
  { x: 0, z: 360, r: 470, h: 16, name: 'HOME FIELD', sand: '#e8c98a', grass: '#4d9e57', rock: '#7a6a58' },
  { x: -980, z: -620, r: 520, h: 120, name: 'EMBER PEAK', sand: '#e2bd82', grass: '#3e8e52', rock: '#6e5a4e' },
  { x: 1150, z: -780, r: 560, h: 74, name: 'PORT LANTERN', sand: '#ecd096', grass: '#57a75e', rock: '#7a6a58' },
  { x: 420, z: -1750, r: 640, h: 150, name: 'SOLSTICE SPIRE', sand: '#e2bd82', grass: '#478f5c', rock: '#65504a' },
  { x: -1450, z: 520, r: 480, h: 62, name: 'GULL HAVEN', sand: '#ecd096', grass: '#5cab64', rock: '#7a6a58' },
  { x: 1500, z: 760, r: 600, h: 96, name: 'COPPER RIDGE', sand: '#e0b47e', grass: '#4d9e57', rock: '#75584a' },
  { x: -620, z: -2050, r: 520, h: 88, name: 'FEVER REACH', sand: '#e8c98a', grass: '#43915a', rock: '#6e5a4e' },
  { x: 1850, z: -1900, r: 540, h: 130, name: 'DUSK WATCH', sand: '#e2bd82', grass: '#3e8e52', rock: '#65504a' },
  { x: -2100, z: -1150, r: 460, h: 70, name: 'TIDE BELL', sand: '#ecd096', grass: '#57a75e', rock: '#7a6a58' },
  { x: 900, z: 1750, r: 560, h: 84, name: 'SOUTH LANTERN', sand: '#e8c98a', grass: '#4d9e57', rock: '#6e5a4e' },
  { x: -1250, z: 1700, r: 500, h: 58, name: 'POSTMAN CAY', sand: '#ecd096', grass: '#5cab64', rock: '#7a6a58' },
];

export function terrainHeight(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.r) {
      const t = 1 - d / isl.r;
      h = Math.max(h, isl.h * Math.pow(t, 1.35) + (d < isl.r * 0.42 ? isl.h * 0.22 : 0));
    }
  }
  // Flatten the home field plateau and the runway strip.
  const dh = Math.hypot(x, z - 360);
  if (dh < 430) h = Math.min(h, 16 + Math.max(0, dh - 300) * 0.02);
  if (Math.abs(x - RUNWAY.x) < 90 && z > RUNWAY.z0 - 90 && z < RUNWAY.z1 + 90) h = Math.min(h, RUNWAY.y);
  return h;
}
export const onRunway = (x, z) => Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.z0 && z <= RUNWAY.z1;

// Ring course: a sweeping loop that shows off every island.
export const RINGS = [
  { x: 0, y: 150, z: -260 }, { x: -620, y: 210, z: -760 }, { x: -1080, y: 300, z: -1420 },
  { x: -260, y: 360, z: -1980 }, { x: 760, y: 300, z: -1680 }, { x: 1380, y: 220, z: -980 },
  { x: 1420, y: 180, z: -120 }, { x: 720, y: 150, z: 560 },
];
export const GATES = [
  { x: 620, y: 260, z: -700 }, { x: 380, y: 200, z: 60 }, { x: 30, y: 88, z: 920 },
];

// Harbour Dash: a low sprint home — lighthouse, town roofs, fleet, tower.
export const DASH = [
  { x: 420, y: 120, z: -1180 }, { x: 900, y: 105, z: -900 }, { x: 1250, y: 95, z: -560 },
  { x: 900, y: 80, z: -80 }, { x: 420, y: 70, z: 320 }, { x: 120, y: 62, z: 700 },
];
// Aurora Photo Run: five lit subjects to frame at night. x/y/z is the ideal
// camera point; sx/sz is the subject on the ground the shutter must catch.
export const PHOTOS = [
  { x: 120, y: 185, z: 880, sx: 235, sz: 560, name: 'HOME TOWER' },
  { x: 300, y: 215, z: -820, sx: 420, sz: -1180, name: 'THE LIGHTHOUSE' },
  { x: 980, y: 235, z: -470, sx: 1150, sz: -780, name: 'PORT LANTERN TOWN' },
  { x: 1330, y: 255, z: 430, sx: 1500, sz: 760, name: 'COPPER RIDGE' },
  { x: 760, y: 225, z: 1430, sx: 900, sz: 1750, name: 'SOUTH LANTERN' },
];

// Pinewood Fire: three blazes, each with an open-sea scoop run beside it.
// x/z is the blaze; sx/sz is where you skim the swell to fill the tank.
export const FIRES = [
  { x: 1500, z: 760, sx: 700, sz: 1050, name: 'COPPER RIDGE BLAZE' },
  { x: 1150, z: -780, sx: 1780, sz: -330, name: 'PORT LANTERN BLAZE' },
  { x: -980, z: -620, sx: -1580, sz: -140, name: 'EMBER PEAK BLAZE' },
];

// Lantern Grand Tour: ten sky-lantern gates, the full circuit of the coast.
export const TOUR = [
  { x: 0, y: 210, z: -520 }, { x: -900, y: 280, z: -920 }, { x: -1650, y: 230, z: -180 },
  { x: -1250, y: 200, z: 950 }, { x: -320, y: 240, z: 1520 }, { x: 720, y: 220, z: 1420 },
  { x: 1520, y: 260, z: 520 }, { x: 1720, y: 300, z: -720 }, { x: 920, y: 320, z: -1620 },
  { x: -240, y: 300, z: -1920 },
];
// Thermals: rising air columns on the tour — fly through, gain free height.
export const THERMALS = [
  { x: -900, z: -920, r: 170 }, { x: 720, z: 1420, r: 170 },
  { x: 1720, z: -720, r: 180 }, { x: -240, z: -1920, r: 180 },
];

// Buzzable landmarks: skim close (but not into) them for a near-miss bonus.
export const LANDMARKS = [
  { x: 420, y: 95, z: -1180, name: 'BUZZED THE LIGHTHOUSE' },
  { x: 1150, y: 80, z: -780, name: 'ROOF-TOPPED PORT LANTERN' },
  { x: 235, y: 95, z: 560, name: 'BUZZED THE TOWER' },
];

// Deterministic scatter: palms, pines, town houses, boats, clouds.
export function scatterWorld(seed = 7) {
  const rnd = mulberry(seed);
  const trees = [], houses = [], boats = [], clouds = [];
  for (const isl of ISLANDS) {
    const n = Math.round(isl.r / 9);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = isl.r * (0.25 + rnd() * 0.62);
      const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
      const y = terrainHeight(x, z);
      if (y > 4 && !(Math.abs(x) < 120 && z > -40 && z < 760)) trees.push({ x, y, z, s: 0.8 + rnd() * 0.9, palm: d > isl.r * 0.68 });
    }
  }
  // Port Lantern town: warm-window houses clustered on the harbour slope.
  for (let i = 0; i < 64; i++) {
    const a = rnd() * Math.PI * 2, d = 90 + rnd() * 300;
    const x = 1150 + Math.cos(a) * d, z = -780 + Math.sin(a) * d * 0.8;
    const y = terrainHeight(x, z);
    if (y > 5) houses.push({ x, y, z, w: 16 + rnd() * 20, h: 14 + rnd() * 30, hue: ['#f4e3c2', '#e8a87c', '#c96f4a', '#f7f0dc', '#a8c3b8'][i % 5] });
  }
  for (let i = 0; i < 14; i++) boats.push({ x: -2200 + rnd() * 4400, z: -2400 + rnd() * 4200, a: rnd() * Math.PI * 2 });
  for (let i = 0; i < 46; i++) clouds.push({ x: -3200 + rnd() * 6400, y: 420 + rnd() * 340, z: -3200 + rnd() * 6400, s: 120 + rnd() * 260, dark: rnd() < 0.3 });
  return { trees, houses, boats, clouds };
}

export const shipAt = (t) => ({ x: -620 + Math.sin(t * 0.009) * 240, z: -2680 + Math.cos(t * 0.0075) * 150, heading: Math.sin(t * 0.009) * 0.6 });
export const gustAt = (t, strength) => ({
  x: Math.sin(t * 0.9) * 9 * strength + Math.sin(t * 2.7) * 4 * strength,
  z: Math.cos(t * 0.7) * 7 * strength,
  lift: Math.sin(t * 1.9) * 2.6 * strength,
});
export const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export { clamp };
