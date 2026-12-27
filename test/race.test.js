'use strict';
// Pruebas de la física sin navegador: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');

// Canvas falso: acepta cualquier llamada de dibujo
const fakeCtx = () => new Proxy({}, {
  get: (t, k) => k in t ? t[k] : k === 'getImageData' ? () => ({ data: [] }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {},
});
const env = vm.createContext({ setTimeout: () => {}, document: { createElement: () => ({ getContext: fakeCtx }) } });
const src = ['util', 'sprites', 'tracks', 'audio', 'race']
  .map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8')).join('\n');
const { C, CARS, TRACKS, Race, buildTrack } = vm.runInContext(src + '\n;({ C, CARS, TRACKS, Race, buildTrack })', env);
const tracks = TRACKS.map(buildTrack);
const highway = tracks.find(t => t.linear);

// Jugador solo, sin obstáculos ni tráfico, con la carrera ya iniciada
function solo(car = 0) {
  const r = new Race({ track: highway, car });
  r.cars = [r.player];
  r.traffic = [];
  for (const s of r.segments) s.obstacles.length = 0;
  r.state = 'racing';
  return r;
}
function run(r, seconds, input) {
  for (let i = 0; i < Math.round(seconds * 60); i++) { r.player.x = 0; r.update(C.STEP, input); }
}

test('el nitro respeta el tope de velocidad', () => {
  CARS.forEach((car, i) => {
    const r = solo(i);
    run(r, 9, { up: true });
    let max = 0;
    for (let k = 0; k < 150; k++) { run(r, C.STEP, { up: true, nitro: true }); max = Math.max(max, r.player.speed); }
    const top = C.MAX_SPEED * car.top * 1.28;
    assert.ok(max > top * 0.97 && max < top * 1.02, `${car.name}: ${max} / ${top}`);
  });
});

test('el nitro se recarga según el lugar, sin pasar de 3', () => {
  [30, 27, 24, 21, 18, 15, 15, 15].forEach((seconds, i) => {
    const r = solo(), p = r.player;
    const wait = s => { for (let k = 0; k < Math.round(s * 60); k++) { p.pos = i + 1; r.tickTimers(p, C.STEP); } };
    p.nitros = 1;
    wait(seconds - 0.1);
    assert.equal(p.nitros, 1, 'lugar ' + (i + 1));
    wait(0.2);
    assert.equal(p.nitros, 2, 'lugar ' + (i + 1));
    wait(70);
    assert.equal(p.nitros, 3);
  });
});

test('los rivales usan y recargan nitro', () => {
  const r = new Race({ track: highway, difficulty: 2 });
  const rivals = r.cars.filter(c => !c.isPlayer);
  let used = 0, gained = 0, last = rivals.map(c => c.nitros);
  for (let i = 0; i < 60 * 80; i++) {
    r.update(C.STEP, {});
    rivals.forEach((c, k) => {
      if (c.nitros < last[k]) used++;
      if (c.nitros > last[k]) gained++;
      last[k] = c.nitros;
    });
  }
  assert.ok(used > 0 && gained > 0, `usó ${used}, recargó ${gained}`);
});

test('El Coloso: una vuelta que mide lo mismo que las dos autopistas juntas', () => {
  const coloso = tracks.find(t => t.id === 'coloso');
  assert.equal(coloso.laps, 1);
  assert.equal(coloso.length, tracks.filter(t => t.linear).reduce((s, t) => s + t.finishZ - t.startZ, 0));
});

test('vueltas en U de El Coloso: frenando se toman, a fondo no', () => {
  const coloso = tracks.find(t => t.id === 'coloso');
  const start = coloso.segments.findIndex(s => Math.abs(s.curve) > 6) - 80;
  const drive = (car, limit) => {
    const r = new Race({ track: coloso, car }), p = r.player;
    for (const s of coloso.segments) s.obstacles.length = 0;
    r.cars = [p];
    r.state = 'racing';
    p.travel = start * C.SEGMENT_LENGTH;
    p.z = r.zOf(p);
    p.x = 0;
    p.speed = C.MAX_SPEED * limit;
    let max = 0;
    while (p.travel < (start + 300) * C.SEGMENT_LENGTH) {
      r.update(C.STEP, { up: p.speed < C.MAX_SPEED * limit, left: p.x > 0.05, right: p.x < -0.05 });
      max = Math.max(max, Math.abs(p.x));
    }
    return max;
  };
  CARS.forEach((car, i) => assert.ok(drive(i, 0.7) < 0.5, car.name));
  assert.ok(drive(0, 1) > 1, 'RAYO a fondo debe salirse');
});

test('el retrovisor sólo muestra rivales detrás y cerca', () => {
  const r = solo(), p = r.player, SL = C.SEGMENT_LENGTH;
  p.z = 1000 * SL;
  const npc = (segs, x) => ({ ...p, isPlayer: false, z: p.z + segs * SL, x });
  r.cars = [p, npc(-10, 0.5), npc(-30, -0.5), npc(-200, 0), npc(10, 0)];
  const [far, near, ...rest] = r.rearLights();
  assert.equal(rest.length, 0);
  assert.ok(near.near > far.near);
  assert.ok(near.x > C.W / 2 && far.x < C.W / 2);
});

test('chocar o pisar un obstáculo reinicia la recarga', () => {
  const cases = {
    ...Object.fromEntries(['mud', 'slow', 'slip', 'stop'].map(type =>
      [type, (r, p) => r.hitObstacle(p, { type, offset: 0, coll: 0.2 })])),
    escenario: (r, p) => r.hitScenery(p),
    rival: (r, p) => { const npc = { ...p, isPlayer: false }; r.cars = [p, npc]; r.collideCars(); assert.equal(npc.nitroCharge, 0); },
    trafico: (r, p) => { r.traffic = [{ z: p.z, x: p.x, w: 0.2, len: 220, speed: 0, travel: p.travel }]; r.collideTraffic(); },
  };
  for (const [name, hit] of Object.entries(cases)) {
    const r = solo(), p = r.player;
    p.nitros = 1;
    p.nitroCharge = 0.9;
    hit(r, p);
    assert.equal(p.nitroCharge, 0, name);
    assert.equal(p.nitros, 1, name);
  }
});

test('los vehículos del tráfico no se atraviesan', () => {
  const r = new Race({ track: highway });
  for (let i = 0; i < 60 * 60; i++) {
    r.updateTraffic(C.STEP);
    if (i % 60) continue;
    for (const a of r.traffic) for (const b of r.traffic) {
      if (a !== b) assert.ok(Math.abs(a.z - b.z) >= (a.len + b.len) / 2 || Math.abs(a.x - b.x) >= (a.w + b.w) / 2 * 0.9);
    }
  }
});

for (const track of tracks) {
  test('la carrera termina: ' + track.name, () => {
    let result = null;
    const r = new Race({ track, difficulty: 1, onFinish: x => { result = x; } });
    for (let i = 0; i < 60 * 600 && !result; i++) {
      const x = r.player.x;
      r.update(C.STEP, { up: true, left: x > 0.08, right: x < -0.08 });
    }
    assert.ok(result, 'no terminó en 10 minutos');
    assert.equal(result.standings.length, C.RACERS);
    assert.ok(result.standings.every(s => Number.isFinite(s.time)));
  });
}
