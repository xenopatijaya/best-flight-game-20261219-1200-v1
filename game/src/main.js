// SOLSTICE POST — screens, game loop, sortie flow and screenshot staging.
import { PLANES, SORTIES, REFITS, FEATS, clamp } from './config.js';
import { scatterWorld, shipAt } from './world.js';
import { newPlane, stepPlane } from './flight.js';
import { newSortie, stepSortie, dropCrate, dropWater, snapPhoto, objectiveOf, medalFor } from './missions.js';
import { makeCamera, drawWorld, drawPlane } from './render3d.js';
import { drawHud } from './hud.js';
import { makeInput } from './input.js';
import { initAudio, engineSound, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const scatter = scatterWorld(7);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('solstice-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('solstice-' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
let selSortie = store.get('sortie', 0), selPlane = store.get('plane', 0), selRefit = store.get('refit', 0);
let screen = 'menu', paused = false, soundOn = true;
let plane = null, sortie = null, camMode = 'chase', time = 0, lastTs = 0, shake = 0;
let menuPlane = null, menuSortie = null;

const $ = (id) => document.getElementById(id);
function buildMenu() {
  $('sortie-cards').innerHTML = SORTIES.map((s, i) => `
    <button class="card ${i === selSortie ? 'sel' : ''}" data-sortie="${i}">
      <div class="no">${s.no} ${s.icon}</div><h3>${s.name}</h3><p>${s.brief}</p>
      <div class="meta">${s.meta}${store.get('best-' + s.id, 0) ? ' · BEST ' + store.get('best-' + s.id, 0) : ''}</div>
    </button>`).join('');
  $('plane-cards').innerHTML = PLANES.map((p, i) => `
    <button class="plane ${i === selPlane ? 'sel' : ''}" data-plane="${i}">
      <b style="color:${p.paint === '#f2b705' ? '#ffc857' : '#8be0d4'}">✈ ${p.name}</b>
      <span>${p.role} · top ${p.topKmh} km/h · hull ${p.hull}</span>
      <span class="bars"><i style="width:${Math.round(p.topKmh / 4)}%"></i><i style="width:${Math.round(p.agility * 72)}%"></i><i style="width:${Math.round(p.hull / 1.5)}%"></i></span>
      <span class="barlabels">SPEED&nbsp;&nbsp;AGILITY&nbsp;&nbsp;HULL</span>
    </button>`).join('');
  $('refit-cards').innerHTML = '<span class="refit-label">HANGAR REFIT</span>' + REFITS.map((r, i) => `
    <button class="refit ${i === selRefit ? 'sel' : ''}" data-refit="${i}"><b>${r.name}</b> ${r.desc}</button>`).join('');
  const wins = store.get('wins', 0), flights = store.get('flights', 0), feats = store.get('feats', []);
  $('menu-stats').innerHTML = `<span>✈ ${flights} sorties flown</span><span>★ ${wins} delivered</span><span>◎ 7 sorties · 5 seaplanes · 11 islands · ${feats.length}/${FEATS.length} feats · medals ★★★</span>`;
  document.querySelectorAll('[data-sortie]').forEach((el) => el.onclick = () => { selSortie = +el.dataset.sortie; store.set('sortie', selSortie); sfx.click(); buildMenu(); stageMenuBackdrop(); });
  document.querySelectorAll('[data-plane]').forEach((el) => el.onclick = () => { selPlane = +el.dataset.plane; store.set('plane', selPlane); sfx.click(); buildMenu(); stageMenuBackdrop(); });
  document.querySelectorAll('[data-refit]').forEach((el) => el.onclick = () => { selRefit = +el.dataset.refit; store.set('refit', selRefit); sfx.click(); buildMenu(); });
}
function stageMenuBackdrop() {
  // Live golden-hour backdrop behind the menu: plane banking toward ring 1.
  menuSortie = newSortie(SORTIES[selSortie]);
  menuPlane = newPlane(PLANES[selPlane], SORTIES[selSortie].fuel);
  Object.assign(menuPlane, { x: 180, y: 190, z: 240, heading: -0.32, bank: -0.42, pitch: 0.06, speed: 74, throttle: 0.85, boosting: true });
  menuSortie.banner = ''; menuSortie.bannerT = 0;
}
function startSortie() {
  initAudio();
  sortie = newSortie(SORTIES[selSortie]);
  plane = newPlane({ ...PLANES[selPlane] }, SORTIES[selSortie].fuel);
  const refit = REFITS[selRefit];
  if (refit.fuel) plane.fuel += refit.fuel;
  if (refit.hull) { plane.hull += refit.hull; plane.def.hull += refit.hull; }
  if (refit.topKmh) plane.def.topKmh += refit.topKmh;
  if (refit.boost) plane.boost = refit.boost;
  if (SORTIES[selSortie].id === 'drop') Object.assign(plane, { x: -620, y: 300, z: -1250, heading: 0 });
  if (SORTIES[selSortie].id === 'landing') Object.assign(plane, { x: 900, y: 320, z: -900, heading: -0.7 });
  if (SORTIES[selSortie].id === 'dash') Object.assign(plane, { x: 60, y: 150, z: -420, heading: 0.45 });
  if (SORTIES[selSortie].id === 'photo') Object.assign(plane, { x: -160, y: 215, z: 1250, heading: 0.34 });
  if (SORTIES[selSortie].id === 'fire') Object.assign(plane, { x: 380, y: 170, z: 1280, heading: 1.15 });
  if (SORTIES[selSortie].id === 'tour') Object.assign(plane, { x: 0, y: 210, z: 980, heading: 0 });
  screen = 'play'; paused = false; time = 0;
  $('menu').classList.add('hidden'); $('result').classList.add('hidden'); $('howto').classList.add('hidden');
  store.set('flights', store.get('flights', 0) + 1);
}
function showResult() {
  screen = 'result';
  const best = Math.max(store.get('best-' + sortie.def.id, 0), sortie.score);
  store.set('best-' + sortie.def.id, best);
  if (sortie.won) store.set('wins', store.get('wins', 0) + 1);
  store.set('feats', [...new Set([...store.get('feats', []), ...sortie.feats])]);
  $('result-kicker').textContent = sortie.def.no + ' · ' + sortie.def.name.toUpperCase();
  $('result-title').textContent = sortie.won ? 'Delivered before dark' : 'Sortie lost to the dusk';
  $('result-medal').textContent = medalFor(sortie);
  const rows = [
    [sortie.score, 'SCORE'], [best, 'BEST'], [Math.floor(sortie.t / 60) + ':' + String(Math.floor(sortie.t % 60)).padStart(2, '0'), 'TIME'],
    [sortie.def.id === 'drop' ? sortie.delivered + '/3' : sortie.def.id === 'fire' ? sortie.doused + '/3' : sortie.idx + '/' + sortie.targets.length, 'OBJECTIVES'],
    [Math.max(0, Math.round(plane.fuel)) + ' L', 'FUEL LEFT'], [Math.max(0, Math.round(plane.hull)), 'HULL'],
    [sortie.clean, 'CLEAN CENTRES'], ['×' + sortie.bestCombo, 'BEST COMBO'],
  ];
  $('result-grid').innerHTML = rows.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  $('result-note').textContent = sortie.note + (sortie.feats.length ? ' Feats: ' + sortie.feats.join(' · ') + '.' : '');
  $('result').classList.remove('hidden');
}
const input = makeInput(canvas, {
  onKey(code) {
    if (screen === 'play') {
      if (code === 'Space' && sortie.def.id === 'drop') { if (dropCrate(sortie, plane)) sfx.drop(); }
      if (code === 'Space' && sortie.def.id === 'photo') { const r = snapPhoto(sortie, plane); if (r) { sfx.shutter(); if (r === 'photo-hit') setTimeout(() => sfx.radio(), 240); } }
      if (code === 'Space' && sortie.def.id === 'fire') { if (dropWater(sortie, plane)) sfx.drop(); }
      if (code === 'KeyF') { plane.flaps = !plane.flaps; sfx.flap(); }
      if (code === 'KeyC') camMode = camMode === 'chase' ? 'cockpit' : camMode === 'cockpit' ? 'tower' : 'chase';
      if (code === 'KeyP') { paused = !paused; $('paused').classList.toggle('hidden', !paused); }
      if (code === 'Escape') toMenu();
    } else if (code === 'Enter') startSortie();
  },
});
function toMenu() {
  screen = 'menu'; engineSound(0, false, false);
  $('result').classList.add('hidden'); $('menu').classList.remove('hidden');
  buildMenu(); stageMenuBackdrop();
}
$('btn-fly').onclick = startSortie;
$('btn-how').onclick = () => { initAudio(); $('howto').classList.remove('hidden'); };
$('btn-how-close').onclick = () => $('howto').classList.add('hidden');
$('btn-sound').onclick = () => { soundOn = !soundOn; setMuted(!soundOn); $('btn-sound').textContent = soundOn ? 'SOUND ON' : 'SOUND OFF'; };
$('btn-again').onclick = startSortie;
$('btn-next').onclick = () => { selSortie = (selSortie + 1) % SORTIES.length; startSortie(); };
$('btn-menu').onclick = toMenu;

function frame(ts) {
  requestAnimationFrame(frame);
  const dt = clamp((ts - lastTs) / 1000 || 0.016, 0, 0.05);
  lastTs = ts;
  if (screen === 'menu') {
    time += dt;
    menuPlane.heading += dt * 0.045;
    menuPlane.x += Math.sin(menuPlane.heading) * 26 * dt;
    menuPlane.z += -Math.cos(menuPlane.heading) * 26 * dt;
    menuPlane.y = 190 + Math.sin(time * 0.5) * 14;
    const cam = makeCamera(menuPlane, 'chase', 0, time);
    drawWorld(ctx, W, H, cam, menuPlane, menuSortie, scatter, time, SORTIES[selSortie].id);
    drawPlane(ctx, W, H, cam, menuPlane, time);
    return;
  }
  if (!plane || !sortie) return;
  if (screen === 'play' && !paused && !sortie.done) {
    time += dt;
    const inp = input.read();
    const ev = stepPlane(plane, inp, dt, time, sortie.def.wind);
    if (ev.event === 'hard-impact' || ev.event === 'crashed') { shake = 14; sfx.crash(); }
    if (ev.event === 'touchdown') sfx.thump();
    for (const e of stepSortie(sortie, plane, dt, time, ev)) {
      if (e === 'ring') sfx.ring(false); if (e === 'ring-clean') sfx.ring(true);
      if (e === 'drop-hit') sfx.hit(); if (e === 'drop-miss') sfx.miss();
      if (e === 'buzz') sfx.ring(true);
      if (e === 'douse') { sfx.douse(); setTimeout(() => sfx.radio(), 300); }
      if (e === 'douse-miss') sfx.miss();
      if (e === 'thermal') sfx.scoop();
    }
    engineSound(plane.throttle, plane.boosting, true);
    if (sortie.done) setTimeout(showResult, 900);
  }
  shake = Math.max(0, shake - dt * 30);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  const cam = makeCamera(plane, camMode, screen === 'play' ? input.read().lookYaw : 0, time);
  drawWorld(ctx, W, H, cam, plane, sortie, scatter, time, sortie.def.id);
  if (camMode !== 'cockpit') drawPlane(ctx, W, H, cam, plane, time);
  else drawCockpitFrame();
  ctx.restore();
  drawHud(ctx, W, H, plane, sortie, objectiveOf(sortie, time), time);
}
function drawCockpitFrame() {
  ctx.fillStyle = 'rgba(24,16,28,0.92)';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 150); ctx.quadraticCurveTo(W / 2, H - 230, W, H - 150); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, H - 150); ctx.quadraticCurveTo(W / 2, H - 230, W, H - 150); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const x = W / 2 - 260 + i * 130, y = H - 92;
    ctx.fillStyle = '#12283f'; ctx.strokeStyle = '#8be0d4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 42, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffc857'; ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(time * (0.7 + i * 0.23) + i) * 32, y + Math.sin(time * (0.7 + i * 0.23) + i) * 32); ctx.stroke();
  }
}

