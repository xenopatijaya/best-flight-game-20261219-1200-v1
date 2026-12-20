// Instruments-lit HUD: compass tape, speed/altitude tapes, radar, gauges.
import { clamp, kmh } from './config.js';
import { headingDeg } from './flight.js';
import { ISLANDS } from './world.js';
import { framingOf } from './missions.js';

const INK = '#fff3d6', AMBER = '#ffc857', TEAL = '#8be0d4';
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(18,10,34,0.62)';
  ctx.strokeStyle = 'rgba(255,200,87,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
}
export function drawHud(ctx, W, H, plane, sortie, objective, time) {
  const speed = Math.round(kmh(plane.speed));
  const alt = Math.max(0, Math.round(plane.y - 16));
  const hdg = Math.round(headingDeg(plane));
  // Compass tape (top centre)
  panel(ctx, W / 2 - 230, 16, 460, 52);
  ctx.save(); ctx.beginPath(); ctx.roundRect(W / 2 - 230, 16, 460, 52, 14); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3.6;
    const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[deg];
    ctx.fillStyle = label ? AMBER : 'rgba(255,243,214,0.6)';
    ctx.font = label ? '900 19px system-ui' : '700 13px system-ui';
    ctx.fillText(label || String(deg).padStart(3, '0'), x, 48);
    ctx.fillRect(x - 1, 54, 2, 8);
  }
  ctx.restore();
  ctx.fillStyle = '#e85d2a'; ctx.beginPath();
  ctx.moveTo(W / 2 - 9, 14); ctx.lineTo(W / 2 + 9, 14); ctx.lineTo(W / 2, 28); ctx.fill();
  // Objective banner under compass, on a pill so it never fights the sky.
  if (sortie.bannerT > 0) {
    ctx.fillStyle = 'rgba(18,10,34,0.55)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 360, 78, 720, 76, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,87,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '900 34px system-ui'; ctx.fillStyle = INK;
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 10;
    ctx.fillText(sortie.banner, W / 2, 116);
    ctx.font = '600 16px system-ui'; ctx.fillStyle = '#ffe9c4';
    const sub = sortie.bannerSub.length > 92 ? sortie.bannerSub.slice(0, 92) + '…' : sortie.bannerSub;
    ctx.fillText(sub, W / 2, 142); ctx.shadowBlur = 0;
  }
  // Speed tape (left) — big editorial numeral
  panel(ctx, 22, H / 2 - 150, 138, 300);
  ctx.textAlign = 'center'; ctx.fillStyle = AMBER; ctx.font = '800 12px system-ui';
  ctx.fillText('SPEED KM/H', 91, H / 2 - 122);
  ctx.fillStyle = plane.stalled ? '#ff5a4a' : INK; ctx.font = '900 56px system-ui';
  ctx.fillText(String(speed), 91, H / 2 - 66);
  tape(ctx, 52, H / 2 - 40, 78, 150, speed, 420, plane.stalled ? '#ff5a4a' : TEAL);
  ctx.fillStyle = INK; ctx.font = '800 15px system-ui';
  ctx.fillText(`THR ${Math.round(plane.throttle * 100)}%`, 91, H / 2 + 132);
  // Altitude tape (right)
  panel(ctx, W - 160, H / 2 - 150, 138, 300);
  ctx.fillStyle = AMBER; ctx.font = '800 12px system-ui';
  ctx.fillText('ALTITUDE M', W - 91, H / 2 - 122);
  ctx.fillStyle = INK; ctx.font = '900 56px system-ui';
  ctx.fillText(String(alt), W - 91, H / 2 - 66);
  tape(ctx, W - 130, H / 2 - 40, 78, 150, alt, 300, AMBER);
  ctx.fillStyle = INK; ctx.font = '800 15px system-ui';
  ctx.fillText(`VS ${plane.vy >= 0 ? '+' : ''}${plane.vy.toFixed(1)} M/S`, W - 91, H / 2 + 132);
  // Artificial horizon chip (centre bottom of compass zone)
  panel(ctx, W / 2 - 62, H - 128, 124, 92);
  ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H - 82, 38, 0, 7); ctx.clip();
  ctx.translate(W / 2, H - 82); ctx.rotate(-plane.bank);
  ctx.fillStyle = '#3f7fbf'; ctx.fillRect(-60, -60 + plane.pitch * 60, 120, 60);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-60, plane.pitch * 60, 120, 60);
  ctx.restore();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W / 2 - 30, H - 82); ctx.lineTo(W / 2 - 8, H - 82); ctx.lineTo(W / 2, H - 74); ctx.lineTo(W / 2 + 8, H - 82); ctx.lineTo(W / 2 + 30, H - 82); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, W / 2, H - 44);
  // Radar (bottom left)
  const rx = 104, ry = H - 104;
  ctx.fillStyle = 'rgba(10,26,30,0.78)'; ctx.strokeStyle = 'rgba(139,224,212,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(rx, ry, 78, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(139,224,212,0.3)';
  for (const r of [26, 52]) { ctx.beginPath(); ctx.arc(rx, ry, r, 0, 7); ctx.stroke(); }
  const sweep = (time * 0.9) % (Math.PI * 2);
  ctx.strokeStyle = 'rgba(139,224,212,0.85)'; ctx.beginPath();
  ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(sweep) * 78, ry + Math.sin(sweep) * 78); ctx.stroke();
  const blip = (x, z, col, s = 4) => {
    const dx = (x - plane.x) / 34, dz = (z - plane.z) / 34;
    if (Math.hypot(dx, dz) > 74) return;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(rx + dx, ry + dz, s, 0, 7); ctx.fill();
  };
  for (const isl of ISLANDS) blip(isl.x, isl.z, 'rgba(120,200,140,0.75)', 5);
  blip(objective.x, objective.z, AMBER, 6);
  ctx.fillStyle = '#fff'; ctx.save(); ctx.translate(rx, ry); ctx.rotate(plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = TEAL; ctx.font = '800 11px system-ui'; ctx.fillText('LANTERN COAST', rx, ry + 96);
  // Gauges (bottom right): fuel / hull / boost / engine heat
  panel(ctx, W - 268, H - 182, 246, 160);
  gauge(ctx, W - 248, H - 154, 206, 'FUEL', plane.fuel / sortie.def.fuel, '#ffc857');
  gauge(ctx, W - 248, H - 120, 206, 'HULL', plane.hull / plane.def.hull, '#8be0d4');
  gauge(ctx, W - 248, H - 86, 206, plane.boosting ? 'BOOST!' : 'BOOST', plane.boost / 100, '#ff8a3a');
  gauge(ctx, W - 248, H - 52, 206, plane.overheated ? 'HEAT!!' : 'HEAT', plane.heat / 100, plane.heat > 78 ? '#ff5a4a' : '#e85d2a');
  if (plane.flaps) {
    panel(ctx, 22, H / 2 + 162, 138, 38);
    ctx.textAlign = 'center'; ctx.fillStyle = TEAL; ctx.font = '900 17px system-ui';
    ctx.fillText('FLAPS DOWN', 91, H / 2 + 187);
  }
  if (plane.overheated) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff5a4a'; ctx.font = '900 26px system-ui';
    if (Math.sin(time * 9) > -0.2) ctx.fillText('⚠ ENGINE OVERHEATED — EASE OFF', W / 2, H - 228);
  }
  // Score + objective distance (top corners)
  panel(ctx, 22, 16, 218, 74);
  ctx.textAlign = 'left'; ctx.fillStyle = AMBER; ctx.font = '800 12px system-ui';
  ctx.fillText(sortie.def.name.toUpperCase(), 40, 42);
  ctx.fillStyle = INK; ctx.font = '900 32px system-ui';
  ctx.fillText(String(sortie.score).padStart(6, '0'), 40, 78);
  const dist = Math.round(Math.hypot(objective.x - plane.x, objective.z - plane.z));
  panel(ctx, W - 240, 16, 218, 74);
  ctx.fillStyle = AMBER; ctx.font = '800 12px system-ui';
  ctx.fillText(objective.label, W - 222, 42);
  ctx.fillStyle = INK; ctx.font = '900 32px system-ui';
  ctx.fillText(dist >= 1000 ? (dist / 1000).toFixed(1) + ' KM' : dist + ' M', W - 222, 78);
  // Objective direction arrow
  const bearing = Math.atan2(objective.x - plane.x, -(objective.z - plane.z));
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2; while (rel < -Math.PI) rel += Math.PI * 2;
  ctx.save(); ctx.translate(W / 2, 176); ctx.rotate(rel);
  ctx.fillStyle = AMBER; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(10, 10); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (plane.stalled) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff5a4a'; ctx.font = '900 30px system-ui';
    if (Math.sin(time * 9) > -0.2) ctx.fillText('⚠ STALL — NOSE DOWN, ADD POWER', W / 2, H - 168);
  }
  // Combo streak + wind chip under the score panel — the score chase, visible.
  if (sortie.combo >= 2) {
    panel(ctx, 22, 100, 218, 44);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ff8a3a'; ctx.font = '900 22px system-ui';
    ctx.fillText(`COMBO ×${sortie.combo}`, 40, 129);
    ctx.fillStyle = AMBER; ctx.font = '800 12px system-ui';
    ctx.fillText('STREAK', 168, 129);
  }
  {
    const windKt = Math.round(sortie.def.wind * 22 + Math.sin(time * 0.9) * sortie.def.wind * 7);
    panel(ctx, W - 240, 100, 218, 44);
    ctx.textAlign = 'left'; ctx.fillStyle = TEAL; ctx.font = '900 20px system-ui';
    ctx.fillText(`WIND ${windKt} KT`, W - 222, 128);
    ctx.fillStyle = AMBER; ctx.font = '800 12px system-ui';
    ctx.fillText(sortie.def.wind > 0.8 ? 'GUSTING' : sortie.def.wind > 0.3 ? 'BREEZY' : 'CALM', W - 96, 128);
  }
  if (['drop', 'dash', 'photo', 'fire', 'tour'].includes(sortie.def.id)) {
    panel(ctx, W / 2 - 330, H - 196, 660, 42);
    ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = '900 20px system-ui';
    ctx.fillText(sortie.def.id === 'drop'
      ? `✚ DELIVERED ${sortie.delivered}/3 · CRATES ${sortie.cratesLeft} · SPACE = DROP`
      : sortie.def.id === 'photo'
        ? `◉ PHOTO ${Math.min(sortie.idx + 1, 5)}/5 · FRAMING ${Math.round(framingOf(sortie, plane) * 100)}% · SPACE = SHUTTER`
        : sortie.def.id === 'fire'
          ? `🔥 BLAZES OUT ${sortie.doused}/3 · TANK ${Math.round(sortie.tank)}%${sortie.scooping ? ' SCOOPING…' : ''} · SPACE = DROP WATER`
          : sortie.def.id === 'tour'
            ? `🏮 LANTERN ${Math.min(sortie.idx + 1, 10)}/10 · RIDE THERMALS · WATCH ENGINE HEAT`
            : `⚓ CHECKPOINT ${Math.min(sortie.idx + 1, 6)}/6 · BUZZ LANDMARKS +200`, W / 2, H - 168);
    if (sortie.def.id === 'fire') {
      ctx.fillStyle = 'rgba(255,243,214,0.18)'; ctx.beginPath(); ctx.roundRect(W / 2 - 200, H - 150, 400, 12, 6); ctx.fill();
      ctx.fillStyle = '#4ac8ff'; ctx.beginPath(); ctx.roundRect(W / 2 - 200, H - 150, 400 * sortie.tank / 100, 12, 6); ctx.fill();
    }
  }
  // Mara on the radio — the harbour master narrates every sortie.
  if (sortie.radio) {
    panel(ctx, 22, 146, 252, 66);
    ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.arc(44, 168, 7, 0, 7); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = AMBER; ctx.font = '900 13px system-ui';
    ctx.fillText('MARA · HARBOUR RADIO', 60, 173);
    ctx.fillStyle = INK; ctx.font = 'italic 600 14.5px system-ui';
    sortie.radio.split('\n').forEach((line, i) => ctx.fillText(line, 40, 193 + i * 18));
  }
  // Photo viewfinder: corner brackets + framing meter, shutter flash.
  if (sortie.def.id === 'photo') {
    const q = framingOf(sortie, plane), cx = W / 2, cy = H / 2 - 42, hw = 300, hh = 152;
    ctx.strokeStyle = q > 0.62 ? '#7dffb0' : q > 0.34 ? AMBER : 'rgba(255,243,214,0.75)';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * hw, cy + sy * hh - sy * 52);
      ctx.lineTo(cx + sx * hw, cy + sy * hh);
      ctx.lineTo(cx + sx * hw - sx * 52, cy + sy * hh);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(18,10,34,0.62)'; ctx.beginPath(); ctx.roundRect(cx - 150, cy + hh + 14, 300, 30, 10); ctx.fill();
    ctx.fillStyle = q > 0.62 ? '#7dffb0' : AMBER;
    ctx.beginPath(); ctx.roundRect(cx - 142, cy + hh + 21, 284 * q, 16, 8); ctx.fill();
    ctx.fillStyle = INK; ctx.font = '900 14px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(q > 0.82 ? 'POSTCARD PERFECT — FIRE!' : q > 0.34 ? 'IN FRAME — SPACE!' : 'FRAME THE SUBJECT', cx, cy + hh + 34);
  }
  if (sortie.flashT > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, sortie.flashT * 1.9)})`;
    ctx.fillRect(0, 0, W, H);
  }
}
function tape(ctx, x, y, w, h, value, max, col) {
  ctx.fillStyle = 'rgba(255,243,214,0.14)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  const t = clamp(value / max, 0, 1);
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y + h * (1 - t), w, h * t, 8); ctx.fill();
  ctx.fillStyle = 'rgba(18,10,34,0.5)';
  for (let i = 1; i < 5; i++) ctx.fillRect(x, y + (h / 5) * i, w, 2);
}
function gauge(ctx, x, y, w, label, t, col) {
  ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = '800 12px system-ui';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,243,214,0.16)'; ctx.beginPath(); ctx.roundRect(x + 52, y - 8, w - 52, 15, 7); ctx.fill();
  ctx.fillStyle = t < 0.22 ? '#ff5a4a' : col;
  ctx.beginPath(); ctx.roundRect(x + 52, y - 8, Math.max(8, (w - 52) * clamp(t, 0, 1)), 15, 7); ctx.fill();
}
