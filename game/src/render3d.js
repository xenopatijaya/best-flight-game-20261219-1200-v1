// Chase-camera 3D renderer on plain canvas: golden-hour archipelago,
// a big built seaplane in frame, glowing rings, storm ship and home runway.
import { clamp, lerp } from './config.js';
import { ISLANDS, RUNWAY, THERMALS, terrainHeight, shipAt } from './world.js';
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

export function drawWorld(ctx, W, H, cam, plane, sortie, scatter, time, mode) {
  const storm = mode === 'drop' || mode === true;
  const night = mode === 'photo';
  const P = projector(cam, W, H);
  // Sky: layered sunset bands, storm grey, or aurora night for photo recon.
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  if (night) { sky.addColorStop(0, '#060a24'); sky.addColorStop(0.5, '#14264e'); sky.addColorStop(0.82, '#274b73'); sky.addColorStop(1, '#3a6e8c'); }
  else if (storm) { sky.addColorStop(0, '#2c3550'); sky.addColorStop(0.55, '#5a5a72'); sky.addColorStop(1, '#c98a5e'); }
  else { sky.addColorStop(0, '#3b2a6e'); sky.addColorStop(0.38, '#9c4a7a'); sky.addColorStop(0.66, '#e8703f'); sky.addColorStop(1, '#ffc857'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  if (night) {
    // Stars + three aurora curtains rippling over the coast.
    for (let i = 0; i < 190; i++) {
      const sx = (i * 613) % W, sy = (i * 389) % Math.round(H * 0.52);
      ctx.fillStyle = `rgba(255,255,255,${0.35 + ((i * 37) % 10) / 16})`;
      ctx.fillRect(sx, sy, i % 9 === 0 ? 2.6 : 1.5, i % 9 === 0 ? 2.6 : 1.5);
    }
    for (const [base, amp, col, alpha] of [[118, 46, '80,255,190', 0.5], [166, 56, '90,220,255', 0.38], [82, 34, '190,120,255', 0.34]]) {
      for (let band = 0; band < 3; band++) {
        ctx.fillStyle = `rgba(${col},${alpha * (1 - band * 0.3)})`;
        ctx.beginPath();
        for (let x = -40; x <= W + 40; x += 32) {
          const y = base + band * 26 + Math.sin(x / 230 + time * 0.35 + base) * amp + Math.sin(x / 71 - time * 0.22) * 9;
          x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        for (let x = W + 40; x >= -40; x -= 32) {
          const y = base + band * 26 + 64 + Math.sin(x / 230 + time * 0.35 + base) * amp;
          ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.fill();
      }
    }
    // Moon with halo.
    const mx = W * 0.8, my = 104;
    const mg = ctx.createRadialGradient(mx, my, 6, mx, my, 130);
    mg.addColorStop(0, 'rgba(230,242,255,0.75)'); mg.addColorStop(1, 'rgba(160,200,255,0)');
    ctx.fillStyle = mg; ctx.fillRect(mx - 130, my - 130, 260, 260);
    ctx.fillStyle = '#f2f6ff'; ctx.beginPath(); ctx.arc(mx, my, 30, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(190,205,230,0.8)';
    for (const [ox, oy, r] of [[-9, -6, 6], [8, 9, 4.5], [11, -11, 3.4]]) { ctx.beginPath(); ctx.arc(mx + ox, my + oy, r, 0, 7); ctx.fill(); }
  }
  const sun = night ? null : P(cam.pos.x + Math.sin(cam.yaw + 0.5) * 4000, 260, cam.pos.z - Math.cos(cam.yaw + 0.5) * 4000);
  if (sun) {
    const g = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 260);
    g.addColorStop(0, 'rgba(255,240,200,0.95)'); g.addColorStop(0.25, 'rgba(255,190,90,0.55)'); g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g; ctx.fillRect(sun.x - 270, sun.y - 270, 540, 540);
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(sun.x, sun.y, 42, 0, 7); ctx.fill();
  }
  // Distant island silhouettes on the horizon (depth cue in every still).
  ctx.fillStyle = storm ? 'rgba(40,48,74,0.55)' : 'rgba(74,36,86,0.5)';
  for (const [mx, mw, mh] of [[-0.1, 0.34, 52], [0.3, 0.42, 74], [0.72, 0.36, 58], [1.02, 0.3, 44]]) {
    ctx.beginPath(); ctx.moveTo(W * mx, H * 0.46);
    ctx.quadraticCurveTo(W * (mx + mw / 2), H * 0.46 - mh, W * (mx + mw), H * 0.46);
    ctx.closePath(); ctx.fill();
  }
  // A gull flock crossing the sunset — life in the sky, readable at thumbnail.
  ctx.strokeStyle = 'rgba(30,18,44,0.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 137 + time * 26) % (W + 160)) - 80, by = 92 + (i % 4) * 26 + Math.sin(time * 2 + i) * 5;
    const flap = Math.sin(time * 7 + i * 1.7) * 5;
    ctx.beginPath(); ctx.moveTo(bx - 11, by - flap); ctx.quadraticCurveTo(bx, by + 4, bx, by);
    ctx.quadraticCurveTo(bx, by + 4, bx + 11, by - flap); ctx.stroke();
  }
  // Sea base
  const sea = ctx.createLinearGradient(0, H * 0.42, 0, H);
  if (night) { sea.addColorStop(0, '#1d3a5e'); sea.addColorStop(0.4, '#122a4a'); sea.addColorStop(1, '#081a30'); }
  else { sea.addColorStop(0, storm ? '#33506b' : '#7a4a72'); sea.addColorStop(0.35, storm ? '#1f3d57' : '#274b73'); sea.addColorStop(1, '#12283f'); }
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
      night ? ((i + j) % 3 === 0 ? 'rgba(150,255,210,0.16)' : 'rgba(170,210,255,0.10)')
        : (i + j) % 3 === 0 ? 'rgba(255,190,110,0.20)' : 'rgba(140,220,230,0.10)');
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
          shade(b.c.startsWith('#') ? b.c : '#4d9e57', (0.8 + 0.38 * Math.max(0, Math.cos(t0 + 0.7)) + 0.1 * Math.sin(t0 * 5 + isl.x)) * (night ? 0.5 : 1)));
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
  // Hangars (arched roofs) + tower with a lit cab at home field
  for (const [hx, hz, c] of [[-150, 300, '#b33a2b'], [-150, 430, '#1f7a8c'], [150, 360, '#e8a87c']]) {
    drawBox(quad, hx, R.y, hz, 74, 26, 54, c);
    tri([hx, R.y + 44, hz - 27], [hx - 40, R.y + 26, hz - 27], [hx + 40, R.y + 26, hz - 27], shade(c, 0.78));
    tri([hx, R.y + 44, hz + 27], [hx + 40, R.y + 26, hz + 27], [hx - 40, R.y + 26, hz + 27], shade(c, 1.05));
    quad([hx - 40, R.y + 26, hz - 27], [hx, R.y + 44, hz - 27], [hx, R.y + 44, hz + 27], [hx - 40, R.y + 26, hz + 27], shade(c, 0.92));
    quad([hx, R.y + 44, hz - 27], [hx + 40, R.y + 26, hz - 27], [hx + 40, R.y + 26, hz + 27], [hx, R.y + 44, hz + 27], shade(c, 1.16));
  }
  drawBox(quad, 235, R.y, 560, 26, 86, 26, '#f4e3c2');
  drawBox(quad, 235, R.y + 86, 560, 38, 20, 38, '#274b73');
  drawBox(quad, 235, R.y + 92, 560, 40, 9, 40, '#ffe9a8'); // lit tower cab band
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
    drawBox(quad, ship.x, 0, ship.z, 58, 22, 205, '#5a3a3a');
    drawBox(quad, ship.x, 22, ship.z + 58, 42, 36, 46, '#f4e3c2');
    drawBox(quad, ship.x, 58, ship.z + 58, 30, 10, 34, '#274b73'); // bridge
    drawBox(quad, ship.x, 22, ship.z - 44, 46, 13, 76, '#8c4a3a'); // deck target pad
    drawBox(quad, ship.x - 14, 35, ship.z - 70, 20, 14, 30, '#1f7a8c'); // containers
    drawBox(quad, ship.x + 15, 35, ship.z - 18, 20, 14, 30, '#b33a2b');
    quad([ship.x - 24, 0.5, ship.z + 104], [ship.x + 24, 0.5, ship.z + 104],
      [ship.x + 70, 0.5, ship.z + 320], [ship.x - 70, 0.5, ship.z + 320], 'rgba(255,255,255,0.20)'); // wake
  }

  polys.sort((a, b) => b.d - a.d);
  for (const poly of polys) {
    ctx.beginPath();
    poly.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fillStyle = poly.fill; ctx.fill();
  }
  // Lit town windows — Port Lantern glows at dusk.
  for (const hse of scatter.houses) {
    if (Math.hypot(hse.x - cam.pos.x, hse.z - cam.pos.z) > 2600) continue;
    const p = P(hse.x, hse.y + hse.h * 0.55, hse.z);
    if (!p) continue;
    ctx.fillStyle = 'rgba(255,214,120,0.95)';
    const s = clamp(p.s * (night ? 3.4 : 2.2), 1.4, night ? 8 : 5);
    ctx.fillRect(p.x - s, p.y, s, s * 1.3); ctx.fillRect(p.x + s * 0.6, p.y - s * 0.8, s, s * 1.3);
  }
  // Lighthouse beam sweeping the approach.
  {
    const lamp = P(420, 152, -1180);
    if (lamp) {
      const ang = Math.sin(time * 0.45) * 0.9 + 2.6;
      const g = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 340);
      g.addColorStop(0, 'rgba(255,240,190,0.5)'); g.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y);
      ctx.arc(lamp.x, lamp.y, 340, ang - 0.09, ang + 0.09); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(lamp.x, lamp.y, clamp(lamp.s * 3, 3, 10), 0, 7); ctx.fill();
    }
  }
  // Windsock by the tower, streaming with the gusts.
  {
    const base = P(150, RUNWAY.y, 640), top = P(150, RUNWAY.y + 34, 640);
    if (base && top) {
      ctx.strokeStyle = '#f4e3c2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      const sway = Math.sin(time * 2.2) * 8;
      ctx.fillStyle = '#e85d2a'; ctx.beginPath();
      ctx.moveTo(top.x, top.y - 5); ctx.lineTo(top.x + 44, top.y + 2 + sway); ctx.lineTo(top.x, top.y + 7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3d6'; ctx.fillRect(top.x + 14, top.y - 3 + sway * 0.3, 9, 8);
    }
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
    // PAPI glidepath lights (2 white / 2 red = on slope) + threshold chevrons.
    for (let i = 0; i < 4; i++) {
      const q = P(R2.x - R2.halfWidth - 16 - i * 13, R2.y + 4, R2.z1 - 90);
      if (!q) continue;
      const onSlope = Math.abs(plane.y - (19 + Math.max(0, plane.z - (R2.z1 - 90)) * 0.055)) < 26;
      ctx.fillStyle = i < 2 || onSlope ? '#fff7e8' : '#ff4a3a';
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(2.5, q.s * 2.1), 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,20,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    }
    const num = P(R2.x, R2.y + 1.2, R2.z1 - 46);
    if (num) { ctx.fillStyle = 'rgba(255,243,214,0.92)'; ctx.font = `900 ${clamp(num.s * 17, 12, 54)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('36', num.x, num.y); }
  }
  // Clouds (two layers, sunset-lit bellies)
  const cloudList = scatter.clouds.map((c) => ({ c, p: P(c.x, c.y, c.z) })).filter((o) => o.p).sort((a, b) => b.p.d - a.p.d);
  for (const { c, p } of cloudList) {
    const w = c.s * p.s * 1.6, h = w * 0.24;
    ctx.fillStyle = night ? 'rgba(24,36,70,0.72)' : storm && c.dark ? 'rgba(52,58,82,0.88)' : 'rgba(255,214,190,0.82)';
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
  if (!night) sortie.targets.forEach((t, i) => drawRing(t, i === sortie.idx, i < sortie.idx));
  if (night) {
    // Searchlight cone from the belly + beacon and name over the subject.
    const fwd = forwardVec(plane);
    const belly = P(plane.x, plane.y - 5, plane.z);
    const spot = P(plane.x + fwd.x * 300, 4, plane.z + fwd.z * 300);
    if (belly && spot) {
      const g = ctx.createLinearGradient(belly.x, belly.y, spot.x, spot.y);
      g.addColorStop(0, 'rgba(255,246,200,0.5)'); g.addColorStop(1, 'rgba(255,246,200,0.05)');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(belly.x, belly.y);
      ctx.lineTo(spot.x - 66, spot.y); ctx.lineTo(spot.x + 66, spot.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,190,0.35)';
      ctx.beginPath(); ctx.ellipse(spot.x, spot.y, 70, 15, 0, 0, 7); ctx.fill();
    }
    const t = sortie.targets[sortie.idx];
    if (t) {
      const top = P(t.sx, 300, t.sz), base = P(t.sx, 20, t.sz), camPt = P(t.x, t.y, t.z);
      if (top && base) {
        ctx.strokeStyle = 'rgba(125,255,176,0.75)'; ctx.lineWidth = 4; ctx.setLineDash([12, 10]);
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#7dffb0'; ctx.font = '900 21px system-ui'; ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 8;
        if (top.y > 185) ctx.fillText('◉ ' + t.name, top.x, top.y - 14); ctx.shadowBlur = 0;
      }
      if (camPt) {
        ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(camPt.x, camPt.y - 30); ctx.lineTo(camPt.x + 30, camPt.y);
        ctx.lineTo(camPt.x, camPt.y + 30); ctx.lineTo(camPt.x - 30, camPt.y); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = '#ffc857'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('CAMERA POINT', camPt.x, camPt.y - 42);
      }
    }
  }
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
  // Pinewood Fire: flame cones, smoke columns, glow — and steam once doused.
  if (sortie.def.id === 'fire') {
    for (const f of sortie.fires) {
      const gy = terrainHeight(f.x, f.z);
      const base = P(f.x, gy, f.z);
      if (!base) continue;
      const s = clamp(base.s, 0.2, 3.2);
      if (!f.out) {
        const glow = ctx.createRadialGradient(base.x, base.y, 4, base.x, base.y, 190 * s);
        glow.addColorStop(0, 'rgba(255,140,40,0.55)'); glow.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = glow; ctx.fillRect(base.x - 200 * s, base.y - 200 * s, 400 * s, 400 * s);
        for (let i = 0; i < 16; i++) {
          const a = i * 2.4, rr = (18 + (i % 5) * 17) * s;
          const fx = base.x + Math.cos(a) * rr, fy = base.y + Math.sin(a) * rr * 0.3;
          const fh = (52 + ((i * 37) % 46) + Math.sin(time * 11 + i * 2.1) * 13) * s;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(255,220,120,0.95)' : i % 3 === 1 ? 'rgba(255,140,40,0.92)' : 'rgba(214,60,26,0.9)';
          ctx.beginPath();
          ctx.moveTo(fx - 13 * s, fy);
          ctx.quadraticCurveTo(fx + Math.sin(time * 7 + i) * 8 * s, fy - fh * 0.6, fx + Math.sin(time * 9 + i * 1.3) * 11 * s, fy - fh);
          ctx.quadraticCurveTo(fx + 8 * s, fy - fh * 0.45, fx + 13 * s, fy);
          ctx.closePath(); ctx.fill();
        }
        for (let i = 0; i < 9; i++) {
          const rise = ((time * 26 + i * 34) % 300);
          ctx.fillStyle = `rgba(46,38,48,${0.5 - rise / 750})`;
          ctx.beginPath();
          ctx.ellipse(base.x + Math.sin(i * 2.7 + time * 0.7) * 22 * s + rise * 0.32 * s, base.y - (86 + rise) * s, (26 + rise * 0.24) * s, (17 + rise * 0.13) * s, 0, 0, 7);
          ctx.fill();
        }
        ctx.fillStyle = '#ffb03a'; ctx.font = '900 20px system-ui'; ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 8;
        ctx.fillText('🔥 ' + f.name, base.x, base.y - 142 * s);
        ctx.shadowBlur = 0;
      } else {
        for (let i = 0; i < 6; i++) {
          const rise = ((time * 18 + i * 30) % 150);
          ctx.fillStyle = `rgba(230,240,248,${0.4 - rise / 460})`;
          ctx.beginPath(); ctx.ellipse(base.x + rise * 0.2 * s, base.y - (30 + rise) * s, (24 + rise * 0.2) * s, 13 * s, 0, 0, 7); ctx.fill();
        }
        ctx.fillStyle = '#8be0d4'; ctx.font = '900 18px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('✓ ' + f.name + ' OUT', base.x, base.y - 92 * s);
      }
    }
    // Scoop spray streaming off the hull while the tank fills.
    if (sortie.scooping) {
      const p = P(plane.x, plane.y - 4, plane.z);
      if (p) {
        ctx.strokeStyle = 'rgba(190,235,255,0.9)'; ctx.lineCap = 'round';
        for (let i = 0; i < 14; i++) {
          ctx.lineWidth = 2 + (i % 3);
          const ox = (i - 7) * 7;
          ctx.beginPath(); ctx.moveTo(p.x + ox, p.y);
          ctx.quadraticCurveTo(p.x + ox * 2.4, p.y + 26 + (i % 4) * 9, p.x + ox * 3.6, p.y + 58 + (i % 5) * 12);
          ctx.stroke();
        }
        ctx.fillStyle = '#bfeaff'; ctx.font = '900 19px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('SCOOPING ' + Math.round(sortie.tank) + '%', p.x, p.y - 58);
      }
    }
    // The falling water curtain.
    for (const d of sortie.drops) {
      if (d.landed) continue;
      const p = P(d.x, d.y, d.z); if (!p) continue;
      const w = clamp(p.s * 78, 26, 215);
      const grad = ctx.createLinearGradient(p.x, p.y - w * 0.5, p.x, p.y + w * 0.9);
      grad.addColorStop(0, 'rgba(120,205,255,0.25)'); grad.addColorStop(1, 'rgba(70,170,255,0.75)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.28, p.y - w * 0.5);
      ctx.lineTo(p.x + w * 0.28, p.y - w * 0.5);
      ctx.lineTo(p.x + w * 0.52, p.y + w * 0.9);
      ctx.lineTo(p.x - w * 0.52, p.y + w * 0.9);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(220,245,255,0.85)'; ctx.lineWidth = 2.4;
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(p.x + i * w * 0.07, p.y - w * 0.42);
        ctx.lineTo(p.x + i * w * 0.12, p.y + w * (0.78 + (Math.abs(i) % 3) * 0.09)); ctx.stroke();
      }
    }
  }
  // Grand Tour: thermal spiral columns + drifting sky lanterns.
  if (sortie.def.id === 'tour') {
    for (const th of THERMALS) {
      for (let i = 0; i < 7; i++) {
        const rise = ((time * 44 + i * 62) % 400);
        const p = P(th.x + Math.cos(rise / 46 + i) * 62, 30 + rise, th.z + Math.sin(rise / 46 + i) * 62);
        if (!p) continue;
        ctx.strokeStyle = `rgba(139,224,212,${0.75 - rise / 620})`;
        ctx.lineWidth = clamp(p.s * 3, 2, 7);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, clamp(p.s * 66, 12, 150), clamp(p.s * 15, 4, 34), 0, 0, 7); ctx.stroke();
      }
      const lab = P(th.x, 470, th.z);
      if (lab) { ctx.fillStyle = '#8be0d4'; ctx.font = '900 17px system-ui'; ctx.textAlign = 'center'; ctx.fillText('THERMAL ↑', lab.x, lab.y); }
    }
    for (let i = 0; i < 42; i++) {
      const lx = -2100 + ((i * 389) % 4200), lz = -2200 + ((i * 547) % 4200);
      const p = P(lx, 150 + ((i * 71) % 190) + Math.sin(time * 0.8 + i) * 12, lz);
      if (!p || p.d > 3200) continue;
      const r = clamp(p.s * 5.5, 2.5, 17);
      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 3.2);
      g.addColorStop(0, 'rgba(255,205,110,0.95)'); g.addColorStop(0.4, 'rgba(255,150,60,0.5)'); g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.72, r, 0, 0, 7); ctx.fill();
    }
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
    const tip = P(...L(side * 17.2, 5.0, -1.8));
    if (tip) {
      for (const [lw, alpha] of [[2.0, 0.13], [1.0, 0.28], [0.5, 0.5]]) {
        ctx.strokeStyle = `rgba(255,243,214,${alpha})`; ctx.lineWidth = clamp(tip.s * lw, 1.2, 10); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
        ctx.quadraticCurveTo(tip.x + (tip.x - W / 2) * 0.07, tip.y + 22 + plane.speed * 0.10,
          tip.x + (tip.x - W / 2) * 0.16, tip.y + 48 + plane.speed * 0.22);
        ctx.stroke();
      }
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
  // Fuselage with real volume: deep hull, cheatline stripe, bubble canopy,
  // dihedral wings with chord, struts, torpedo floats, striped tail.
  face([[-2.9, 2.9, 9.5], [2.9, 2.9, 9.5], [3.4, 3.3, -2], [-3.4, 3.3, -2]], shade(paint, 1.16)); // deck
  face([[-3.4, -2.6, -2], [3.4, -2.6, -2], [2.9, -2.0, 9.5], [-2.9, -2.0, 9.5]], shade(paint, 0.62)); // belly
  face([[2.9, 2.9, 9.5], [2.9, -2.0, 9.5], [3.4, -2.6, -2], [3.4, 3.3, -2]], shade(paint, 0.92)); // starboard
  face([[-2.9, -2.0, 9.5], [-2.9, 2.9, 9.5], [-3.4, 3.3, -2], [-3.4, -2.6, -2]], shade(paint, 1.04)); // port
  face([[3.02, 0.9, 9.4], [3.02, -0.15, 9.4], [3.52, -0.4, -2], [3.52, 0.65, -2]], trim); // cheatline R
  face([[-3.02, -0.15, 9.4], [-3.02, 0.9, 9.4], [-3.52, 0.65, -2], [-3.52, -0.4, -2]], trim); // cheatline L
  face([[-3.4, 3.3, -2], [3.4, 3.3, -2], [1.4, 2.0, -14], [-1.4, 2.0, -14]], shade(paint, 1.1)); // spine
  face([[3.4, -2.6, -2], [3.4, 3.3, -2], [1.4, 2.0, -14], [1.4, -0.8, -14]], shade(paint, 0.86));
  face([[-3.4, 3.3, -2], [-3.4, -2.6, -2], [-1.4, -0.8, -14], [-1.4, 2.0, -14]], shade(paint, 0.98));
  face([[-2.9, 2.9, 9.5], [2.9, 2.9, 9.5], [1.7, 1.1, 14.5], [-1.7, 1.1, 14.5]], shade(paint, 1.22)); // cowling top
  face([[2.9, 2.9, 9.5], [2.9, -2.0, 9.5], [1.7, -1.0, 14.5], [1.7, 1.1, 14.5]], shade(paint, 0.88)); // cowling R
  face([[-2.9, -2.0, 9.5], [-2.9, 2.9, 9.5], [-1.7, 1.1, 14.5], [-1.7, -1.0, 14.5]], shade(paint, 1.0)); // cowling L
  face([[-2.35, 3.0, 6.2], [2.35, 3.0, 6.2], [2.0, 5.6, 1.2], [-2.0, 5.6, 1.2]], '#cdeef7'); // bubble canopy
  face([[2.35, 3.0, 6.2], [2.35, 1.6, 6.2], [2.0, 3.9, 1.2], [2.0, 5.6, 1.2]], '#8fc8dd');
  face([[-2.35, 1.6, 6.2], [-2.35, 3.0, 6.2], [-2.0, 5.6, 1.2], [-2.0, 3.9, 1.2]], '#a8d8ea');
  face([[-0.5, 1.9, -14], [0.5, 1.9, -14], [0.5, 9.2, -12.2], [-0.5, 9.2, -12.2]], trim); // tail fin
  face([[0.52, 5.4, -13.4], [0.52, 7.4, -12.9], [0.52, 9.2, -12.2], [0.52, 7.2, -13.1]], '#b33a2b'); // fin flash
  face([[-9.2, 2.3, -13.6], [9.2, 2.3, -13.6], [7.8, 2.3, -10.2], [-7.8, 2.3, -10.2]], shade(paint, 1.1)); // tailplane
  face([[-9.2, 1.8, -13.6], [9.2, 1.8, -13.6], [9.2, 2.3, -13.6], [-9.2, 2.3, -13.6]], trim);
  for (const side of [-1, 1]) {
    // Dihedral wing half with chord, thickness and a red tip cap.
    face([[0, 3.6, 4.6], [side * 17.5, 5.1, 3.9], [side * 16.4, 5.1, -2.2], [0, 3.6, -2.6]], shade(paint, side > 0 ? 1.18 : 1.08));
    face([[0, 2.9, 4.6], [side * 17.5, 4.4, 3.9], [side * 17.5, 5.1, 3.9], [0, 3.6, 4.6]], trim); // leading edge
    face([[side * 14.6, 5.16, 3.95], [side * 17.5, 5.16, 3.9], [side * 16.4, 5.16, -2.2], [side * 14.2, 5.16, -2.25]], '#b33a2b'); // tip cap
    // Wing struts down to the hull.
    face([[side * 2.6, -1.2, 3.6], [side * 3.3, -1.2, 3.6], [side * 8.6, 3.9, 2.6], [side * 8.0, 3.9, 2.6]], '#3a3f47');
    face([[side * 2.6, -1.2, -0.6], [side * 3.3, -1.2, -0.6], [side * 8.6, 3.9, -1.2], [side * 8.0, 3.9, -1.2]], '#454b54');
    // Torpedo float: top, outer side, tapered nose, stripe.
    const fx = side * 5.4;
    face([[fx - 1.5, -5.6, 8.5], [fx + 1.5, -5.6, 8.5], [fx + 1.5, -5.6, -7], [fx - 1.5, -5.6, -7]], trim);
    face([[fx + side * 1.5, -7.4, 8.5], [fx + side * 1.5, -5.6, 8.5], [fx + side * 1.5, -5.6, -7], [fx + side * 1.5, -7.4, -7]], shade(paint, 0.95));
    face([[fx - 1.5, -5.6, 8.5], [fx + 1.5, -5.6, 8.5], [fx + 0.8, -6.4, 12], [fx - 0.8, -6.4, 12]], shade(trim.startsWith('#') ? trim : '#fff3d6', 0.9));
    face([[side * 4.7, -2.2, 5.2], [side * 5.6, -2.2, 5.2], [side * 5.9, -5.6, 4.0], [side * 5.0, -5.6, 4.0]], '#3a3f47');
    face([[side * 4.7, -2.2, -2.8], [side * 5.6, -2.2, -2.8], [side * 5.9, -5.6, -3.8], [side * 5.0, -5.6, -3.8]], '#3a3f47');
  }
  faces.sort((a, b) => b.d - a.d);
  for (const fc of faces) {
    ctx.beginPath(); fc.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fillStyle = fc.fill; ctx.fill();
    ctx.strokeStyle = 'rgba(40,18,10,0.28)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // Wing panel lines + roundels, canopy pilot, antenna wire to the fin.
  for (const side of [-1, 1]) {
    for (const lx of [6, 10, 13.5]) {
      const a = P(...L(side * lx, 4.35 + lx * 0.085, 4.3 - lx * 0.04));
      const b = P(...L(side * lx, 4.35 + lx * 0.085, -2.4));
      if (a && b) { ctx.strokeStyle = 'rgba(40,18,10,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    const rd = P(...L(side * 11.5, 5.35, 0.8));
    if (rd) {
      const rr = clamp(rd.s * 2.1, 4, 30);
      ctx.fillStyle = '#274b73'; ctx.beginPath(); ctx.ellipse(rd.x, rd.y, rr, rr * 0.42, plane.bank, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.ellipse(rd.x, rd.y, rr * 0.62, rr * 0.26, plane.bank, 0, 7); ctx.fill();
      ctx.fillStyle = '#b33a2b'; ctx.beginPath(); ctx.ellipse(rd.x, rd.y, rr * 0.3, rr * 0.13, plane.bank, 0, 7); ctx.fill();
    }
  }
  const pilot = P(...L(0, 4.6, 3.4));
  if (pilot) {
    const pr = clamp(pilot.s * 1.05, 3, 16);
    ctx.fillStyle = '#2b1a12'; ctx.beginPath(); ctx.arc(pilot.x, pilot.y, pr, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4e3c2'; ctx.beginPath(); ctx.arc(pilot.x, pilot.y - pr * 0.35, pr * 0.82, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#8be0d4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pilot.x, pilot.y, pr * 1.02, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  }
  const mast = P(...L(0, 8.6, 0.5)), finTop = P(...L(0, 9.2, -12.2)), canopyTop = P(...L(0, 5.6, 1.2));
  if (mast && finTop && canopyTop) {
    ctx.strokeStyle = 'rgba(20,16,24,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(canopyTop.x, canopyTop.y); ctx.lineTo(mast.x, mast.y); ctx.lineTo(finTop.x, finTop.y); ctx.stroke();
  }
  // Propeller blur disc + spinning blades + spinner + registration
  const nose = P(...L(0, 0.4, 14.2));
  if (nose) {
    const r = clamp(nose.s * 6.4, 8, 90);
    ctx.fillStyle = 'rgba(30,26,34,0.30)'; ctx.beginPath(); ctx.ellipse(nose.x, nose.y, r * 0.32, r, plane.bank, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,243,214,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(nose.x, nose.y, r * 0.32, r, plane.bank, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(24,20,28,0.85)'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = plane.prop + (i * Math.PI * 2) / 3;
      ctx.lineWidth = clamp(nose.s * 0.85, 3, 12);
      ctx.beginPath(); ctx.moveTo(nose.x, nose.y);
      ctx.lineTo(nose.x + Math.cos(a) * r * 0.3, nose.y + Math.sin(a) * r * 0.94); ctx.stroke();
    }
    ctx.fillStyle = '#b33a2b'; ctx.beginPath(); ctx.arc(nose.x, nose.y, clamp(nose.s * 1.1, 3, 14), 0, 7); ctx.fill();
  }
  const reg = P(...L(3.05, 1.35, -6));
  if (reg && reg.s > 1.1) {
    ctx.fillStyle = '#fff3d6'; ctx.font = `900 ${clamp(reg.s * 2.6, 10, 30)}px system-ui`;
    ctx.textAlign = 'center'; ctx.fillText(plane.def.id === 'kestrel' ? 'SP-07' : plane.def.id === 'swift' ? 'SP-03' : plane.def.id === 'nighthawk' ? 'SP-21' : plane.def.id === 'pelican' ? 'SP-31' : 'SP-12', reg.x, reg.y);
  }
  // Nav lights
  for (const [side, col] of [[-1, '#ff4a4a'], [1, '#4aff8a']]) {
    const tip = P(...L(side * 17.5, 5.1, 1));
    if (tip) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(tip.x, tip.y, clamp(tip.s * 0.7, 2.5, 8), 0, 7); ctx.fill(); }
  }
}
export { lerp };
