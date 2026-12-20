// SOLSTICE POST — aircraft roster, sortie briefs and tuning constants.
export const PLANES = [
  { id: 'kestrel', name: 'SP-07 KESTREL', role: 'Balanced courier seaplane', topKmh: 342, agility: 1.0, hull: 100, paint: '#e85d2a', trim: '#fff3d6' },
  { id: 'albatross', name: 'SP-12 ALBATROSS', role: 'Heavy lifter · tough hull, lazy turns', topKmh: 318, agility: 0.78, hull: 140, paint: '#1f7a8c', trim: '#ffe9c4' },
  { id: 'swift', name: 'SP-03 SWIFT', role: 'Racer · fastest, fragile', topKmh: 386, agility: 1.22, hull: 72, paint: '#f2b705', trim: '#40260a' },
  { id: 'nighthawk', name: 'SP-21 NIGHTHAWK', role: 'Photo recon · searchlight, steady camera platform', topKmh: 330, agility: 0.92, hull: 112, paint: '#35709f', trim: '#ffe9c4' },
  { id: 'pelican', name: 'SP-31 PELICAN', role: 'Water-bomber · belly tank, scoop-and-douse', topKmh: 322, agility: 0.84, hull: 128, paint: '#c93a2e', trim: '#fff3d6' },
];

// Hangar refits: pick one before takeoff, it really changes the plane.
export const REFITS = [
  { id: 'tank', name: 'LONG TANK', desc: '+45 L fuel', fuel: 45 },
  { id: 'armor', name: 'HULL PLATING', desc: '+40 hull', hull: 40 },
  { id: 'tuned', name: 'TUNED PROP', desc: '+26 km/h top speed', topKmh: 26 },
  { id: 'burner', name: 'BIG BURNER', desc: 'boost starts full, refills fast', boost: 100 },
];

// Twelve feats to chase across the seven sorties.
export const FEATS = [
  'CLEAN CENTRE', 'LANDMARK BUZZ', 'BULLSEYE DROP', 'POSTCARD PERFECT',
  'GREASED LANDING', 'SEA SCOOP', 'BLAZE DOUSED', 'THERMAL RIDE',
  'COMBO ×5', 'LOW PASS', 'FEATHER TOUCH', 'FULL TANK',
];

export const SORTIES = [
  {
    id: 'rings', no: 'SORTIE 01', name: 'Ring Run', icon: '◎',
    brief: 'Thread 8 lantern rings over the archipelago before the fuel gauge kisses empty. Clean centres refill boost.',
    meta: '8 RINGS · 150 L FUEL · CALM AIR', fuel: 150, wind: 0.15, timePar: 150,
  },
  {
    id: 'drop', no: 'SORTIE 02', name: 'Storm Medkit Drop', icon: '✚',
    brief: 'A fever ship waits in the squall. Drop 3 medkit crates onto her deck target — gusts shove you and the crate alike.',
    meta: '3 CRATES · STORM GUSTS · MOVING SHIP', fuel: 170, wind: 1.0, timePar: 180,
  },
  {
    id: 'landing', no: 'SORTIE 03', name: 'Golden Landing', icon: '🛬',
    brief: 'One approach, fading light. Fly the pattern through 3 gates, then touch down slow, level and gentle on the home strip.',
    meta: '3 GATES · GRADED TOUCHDOWN', fuel: 110, wind: 0.35, timePar: 170,
  },
  {
    id: 'dash', no: 'SORTIE 04', name: 'Harbour Dash', icon: '⚓',
    brief: 'Low-level sprint past the lighthouse, the town roofs and the moored fleet. Buzz landmarks for near-miss bonuses — hull is the price.',
    meta: '6 CHECKPOINTS · NEAR-MISS BONUS · LOW LEVEL', fuel: 130, wind: 0.5, timePar: 140,
  },
  {
    id: 'photo', no: 'SORTIE 05', name: 'Aurora Photo Run', icon: '◉',
    brief: 'Night over the Lantern Coast, aurora overhead. Frame 5 lit landmarks in the viewfinder and fire the shutter — Mara wants postcards.',
    meta: '5 PHOTOS · NIGHT + AURORA · SPACE = SHUTTER', fuel: 165, wind: 0.3, timePar: 200,
  },
  {
    id: 'fire', no: 'SORTIE 06', name: 'Pinewood Fire', icon: '🔥',
    brief: 'Three blazes are eating the pinewood. Skim the sea to scoop a belly tank full, then drop the curtain on each fire.',
    meta: '3 BLAZES · SCOOP THE SEA · SPACE = DROP WATER', fuel: 195, wind: 0.45, timePar: 240,
  },
  {
    id: 'tour', no: 'SORTIE 07', name: 'Lantern Grand Tour', icon: '🏮',
    brief: 'The full circuit: 10 sky-lantern gates around all eleven islands. Ride the thermals, mind the engine heat.',
    meta: '10 GATES · THERMALS · FULL CIRCUIT', fuel: 210, wind: 0.35, timePar: 260,
  },
];

export const TUNING = {
  stallKmh: 118, boostDrain: 26, boostRefill: 34,
  ringRadius: 40, dropTargetRadius: 58,
  landingMaxKmh: 205, landingMaxSink: 5.2,
};
export const kmh = (ms) => ms * 3.6;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function mulberry(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