// Deterministic screenshot staging (?shot=cover|menu|drop|landing)
function stageShot(name) {
  try { localStorage.clear(); } catch { /* staging only */ }
  selSortie = 0; selPlane = 0; selRefit = 0;
  buildMenu(); stageMenuBackdrop();
  if (name === 'menu') { screen = 'menu'; time = 4.2; return; }
  $('menu').classList.add('hidden');
  screen = 'play'; paused = true;
  if (name === 'cover') {
    // Pinewood Fire cover: Pelican water-bomber dropping the curtain on Copper Ridge.
    selSortie = 5; sortie = newSortie(SORTIES[5]); plane = newPlane(PLANES[4], 164);
    Object.assign(plane, { x: 1160, y: 205, z: 1010, heading: 0.94, bank: -0.3, pitch: 0.03, speed: 82, throttle: 0.88, boosting: false, boost: 64, vy: 1.6, prop: 1.1, heat: 63 });
    sortie.score = 940; sortie.doused = 0; sortie.combo = 2; sortie.tank = 88; sortie.feats = ['SEA SCOOP', 'FULL TANK', 'LOW PASS'];
    sortie.drops.push({ x: 1395, y: 122, z: 835, vx: 0, vz: 0, vy: 0, landed: false });
    sortie.radio = '“Steam rising — that is\nthe one, love!”';
    sortie.banner = 'WATER AWAY — COPPER RIDGE BLAZE';
    sortie.bannerSub = 'Scooped the sea · curtain falling · 7 sorties · 5 seaplanes';
    sortie.bannerT = 9;
    time = 6.4;
  } else if (name === 'drop') {
    selSortie = 1; sortie = newSortie(SORTIES[1]); plane = newPlane(PLANES[0], 121);
    const ship = shipAt(12);
    Object.assign(plane, { x: ship.x - 190, y: 195, z: ship.z + 330, heading: 0.42, bank: 0.3, pitch: -0.05, speed: 79, throttle: 0.8, boost: 48, vy: -2.8 });
    sortie.delivered = 1; sortie.cratesLeft = 3; sortie.score = 900; sortie.combo = 2;
    sortie.crates.push({ x: ship.x - 60, y: 118, z: ship.z + 130, vx: 0, vz: 0, vy: 0, spin: 1, landed: false, hit: false });
    sortie.banner = 'MEDKIT AWAY — AIM UPWIND'; sortie.bannerSub = 'Gusts shove the crate · delivered 1/3'; sortie.bannerT = 9;
    time = 12;
  } else if (name === 'landing') {
    selSortie = 2; sortie = newSortie(SORTIES[2]); plane = newPlane(PLANES[0], 74);
    Object.assign(plane, { x: 10, y: 62, z: 870, heading: 0.02, bank: 0.05, pitch: -0.03, speed: 47, throttle: 0.42, boost: 80, vy: -2.4 });
    sortie.idx = 3; sortie.score = 2100;
    sortie.banner = 'FINAL — RUNWAY 36 AHEAD'; sortie.bannerSub = '169 km/h · sink gentle · centre the strip'; sortie.bannerT = 9;
    time = 9.1;
  }
  // Render one frozen frame immediately for capture.
  const cam = makeCamera(plane, 'chase', 0, time);
  drawWorld(ctx, W, H, cam, plane, sortie, scatter, time, sortie.def.id);
  drawPlane(ctx, W, H, cam, plane, time);
  drawHud(ctx, W, H, plane, sortie, objectiveOf(sortie, time), time);
  window.__shotReady = true;
}
window.__game = { get screen() { return screen; }, startSortie, toMenu,
  state: () => ({ screen, score: sortie?.score, idx: sortie?.idx, done: sortie?.done, won: sortie?.won, speed: plane?.speed, y: plane?.y, heat: plane?.heat, flaps: plane?.flaps, tank: sortie?.tank, doused: sortie?.doused, feats: sortie?.feats }) };
const shot = params.get('shot');
if (shot) stageShot(shot); else { buildMenu(); stageMenuBackdrop(); }
requestAnimationFrame(frame);
