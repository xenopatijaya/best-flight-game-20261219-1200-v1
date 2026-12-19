// Chase-camera 3D renderer on plain canvas: golden-hour archipelago,
// a big built seaplane in frame, glowing rings, storm ship and home runway.
import { clamp, lerp } from './config.js';
import { ISLANDS, RUNWAY, terrainHeight, shipAt } from './world.js';
import { forwardVec } from './flight.js';

export function makeCamera(plane, mode, lookYaw = 0, time = 0) {
  const f = forwardVec(plane);
  const right = { x: -f.z, z: f.x };
  let pos, yaw = plane.heading + lookYaw, pitch = plane.pitch * 0.55 - 0.17;
  if (mode === 'cockpit') {
    pos = { x: plane.x + f.x * 4, y: plane.y + 3.4, z: plane.z + f.z * 4 };
    pitch = plane.pitch * 0.8;
  } else if (mode === 'tower') {
    pos = { x: 150, y: 130, z: 760 };
    yaw = Math.atan2(plane.x - pos.x, -(plane.z - pos.z));
    pitch = Math.atan2(plane.y - pos.y, Math.hypot(plane.x - pos.x, plane.z - pos.z)) * 0.8;
  } else {
    const back = 60, side = 11 + Math.sin(time * 0.24) * 2.5;
    pos = {
      x: plane.x - f.x * back + right.x * side,
      y: plane.y + 16 - plane.pitch * 18,
      z: plane.z - f.z * back + right.z * side,
    };
  }
  return { pos, yaw, pitch, fov: 820 };
}

export function projector(cam, W, H) {
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
  return (x, y, z) => {
    const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
    // yaw: forward = (sin yaw, -cos yaw); right = (cos yaw, sin yaw)
    const rx = dx * cy + dz * sy;
    const fz = dx * sy - dz * cy;
    const fy = dy * cp - fz * sp;
    const depth = dy * sp + fz * cp;
    if (depth < 2.5) return null;
    return { x: W / 2 + (rx / depth) * cam.fov, y: H / 2 - (fy / depth) * cam.fov, d: depth, s: cam.fov / depth };
  };
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255), g = clamp(((n >> 8) & 255) * f, 0, 255), b = clamp((n & 255) * f, 0, 255);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawWorld(ctx, W, H, cam, plane, sortie, scatter, time, storm) {
  const P = projector(cam, W, H);
  // Sky: layered sunset bands + sun disc + sea glow handled by water pass.
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  if (storm) { sky.addColorStop(0, '#2c3550'); sky.addColorStop(0.55, '#5a5a72'); sky.addColorStop(1, '#c98a5e'); }
  else { sky.addColorStop(0, '#3b2a6e'); sky.addColorStop(0.38, '#9c4a7a'); sky.addColorStop(0.66, '#e8703f'); sky.addColorStop(1, '#ffc857'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sun = P(cam.pos.x + Math.sin(cam.yaw + 0.5) * 4000, 260, cam.pos.z - Math.cos(cam.yaw + 0.5) * 4000);
  if (sun) {
    const g = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 260);
    g.addColorStop(0, 'rgba(255,240,200,0.95)'); g.addColorStop(0.25, 'rgba(255,190,90,0.55)'); g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g; ctx.fillRect(sun.x - 270, sun.y - 270, 540, 540);
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(sun.x, sun.y, 42, 0, 7); ctx.fill();
  }
  // Sea base
  const sea = ctx.createLinearGradient(0, H * 0.42, 0, H);
  sea.addColorStop(0, storm ? '#33506b' : '#7a4a72'); sea.addColorStop(0.35, storm ? '#1f3d57' : '#274b73'); sea.addColorStop(1, '#12283f');
  ctx.fillStyle = sea; ctx.fillRect(0, H * 0.42, W, H * 0.58);

  const polys = []; // {pts, d, fill, stroke, lw}
  const quad = (a, b, c, d, fill) => {
    const pts = [P(...a), P(...b), P(...c), P(...d)];
    if (pts.some((p) => !p)) return;
    polys.push({ pts, d: (pts[0].d + pts[2].d) / 2, fill });
  };
  const tri = (a, b, c, fill) => {
    const pts = [P(...a), P(...b), P(...c)];
    if (pts.some((p) => !p)) return;
    polys.push({ pts, d: (pts[0].d + pts[1].d + pts[2].d) / 3, fill });
  };

  // Water sparkle grid near the camera (speed readable in stills).
  const gx = Math.round(cam.pos.x / 160) * 160, gz = Math.round(cam.pos.z / 160) * 160;
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    const x = gx + i * 160, z = gz + j * 160;
    if (terrainHeight(x, z) > 2) continue;
    const wob = Math.sin(time * 1.6 + i * 2.1 + j * 1.3) * 6;
    quad([x - 52, 0, z + wob], [x + 52, 0, z + wob], [x + 52, 0, z + 14 + wob], [x - 52, 0, z + 14 + wob],
      (i + j) % 3 === 0 ? 'rgba(255,190,110,0.20)' : 'rgba(140,220,230,0.10)');
  }

  // Islands: stacked contour fans (sand -> grass -> rock peak).
  for (const isl of ISLANDS) {
    const distC = Math.hypot(isl.x - cam.pos.x, isl.z - cam.pos.z);
    if (distC > 5200) continue;
    const layers = [
      { r: isl.r, y: 1.5, c: isl.sand }, { r: isl.r * 0.86, y: isl.h * 0.3, c: isl.grass },
      { r: isl.r * 0.62, y: isl.h * 0.62, c: shade(isl.grass, 0.82) },
      { r: isl.r * 0.38, y: isl.h * 0.95, c: isl.h > 70 ? isl.rock : shade(isl.grass, 0.7) },
      { r: isl.r * 0.16, y: isl.h * 1.18, c: isl.h > 100 ? '#e8e0d0' : shade(isl.grass, 0.62) },
    ];
    const seg = 26;
    for (let L = 0; L < layers.length - 1; L++) {
      const a = layers[L], b = layers[L + 1];
      for (let i = 0; i < seg; i++) {
        const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2;
        const wob = (t) => 1 + Math.sin(t * 3 + isl.x) * 0.07;
        quad(
          [isl.x + Math.cos(t0) * a.r * wob(t0), a.y, isl.z + Math.sin(t0) * a.r * wob(t0)],
          [isl.x + Math.cos(t1) * a.r * wob(t1), a.y, isl.z + Math.sin(t1) * a.r * wob(t1)],
          [isl.x + Math.cos(t1) * b.r * wob(t1), b.y, isl.z + Math.sin(t1) * b.r * wob(t1)],
          [isl.x + Math.cos(t0) * b.r * wob(t0), b.y, isl.z + Math.sin(t0) * b.r * wob(t0)],
          shade(b.c.startsWith('#') ? b.c : '#4d9e57', 0.86 + 0.24 * Math.max(0, Math.cos(t0 + 0.7))));
      }
    }
    const top = layers[layers.length - 1];
    for (let i = 0; i < seg; i++) {
      const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2;
      tri([isl.x, top.y + isl.h * 0.16, isl.z],
        [isl.x + Math.cos(t0) * top.r, top.y, isl.z + Math.sin(t0) * top.r],
        [isl.x + Math.cos(t1) * top.r, top.y, isl.z + Math.sin(t1) * top.r], top.c);
    }
  }

  const R = RUNWAY;
  // Hangars + tower at home field
  for (const [hx, hz, c] of [[-150, 300, '#b33a2b'], [-150, 430, '#1f7a8c'], [150, 360, '#e8a87c']]) drawBox(quad, hx, R.y, hz, 74, 30, 54, c);
  drawBox(quad, 235, R.y, 560, 26, 86, 26, '#f4e3c2');
  drawBox(quad, 235, R.y + 86, 560, 36, 18, 36, '#274b73');
  // Lighthouse on Dusk Watch approach
  for (let i = 0; i < 5; i++) drawBox(quad, 420, 40 + i * 22, -1180, 22 - i * 2, 22, 22 - i * 2, i % 2 ? '#f7f0dc' : '#b33a2b');

  // Town houses with lit windows
  for (const hse of scatter.houses) {
    if (Math.hypot(hse.x - cam.pos.x, hse.z - cam.pos.z) > 3400) continue;
    drawBox(quad, hse.x, hse.y, hse.z, hse.w, hse.h, hse.w, hse.hue);
  }
  // Trees (palm crowns + pine cones)
  for (const t of scatter.trees) {
    const d = Math.hypot(t.x - cam.pos.x, t.z - cam.pos.z);
    if (d > 2600) continue;
    const hgt = (t.palm ? 26 : 34) * t.s;
    tri([t.x, t.y + hgt, t.z], [t.x - 9 * t.s, t.y, t.z], [t.x + 9 * t.s, t.y, t.z], t.palm ? '#2e8e5b' : '#1f6e46');
    tri([t.x, t.y + hgt * 0.82, t.z], [t.x, t.y, t.z - 9 * t.s], [t.x, t.y, t.z + 9 * t.s], t.palm ? '#37a568' : '#278052');
  }
  // Boats with wakes
  for (const b of scatter.boats) {
    if (Math.hypot(b.x - cam.pos.x, b.z - cam.pos.z) > 3200) continue;
    drawBox(quad, b.x, 0, b.z, 12, 7, 42, '#f4e3c2');
    quad([b.x - 8, 0.4, b.z + 22], [b.x + 8, 0.4, b.z + 22], [b.x + 26, 0.4, b.z + 130], [b.x - 26, 0.4, b.z + 130], 'rgba(255,255,255,0.22)');
  }
  // Fever ship (drop target) — hull, superstructure, glowing deck ring
  if (sortie.def.id === 'drop') {
    const ship = shipAt(time);
    drawBox(quad, ship.x, 0, ship.z, 54, 20, 190, '#5a3a3a');
    drawBox(quad, ship.x, 20, ship.z + 52, 40, 34, 44, '#f4e3c2');
    drawBox(quad, ship.x, 20, ship.z - 40, 44, 12, 70, '#8c4a3a');
  }

  polys.sort((a, b) => b.d - a.d);
  for (const poly of polys) {
    ctx.beginPath();
    poly.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fillStyle = poly.fill; ctx.fill();
  }

  // Home runway redrawn over the terrain layers so the strip always reads.
  {
    const R2 = RUNWAY;
    const strip = (a,b,c,d,fill)=>{ const pts=[P(...a),P(...b),P(...c),P(...d)]; if(pts.some(q=>!q))return;
      ctx.beginPath(); pts.forEach((q,i)=>(i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y))); ctx.closePath(); ctx.fillStyle=fill; ctx.fill(); };
    strip([R2.x-R2.halfWidth,R2.y+0.6,R2.z0],[R2.x+R2.halfWidth,R2.y+0.6,R2.z0],[R2.x+R2.halfWidth,R2.y+0.6,R2.z1],[R2.x-R2.halfWidth,R2.y+0.6,R2.z1],'#2e333b');
    for(let z=R2.z0+30;z<R2.z1-20;z+=64) strip([R2.x-2.4,R2.y+0.9,z],[R2.x+2.4,R2.y+0.9,z],[R2.x+2.4,R2.y+0.9,z+30],[R2.x-2.4,R2.y+0.9,z+30],'#fff3d6');
    for(let i=-3;i<=3;i++) strip([R2.x+i*8-2,R2.y+0.9,R2.z0+8],[R2.x+i*8+2,R2.y+0.9,R2.z0+8],[R2.x+i*8+2,R2.y+0.9,R2.z0+46],[R2.x+i*8-2,R2.y+0.9,R2.z0+46],'#ffc857');
    for(let z=R2.z0;z<=R2.z1;z+=72) for(const sx of [-1,1]){ const q=P(R2.x+sx*(R2.halfWidth+7),R2.y+3,z); if(q){ctx.fillStyle='#ffc857';ctx.beginPath();ctx.arc(q.x,q.y,Math.max(2,q.s*1.6),0,7);ctx.fill();} }
  }
  // Clouds (two layers, sunset-lit bellies)
  const cloudList = scatter.clouds.map((c) => ({ c, p: P(c.x, c.y, c.z) })).filter((o) => o.p).sort((a, b) => b.p.d - a.p.d);
  for (const { c, p } of cloudList) {
    const w = c.s * p.s * 1.6, h = w * 0.24;
    ctx.fillStyle = storm && c.dark ? 'rgba(52,58,82,0.88)' : 'rgba(255,214,190,0.82)';
    for (const [ox, oy, s] of [[-0.32, 0.1, 0.62], [0, -0.12, 0.85], [0.34, 0.08, 0.58]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * w, p.y + oy * h, w * s * 0.5, h * s, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,150,90,0.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + h * 0.42, w * 0.46, h * 0.4, 0, 0, 7); ctx.fill();
  }

  // Objective rings / gates — the signature frame element.
  const drawRing = (t, active, done) => {
    const segs = 36, pts = [];
    // Ring faces the course direction roughly (plane of ring ⟂ to travel).
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(P(t.x + Math.cos(a) * 34, t.y + Math.sin(a) * 34, t.z + Math.sin(a) * 6));
    }
    if (pts.some((p) => !p)) return;
    ctx.lineCap = 'round';
    ctx.strokeStyle = done ? 'rgba(139,224,212,0.35)' : active ? 'rgba(255,200,87,0.35)' : 'rgba(255,243,214,0.28)';
    ctx.lineWidth = clamp(pts[0].s * 7, 3, 26);
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    ctx.strokeStyle = done ? '#8be0d4' : active ? '#ffc857' : '#fff3d6';
    ctx.lineWidth = clamp(pts[0].s * 3.2, 2, 12);
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    if (active) {
      const c = P(t.x, t.y, t.z);
      if (c) { ctx.fillStyle = '#fff3d6'; ctx.font = `900 ${clamp(c.s * 15, 13, 30)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('◎', c.x, c.y + 8); }
    }
  };
  sortie.targets.forEach((t, i) => drawRing(t, i === sortie.idx, i < sortie.idx));
  if (sortie.def.id === 'drop') {
    const ship = shipAt(time);
    drawRing({ x: ship.x, y: 30, z: ship.z }, true, false);
    const beacon = P(ship.x, 150, ship.z), deck = P(ship.x, 26, ship.z);
    if (beacon && deck) {
      ctx.strokeStyle = 'rgba(255,200,87,0.65)'; ctx.lineWidth = 4; ctx.setLineDash([10, 12]);
      ctx.beginPath(); ctx.moveTo(deck.x, deck.y); ctx.lineTo(beacon.x, beacon.y); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // Falling / landed crates with parachute
  for (const c of sortie.crates) {
    const p = P(c.x, c.y, c.z); if (!p) continue;
    const s = clamp(p.s * 7, 3, 30);
    if (!c.landed) {
      ctx.fillStyle = '#e85d2a'; ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.7, s * 1.15, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(255,243,214,0.8)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x - s * 1.1, p.y - s * 1.7); ctx.lineTo(p.x, p.y); ctx.moveTo(p.x + s * 1.1, p.y - s * 1.7); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.fillStyle = c.hit ? '#2e8e5b' : '#f4e3c2'; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.fillStyle = '#b33a2b'; ctx.fillRect(p.x - s / 6, p.y - s / 2, s / 3, s); ctx.fillRect(p.x - s / 2, p.y - s / 6, s, s / 3);
  }
  // Rain streaks in the storm sortie
  if (storm) {
    ctx.strokeStyle = 'rgba(200,225,255,0.4)'; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 173 + time * 620) % (W + 80)) - 40, y = (i * 97 + time * 980) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
  }
  return P;
}

function drawBox(quad, x, y, z, w, h, d, color) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  quad([x0, y + h, z0], [x1, y + h, z0], [x1, y + h, z1], [x0, y + h, z1], shade(color, 1.12));
  quad([x0, y, z1], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z1], shade(color, 0.88));
  quad([x1, y, z0], [x1, y, z1], [x1, y + h, z1], [x1, y + h, z0], shade(color, 0.72));
  quad([x0, y, z0], [x0, y, z1], [x0, y + h, z1], [x0, y + h, z0], shade(color, 0.6));
}

// The hero seaplane: chunky built model, spinning prop, floats, contrails,
// boost flame — large in frame, banking with the pilot.
export function drawPlane(ctx, W, H, cam, plane, time) {
  const P = projector(cam, W, H);
  const f = forwardVec(plane);
  const right = { x: -f.z, z: f.x };
  const cb = Math.cos(plane.bank), sb = Math.sin(plane.bank);
  const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
  const L = (lx, ly, lz) => {
    // local: x right, y up, z forward -> bank, pitch, heading
    const bx = lx * cb - ly * sb, by = lx * sb + ly * cb;
    const fy = by * cp + lz * sp, fz = lz * cp - by * sp;
    return [plane.x + right.x * bx + f.x * fz, plane.y + fy, plane.z + right.z * bx + f.z * fz];
  };
  const paint = plane.def.paint, trim = plane.def.trim;
  const faces = [];
  const face = (pts, fill) => {
    const sp2 = pts.map((p) => P(...L(...p)));
    if (sp2.some((p) => !p)) return;
    faces.push({ pts: sp2, d: sp2.reduce((a, p) => a + p.d, 0) / sp2.length, fill });
  };
  // Contrails + boost flame behind wingtips / tail
  for (const side of [-1, 1]) {
    const tip = P(...L(side * 15.5, 1.6, -1));
    if (tip) {
      ctx.strokeStyle = 'rgba(255,243,214,0.55)'; ctx.lineWidth = clamp(tip.s * 1.1, 2, 7); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x + (tip.x - W / 2) * 0.16, tip.y + 46 + plane.speed * 0.22); ctx.stroke();
    }
  }
  if (plane.boosting) {
    const tail = P(...L(0, 0.4, -13)), tipF = P(...L(0, 0.4, -13 - 9 - Math.sin(time * 40) * 2.4));
    if (tail && tipF) {
      ctx.strokeStyle = 'rgba(255,160,60,0.9)'; ctx.lineWidth = clamp(tail.s * 3.4, 5, 22); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(tipF.x, tipF.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,0.95)'; ctx.lineWidth = clamp(tail.s * 1.6, 3, 11);
      ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(tipF.x, tipF.y); ctx.stroke();
    }
  }
  // Fuselage (tapered box sections), nose, canopy, tail fin, wings, floats
  face([[-2.2, 2.2, 9], [2.2, 2.2, 9], [2.6, 2.6, -2], [-2.6, 2.6, -2]], shade(paint, 1.14));
  face([[-2.6, -1.8, -2], [2.6, -1.8, -2], [2.2, -1.4, 9], [-2.2, -1.4, 9]], shade(paint, 0.66));
  face([[2.2, 2.2, 9], [2.2, -1.4, 9], [2.6, -1.8, -2], [2.6, 2.6, -2]], shade(paint, 0.9));
  face([[-2.2, -1.4, 9], [-2.2, 2.2, 9], [-2.6, 2.6, -2], [-2.6, -1.8, -2]], shade(paint, 1.02));
  face([[-2.6, 2.6, -2], [2.6, 2.6, -2], [1.1, 1.6, -13], [-1.1, 1.6, -13]], shade(paint, 1.1));
  face([[2.6, -1.8, -2], [2.6, 2.6, -2], [1.1, 1.6, -13], [1.1, -0.6, -13]], shade(paint, 0.86));
  face([[-2.6, 2.6, -2], [-2.6, -1.8, -2], [-1.1, -0.6, -13], [-1.1, 1.6, -13]], shade(paint, 0.98));
  face([[-2.2, 2.2, 9], [2.2, 2.2, 9], [1.2, 0.4, 13.5], [-1.2, 0.4, 13.5]], shade(paint, 1.2)); // nose top
  face([[-1.9, 2.4, 5.5], [1.9, 2.4, 5.5], [1.6, 4.3, 1.5], [-1.6, 4.3, 1.5]], '#bfe8f2'); // canopy
  face([[1.9, 2.4, 5.5], [1.9, 1.2, 5.5], [1.6, 3.2, 1.5], [1.6, 4.3, 1.5]], '#8fc8dd');
  face([[-0.35, 1.6, -13], [0.35, 1.6, -13], [0.35, 7.6, -11.5], [-0.35, 7.6, -11.5]], trim); // tail fin
  face([[-7.5, 1.9, -12.5], [7.5, 1.9, -12.5], [6.4, 1.9, -9.8], [-6.4, 1.9, -9.8]], shade(paint, 1.08)); // tailplane
  face([[-16, 1.7, 3.4], [16, 1.7, 3.4], [15, 1.7, -1.6], [-15, 1.7, -1.6]], shade(paint, 1.16)); // main wing top
  face([[-16, 1.05, 3.4], [16, 1.05, 3.4], [16, 1.7, 3.4], [-16, 1.7, 3.4]], trim); // wing leading edge
  for (const side of [-1, 1]) {
    face([[side * 13.4, 1.75, 3.2], [side * 16, 1.75, 3.2], [side * 15, 1.75, -1.4], [side * 13.4, 1.75, -1.4]], '#b33a2b'); // wingtip
    // float + struts
    face([[side * 4.6 - 1.1, -5.2, 7], [side * 4.6 + 1.1, -5.2, 7], [side * 4.6 + 1.1, -5.2, -6], [side * 4.6 - 1.1, -5.2, -6]], trim);
    face([[side * 4.6 + 1.1, -6.6, 7], [side * 4.6 + 1.1, -5.2, 7], [side * 4.6 + 1.1, -5.2, -6], [side * 4.6 + 1.1, -6.6, -6]], shade(trim.startsWith('#') ? trim : '#fff3d6', 0.8));
    face([[side * 4.2, -1.6, 4.5], [side * 5.0, -1.6, 4.5], [side * 5.0, -5.2, 3.4], [side * 4.2, -5.2, 3.4]], '#3a3f47');
    face([[side * 4.2, -1.6, -2.5], [side * 5.0, -1.6, -2.5], [side * 5.0, -5.2, -3.4], [side * 4.2, -5.2, -3.4]], '#3a3f47');
  }
  faces.sort((a, b) => b.d - a.d);
  for (const fc of faces) {
    ctx.beginPath(); fc.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fillStyle = fc.fill; ctx.fill();
    ctx.strokeStyle = 'rgba(40,18,10,0.28)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // Propeller blur disc + spinner + registration
  const nose = P(...L(0, 0.4, 14.2));
  if (nose) {
    const r = clamp(nose.s * 6.4, 8, 90);
    ctx.fillStyle = 'rgba(30,26,34,0.30)'; ctx.beginPath(); ctx.ellipse(nose.x, nose.y, r * 0.32, r, plane.bank, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,243,214,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(nose.x, nose.y, r * 0.32, r, plane.bank, 0, 7); ctx.stroke();
    ctx.fillStyle = '#b33a2b'; ctx.beginPath(); ctx.arc(nose.x, nose.y, clamp(nose.s * 1.1, 3, 14), 0, 7); ctx.fill();
  }
  const reg = P(...L(2.75, 0.6, -6));
  if (reg && reg.s > 1.1) {
    ctx.fillStyle = '#fff3d6'; ctx.font = `900 ${clamp(reg.s * 2.6, 10, 30)}px system-ui`;
    ctx.textAlign = 'center'; ctx.fillText(plane.def.id === 'kestrel' ? 'SP-07' : plane.def.id === 'swift' ? 'SP-03' : 'SP-12', reg.x, reg.y);
  }
  // Nav lights
  for (const [side, col] of [[-1, '#ff4a4a'], [1, '#4aff8a']]) {
    const tip = P(...L(side * 16, 1.7, 1));
    if (tip) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(tip.x, tip.y, clamp(tip.s * 0.7, 2.5, 8), 0, 7); ctx.fill(); }
  }
}
export { lerp };
