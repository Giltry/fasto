'use strict';

// ---------------------------------------------------------------------------
// Generación procedural de todos los gráficos (estilo pixel-art).
// Todo se dibuja en canvas pequeños que luego se escalan sin suavizado.
// ---------------------------------------------------------------------------
const Sprites = (() => {
  const cache = {};

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function rgb(hex) {   // '#rgb', '#rrggbb' o 'rgb(r,g,b)'
    if (hex[0] === 'r') return hex.match(/\d+/g).map(Number);
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(ch => ch + ch).join('');
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, amt) {
    const [r, g, b] = rgb(hex);
    const f = v => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
    return `rgb(${f(r)},${f(g)},${f(b)})`;
  }
  function circle(g, x, y, r, col) {
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  function ellipse(g, x, y, rx, ry, col) {
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
  }
  function poly(g, pts, col) {
    g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath(); g.fill();
  }

  // Endurece los bordes suavizados (pixel-art nítido) y, si se pide, añade un contorno de 1 px
  function pixelate(c, outline) {
    const w = c.width, h = c.height, g = c.getContext('2d'), im = g.getImageData(0, 0, w, h), d = im.data;
    const solid = new Uint8Array(w * h);
    for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3] >= 110 ? 1 : 0;
    const [r0, g0, b0] = rgb(outline || '#000');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, k = i * 4;
      if (solid[i]) { d[k + 3] = 255; continue; }
      const edge = outline && ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w]));
      d[k] = r0; d[k + 1] = g0; d[k + 2] = b0; d[k + 3] = edge ? 255 : 0;
    }
    g.putImageData(im, 0, 0);
  }

  // Lienzo de w x h: `under` y `over` admiten transparencias; `draw` lleva contorno
  function sprite(w, h, draw, opts) {
    const { outline = '#17131f', shadow, under, over } = opts || {};
    const body = mk(w, h), bg = body.getContext('2d');
    draw(bg, (x, y, rw, rh, col) => { bg.fillStyle = col; bg.fillRect(x, y, rw, rh); });
    pixelate(body, outline);
    const c = mk(w, h), g = c.getContext('2d');
    if (shadow) ellipse(g, shadow[0], shadow[1], shadow[2], shadow[3], 'rgba(0,0,0,0.38)');
    if (under) under(g);
    g.drawImage(body, 0, 0);
    if (over) over(g);
    return c;
  }

  // -------------------------------------------------------------------------
  // AUTOS (vista trasera, 96x60)
  // -------------------------------------------------------------------------
  // body: [arriba, abajo] · cabin: [arriba, abajo, ancho arriba, ancho abajo]
  const SHAPES = {
    rayo:     { body: [24, 44], cabin: [8, 24, 38, 60], spoiler: 'wing', lamps: 'round' },
    titan:    { body: [22, 44], cabin: [6, 22, 46, 68], stripes: true, lamps: 'bars' },
    vibora:   { body: [26, 44], cabin: [13, 26, 30, 50], spoiler: 'big', lamps: 'blade' },
    fantasma: { body: [26, 44], roadster: true, lamps: 'round' },
    // vehículos civiles
    sedan:    { body: [22, 44], cabin: [4, 22, 50, 68], lamps: 'block', civil: true },
    hatch:    { body: [20, 44], cabin: [2, 20, 62, 76], lamps: 'block', civil: true },
    pickup:   { body: [26, 44], cabin: [8, 26, 42, 56], lamps: 'block', civil: true, bed: true },
  };

  function tailLamp(g, R, kind, x, y, dir) {
    if (kind === 'round') {
      for (const cx of [x + 4, x + 12]) {
        circle(g, cx, y + 4, 4.4, '#3a0008'); circle(g, cx, y + 4, 3.4, '#e01828');
        R(cx - 2, y + 2, 2, 2, '#ff9a90');
      }
    } else if (kind === 'bars') {
      R(x - 1, y - 1, 18, 10, '#200008');
      for (let i = 0; i < 3; i++) { R(x + i * 6, y, 4, 8, '#d81424'); R(x + i * 6, y, 4, 2, '#ff6a60'); }
    } else if (kind === 'blade') {
      const ox = dir > 0 ? x : x + 16;
      poly(g, [[ox - dir, y - 1], [ox + dir * 17, y + 3], [ox + dir * 17, y + 6], [ox - dir, y + 9]], '#200008');
      poly(g, [[ox, y + 1], [ox + dir * 16, y + 4], [ox + dir * 16, y + 5], [ox, y + 7]], '#ff2a3a');
      R(dir > 0 ? x : x + 12, y + 3, 4, 2, '#ffb0a0');
    } else {
      R(x - 1, y - 1, 18, 10, '#2a0a10');
      R(x, y, 16, 8, '#c81424'); R(x, y, 16, 2, '#ff5a50');
      R(dir > 0 ? x + 11 : x, y + 3, 5, 5, '#ffa030');
      R(x + 6, y + 5, 4, 3, '#f0e8e0');
    }
  }

  function drawCar(type, color, t) {
    const s = SHAPES[type], [bt, bb] = s.body;
    const hi = shade(color, 0.6), lt = shade(color, 0.25), dk = shade(color, -0.25), dk2 = shade(color, -0.5);
    const draw = (g, R) => {
      // llantas con dibujo
      for (const x of [6, 74]) {
        R(x + 1, 36, 14, 20, '#1b1b22'); R(x, 38, 16, 16, '#1b1b22');
        for (let y = 40; y < 55; y += 3) { R(x + 2, y, 5, 1, '#3c3c48'); R(x + 9, y + 1, 5, 1, '#3c3c48'); }
      }
      // alerón alto: soportes detrás de la cabina
      if (s.spoiler === 'big') { R(26 + t * 2, 9, 4, bt - 8, '#23232c'); R(66 + t * 2, 9, 4, bt - 8, '#23232c'); }

      if (s.cabin) {
        const [ct, cb, wt, wb] = s.cabin;
        for (let y = ct; y < cb; y++) {
          const p = (y - ct) / (cb - ct - 1), off = Math.round(t * 5 * (1 - p));
          const w = Math.round((wt + (wb - wt) * Math.pow(p, 0.8)) / 2) * 2, x = 48 - w / 2 + off;
          const round = y === ct ? 3 : y === ct + 1 ? 1 : 0;
          R(x + round, y, w - round * 2, 1, y < ct + 2 ? hi : y < ct + 4 ? lt : dk);
          if (y < ct + 4) continue;
          R(x, y, 2, 1, lt);
          if (y >= cb - 1) continue;
          const q = (y - ct - 4) / (cb - ct - 5);   // cristal: de oscuro a reflejo del cielo
          R(x + 5, y, w - 10, 1, q < 0.35 ? '#10182c' : q < 0.7 ? '#1a2846' : '#284068');
          const sx = Math.round(x + w * 0.3 - (y - ct) * 0.6);
          R(sx, y, 5, 1, '#5f86bc'); R(sx + 7, y, 2, 1, '#456a9c');
        }
        if (!s.bed) { R(34 + t * 3, cb - 7, 8, 6, '#0b1020'); R(54 + t * 3, cb - 7, 8, 6, '#0b1020'); }   // asientos
        R(44 + t * 4, ct + 4, 8, 1, '#c01828');
        if (s.stripes) for (const x of [38, 52]) R(x + t * 5, ct, 6, 4, '#f4f4f4');
      }
      if (s.roadster) {
        const o = t * 4;
        R(26 + o, bt - 7, 18, 8, '#2a2028'); R(52 + o, bt - 7, 18, 8, '#2a2028');
        R(28 + o, bt - 10, 14, 3, '#c8ccd4'); R(54 + o, bt - 10, 14, 3, '#c8ccd4');
        R(30 + o, bt - 8, 10, 2, '#2a2028'); R(56 + o, bt - 8, 10, 2, '#2a2028');
        R(30 + o, bt - 6, 12, 7, '#b02030');
        circle(g, 36 + o, bt - 12, 8, '#e0a000'); circle(g, 35 + o, bt - 13, 6.4, '#ffc818'); circle(g, 33 + o, bt - 16, 2, '#fff0a0');
        R(28 + o, bt - 13, 16, 3, '#23232c'); R(35 + o, bt - 20, 3, 7, '#d02030');
      }

      // carrocería con hombros redondeados
      for (let y = bt; y < bb; y++) {
        const a = y - bt, b = bb - 1 - y;
        const inset = a === 0 ? 6 : a === 1 ? 3 : a === 2 ? 1 : b === 0 ? 3 : b === 1 ? 1 : 0;
        const col = a === 0 ? hi : a < 4 ? lt : b < 3 ? dk2 : b < 7 ? dk : color;
        R(4 + inset, y, 88 - inset * 2, 1, col);
      }
      R(10, bt + 1, 30, 1, hi);
      // costado visible al girar
      if (t) {
        const x = t < 0 ? 86 : 4;
        R(x, bt + 3, 6, bb - bt - 5, dk2); R(t < 0 ? 86 : 9, bt + 3, 1, bb - bt - 5, dk);
      }
      // salpicaderas sobre las llantas
      R(4, bb - 7, 3, 6, dk2); R(89, bb - 7, 3, 6, dk2);

      if (s.stripes) for (const x of [38, 52]) { R(x, bt, 6, bb - bt - 3, '#f4f4f4'); R(x, bb - 7, 6, 4, '#c4c4cc'); }
      // panel trasero entre luces
      if (!s.stripes) R(26, bt + 5, 44, 9, s.civil ? dk : '#23232c');
      if (type === 'rayo') for (let y = bt + 6; y < bt + 13; y += 2) R(28, y, 40, 1, '#454552');
      if (type === 'vibora') { R(26, bt + 9, 44, 1, '#ff2a3a'); }
      if (s.bed) { R(26, bt + 5, 44, 9, dk); R(26, bt + 5, 44, 1, dk2); R(44, bt + 7, 8, 2, '#23232c'); }
      if (type === 'fantasma') { R(26, bt + 5, 44, 9, dk); R(45, bt + 6, 6, 2, '#d02030'); }
      tailLamp(g, R, s.lamps, 8, bt + 6, 1);
      tailLamp(g, R, s.lamps, 72, bt + 6, -1);

      // defensa, difusor, placa y escapes
      R(10, bb, 76, 4, s.civil ? '#3a3a44' : '#23232c'); R(22, bb + 4, 52, 4, '#17171e');
      if (!s.civil) for (let x = 30; x < 68; x += 6) R(x, bb + 1, 1, 7, '#4a4a58');
      R(37, bb - 9, 22, 8, '#2a2a32'); R(38, bb - 8, 20, 6, '#f2f0e4');
      R(38, bb - 8, 20, 1, '#3868c8');
      for (const x of [40, 44, 49, 53]) R(x, bb - 6, 3, 3, '#30303a');
      for (const x of s.civil ? [25] : [25, 63]) { R(x, bb + 2, 8, 5, '#b8bcc8'); R(x + 1, bb + 3, 6, 3, '#0c0c10'); R(x, bb + 2, 8, 1, '#f0f2f8'); }

      if (s.spoiler === 'wing') {
        R(18 + t * 2, bt - 3, 4, 4, '#23232c'); R(74 + t * 2, bt - 3, 4, 4, '#23232c');
        R(6 + t * 2, bt - 7, 84, 4, color); R(6 + t * 2, bt - 7, 84, 1, hi); R(6 + t * 2, bt - 4, 84, 1, dk2);
        R(4 + t * 2, bt - 8, 3, 7, dk); R(89 + t * 2, bt - 8, 3, 7, dk);
      } else if (s.spoiler === 'big') {
        R(3 + t, 4, 90, 5, color); R(3 + t, 4, 90, 1, hi); R(3 + t, 8, 90, 1, dk2);
        R(1 + t, 2, 4, 11, dk); R(91 + t, 2, 4, 11, dk); R(1 + t, 2, 4, 1, lt); R(91 + t, 2, 4, 1, lt);
      }
    };
    const o = t * 4;
    return sprite(96, 60, draw, {
      shadow: [48, 55, 46, 4.5],
      over: s.roadster && (g => {   // parabrisas
        g.fillStyle = 'rgba(170,215,255,0.35)'; g.fillRect(22 + o, bt - 12, 52, 12);
        g.fillStyle = '#e4e8f0'; g.fillRect(22 + o, bt - 13, 52, 1); g.fillRect(21 + o, bt - 12, 1, 12); g.fillRect(74 + o, bt - 12, 1, 12);
      }),
    });
  }

  function car(type, color) {
    const key = 'car:' + type + ':' + color;
    if (!cache[key]) {
      const [bt, bb] = SHAPES[type].body;
      cache[key] = {
        straight: drawCar(type, color, 0),
        left: drawCar(type, color, -1),
        right: drawCar(type, color, 1),
        lights: [[8, bt + 6, 16, 8], [72, bt + 6, 16, 8]],
        exhaust: [[29, bb + 4], [67, bb + 4]],
      };
    }
    return cache[key];
  }

  // -------------------------------------------------------------------------
  // TRÁFICO (vehículos civiles, vista trasera)
  // -------------------------------------------------------------------------
  function wheels(R, y, xs, h) {
    for (const x of xs) {
      R(x, y, 14, h, '#1b1b22');
      for (let k = 3; k < h - 1; k += 4) { R(x + 2, y + k, 4, 1, '#3c3c48'); R(x + 8, y + k + 1, 4, 1, '#3c3c48'); }
    }
  }
  // Caja con esquinas recortadas, brillo a la izquierda y sombra a la derecha
  function box(R, x, y, w, h, color) {
    R(x + 2, y, w - 4, h, color); R(x, y + 2, w, h - 4, color);
    R(x + 3, y, w - 6, 2, shade(color, 0.5)); R(x, y + 3, 2, h - 6, shade(color, 0.3));
    R(x + w - 4, y + 3, 4, h - 6, shade(color, -0.25)); R(x + 2, y + h - 4, w - 4, 4, shade(color, -0.4));
  }
  function glass(R, x, y, w, h) {
    R(x - 1, y - 1, w + 2, h + 2, '#17171e');
    R(x, y, w, h, '#1a2846'); R(x, y + Math.round(h * 0.6), w, h - Math.round(h * 0.6), '#284068');
    for (let k = 0; k < h; k++) R(x + Math.max(0, Math.round(w * 0.3 - k * 0.5)), y + k, Math.min(5, w), 1, '#5f86bc');
  }
  function lampV(R, x, y, w, h) {
    R(x - 1, y - 1, w + 2, h + 2, '#2a0a10'); R(x, y, w, h, '#c81424');
    R(x, y, w, 2, '#ff6a60'); R(x, y + h - 5, w, 4, '#ffa030');
  }
  function plate(R, x, y) {
    R(x, y, 20, 8, '#f2f0e4'); R(x, y, 20, 1, '#3868c8');
    for (const k of [2, 6, 11, 15]) R(x + k, y + 3, 3, 3, '#30303a');
  }

  function drawVan(color) {
    return sprite(88, 84, (g, R) => {
      wheels(R, 62, [6, 68], 18);
      box(R, 4, 4, 80, 66, color);
      R(18, 3, 52, 1, '#8a8e9a'); R(24, 1, 3, 3, '#8a8e9a'); R(61, 1, 3, 3, '#8a8e9a');
      R(43, 9, 2, 52, shade(color, -0.45)); R(45, 9, 1, 52, shade(color, 0.3));
      glass(R, 12, 12, 27, 18); glass(R, 49, 12, 27, 18);
      R(8, 48, 72, 1, shade(color, -0.3)); R(8, 49, 72, 1, shade(color, 0.3));
      R(37, 38, 4, 7, '#2a2a32'); R(47, 38, 4, 7, '#2a2a32');
      lampV(R, 6, 36, 6, 20); lampV(R, 76, 36, 6, 20);
      plate(R, 34, 52);
      R(6, 68, 76, 6, '#3a3a44'); R(6, 68, 76, 1, '#6a6a78');
    }, { shadow: [44, 79, 42, 4.5] });
  }

  function drawTruck(color) {
    return sprite(112, 144, (g, R) => {
      wheels(R, 116, [8, 24, 74, 90], 21);
      box(R, 2, 2, 108, 112, color);
      for (let x = 10; x < 104; x += 8) if (x < 48 || x > 60) R(x, 10, 1, 96, shade(color, -0.18));
      R(54, 8, 3, 100, shade(color, -0.55)); R(57, 8, 1, 100, shade(color, 0.35));
      for (const x of [44, 65]) { R(x, 8, 3, 100, '#9aa0ac'); R(x, 8, 1, 100, '#e4e8f0'); R(x - 2, 62, 7, 4, '#5a5e6a'); }
      for (const y of [16, 50, 86]) { R(3, y, 5, 5, '#5a5e6a'); R(104, y, 5, 5, '#5a5e6a'); }
      for (const x of [12, 36, 52, 68, 92]) { R(x, 4, 8, 3, '#ff9a20'); R(x, 4, 8, 1, '#ffe08a'); }
      for (let x = 8; x < 104; x += 12) { R(x, 107, 6, 4, '#e02030'); R(x + 6, 107, 6, 4, '#f4f4f4'); }
      R(8, 114, 96, 3, '#2a2a32');
      R(12, 117, 88, 6, '#b8bcc8'); R(12, 117, 88, 1, '#f4f6fa'); R(12, 122, 88, 1, '#6a6e7a');
      for (const x of [4, 96]) { R(x - 1, 113, 14, 10, '#2a0a10'); R(x, 114, 12, 8, '#c81424'); R(x, 114, 12, 2, '#ff6a60'); }
      R(40, 123, 4, 12, '#3a3a44'); R(68, 123, 4, 12, '#3a3a44'); plate(R, 46, 125);
    }, { shadow: [56, 138, 54, 5] });
  }

  function drawBus(color) {
    return sprite(112, 124, (g, R) => {
      wheels(R, 98, [8, 90], 20);
      box(R, 2, 2, 108, 100, color);
      R(26, 5, 60, 8, '#17171e');
      for (let x = 30; x < 82; x += 4) if (x % 12) R(x, 7, 2, 4, '#ffb830');
      glass(R, 10, 17, 92, 28); R(55, 17, 2, 28, '#17171e');
      for (const x of [20, 36, 66, 82]) { R(x, 34, 9, 11, '#0f1830'); R(x + 2, 30, 5, 5, '#0f1830'); }
      R(2, 50, 108, 6, '#f4f4f4'); R(2, 56, 108, 2, shade(color, -0.4));
      R(26, 62, 60, 20, shade(color, -0.35));
      for (let y = 64; y < 81; y += 3) R(29, y, 54, 1, shade(color, -0.65));
      lampV(R, 7, 62, 10, 20); lampV(R, 95, 62, 10, 20);
      plate(R, 46, 86);
      R(4, 95, 104, 8, '#3a3a44'); R(4, 95, 104, 1, '#6a6a78');
      R(18, 103, 8, 5, '#8a8e9a'); R(20, 104, 4, 3, '#0c0c10');
    }, { shadow: [56, 118, 54, 5] });
  }

  const VEHICLES = {
    sedan:  { w: 500, len: 1.1, draw: col => drawCar('sedan', col, 0), lights: [[8, 28, 16, 8], [72, 28, 16, 8]] },
    hatch:  { w: 470, len: 1.0, draw: col => drawCar('hatch', col, 0), lights: [[8, 26, 16, 8], [72, 26, 16, 8]] },
    pickup: { w: 530, len: 1.3, draw: col => drawCar('pickup', col, 0), lights: [[8, 32, 16, 8], [72, 32, 16, 8]] },
    van:    { w: 560, len: 1.4, draw: drawVan, lights: [[6, 36, 6, 20], [76, 36, 6, 20]] },
    truck:  { w: 800, len: 2.4, draw: drawTruck, lights: [[4, 114, 12, 8], [96, 114, 12, 8]] },
    bus:    { w: 800, len: 2.2, draw: drawBus, lights: [[7, 62, 10, 20], [95, 62, 10, 20]] },
  };

  function vehicle(kind, color) {
    const key = 'veh:' + kind + ':' + color;
    if (!cache[key]) {
      const v = VEHICLES[kind];
      const img = v.draw(color);
      cache[key] = { straight: img, left: img, right: img, lights: v.lights, exhaust: [], w: v.w, len: v.len };
    }
    return cache[key];
  }

  // -------------------------------------------------------------------------
  // ESCENARIO (luz desde arriba a la izquierda)
  // -------------------------------------------------------------------------
  // Follaje: racimos [x, y, r] en tonos de oscuro a claro, con hojas sueltas
  function foliage(g, blobs, tones, rng) {
    tones.forEach((col, k) => {
      for (const [x, y, r] of blobs) circle(g, x - k * r * 0.13, y - k * r * 0.17, r * (1 - k * 0.2), col);
    });
    for (const [x, y, r] of blobs) for (let i = 0; i < r * 2.5; i++) {
      const a = rng() * Math.PI * 2, q = Math.sqrt(rng()) * r * 0.9, lx = Math.cos(a) * q, ly = Math.sin(a) * q;
      const lit = Util.limit(Math.round(1.5 - (lx + ly * 1.3) / r * 1.3 + rng() - 0.5), 0, tones.length - 1);
      g.fillStyle = tones[lit]; g.fillRect(Math.round(x + lx), Math.round(y + ly), 2, 1);
    }
  }

  function palm(rng) {
    const lean = (rng() - 0.5) * 20;
    const cx = Math.round(32 + lean), cy = 30;
    const c = sprite(64, 104, (g, R) => {
      for (let y = 30; y < 102; y++) {
        const p = (104 - y) / 74, w = 5 + Math.round((1 - p) * 3), x = Math.round(32 + lean * p * p - w / 2);
        R(x, y, w, 1, y % 6 < 2 ? '#6a4320' : '#a06c38'); R(x, y, 2, 1, y % 6 < 2 ? '#8a5a2c' : '#c89050'); R(x + w - 1, y, 1, 1, '#523216');
      }
      const greens = ['#14582a', '#1f7a34', '#36a044', '#74cc58'];
      for (const a of [0.5, 9.5, 2, 8, 3.5, 6.5, 5, 0.9, 9.1]) {
        const ang = Math.PI * (1 + a / 10), len = 25 + rng() * 5;
        for (let t = 0; t < len; t++) {
          const x = Util.limit(cx + Math.cos(ang) * t, 2, 60), y = cy + Math.sin(ang) * t * 0.75 + 0.034 * t * t;
          const hang = Math.round((1 - Math.abs(t / len - 0.45)) * 7);
          for (let k = 0; k < hang; k++) if ((t + k) % 3) R(Math.round(x), Math.round(y + k), 1, 1, greens[k < 2 ? 2 : k < 4 ? 1 : 0]);
          R(Math.round(x), Math.round(y), 2, 1, greens[t % 5 ? 2 : 3]);
        }
      }
      for (const [dx, dy] of [[-4, 3], [3, 4], [0, 1]]) { circle(g, cx + dx, cy + dy, 3, '#5a3414'); R(cx + dx - 1, cy + dy - 2, 1, 1, '#b07840'); }
    }, { outline: '#10301c', shadow: [32, 101, 12, 2.5] });
    return { img: c, w: 1500, coll: 0.12 };
  }

  function tree(rng) {
    const jig = () => (rng() - 0.5) * 5;
    const blobs = [[15 + jig(), 41, 12], [49 + jig(), 41, 12], [32, 43, 14], [20 + jig(), 25, 14], [45 + jig(), 26, 13], [32 + jig(), 16, 13]];
    const c = sprite(64, 80, (g, R) => {
      R(28, 46, 8, 32, '#6b4423'); R(28, 46, 3, 32, '#8f6034'); R(34, 46, 2, 32, '#4a2c14');
      poly(g, [[28, 72], [22, 79], [42, 79], [36, 72]], '#5c3a1c');
      foliage(g, blobs, ['#17522a', '#237034', '#379142', '#66b84e'], rng);
    }, { outline: '#0f3018', shadow: [32, 77, 18, 2.8] });
    return { img: c, w: 1700, coll: 0.14 };
  }

  function pine() {
    const c = sprite(56, 100, (g, R) => {
      R(24, 84, 8, 15, '#5c3a1c'); R(24, 84, 3, 15, '#83552c');
      for (let i = 4; i >= 0; i--) {
        const top = 2 + i * 15, h = 26, hw = 11 + i * 3.7, base = top + h;
        const edge = side => {
          const pts = [[28, top]];
          for (let k = 0; k <= 4; k++) { pts.push([28 + side * hw * (1 - k / 4), base - (k % 2 ? 4 : 0)]); }
          return pts;
        };
        poly(g, edge(1), '#143f2c'); poly(g, edge(-1), '#1f5e3a');
        poly(g, [[28, top + 6], [28 - hw * 0.55, base - 4], [28 - hw * 0.2, base - 5]], '#2f7a4a');
        poly(g, [[28, top], [28 - hw * 0.62, top + h * 0.62], [28 - hw * 0.35, top + h * 0.5], [28 - hw * 0.12, top + h * 0.66], [28 + hw * 0.15, top + h * 0.46], [28 + hw * 0.5, top + h * 0.56]], '#f6faff');
        poly(g, [[28, top], [28 + hw * 0.02, top + h * 0.5], [28 + hw * 0.15, top + h * 0.46], [28 + hw * 0.5, top + h * 0.56]], '#bccfe4');
      }
    }, { outline: '#0c2a1e', shadow: [28, 97, 15, 2.5] });
    return { img: c, w: 1300, coll: 0.12 };
  }

  function cactus() {
    const c = sprite(44, 80, (g, R) => {
      const tube = (x, y, w, h) => {
        for (let k = 0; k < w; k++) {
          const e = Math.min(k, w - 1 - k), cut = e === 0 ? 3 : e === 1 ? 1 : 0;
          R(x + k, y + cut, 1, h - cut, k < 2 ? '#5cb868' : k > w - 4 ? '#1d6630' : k % 3 === 0 ? '#257a38' : '#38984a');
        }
        for (let q = y + 5; q < y + h - 2; q += 6) for (let k = 3; k < w; k += 3) R(x + k, q + k % 2, 1, 1, '#d8f0b0');
      };
      tube(4, 18, 8, 24); R(6, 36, 12, 8, '#38984a'); R(6, 36, 12, 2, '#5cb868'); R(6, 42, 12, 2, '#1d6630');
      tube(32, 26, 8, 24); R(27, 44, 12, 8, '#2f8a42'); R(27, 44, 12, 2, '#5cb868'); R(27, 50, 12, 2, '#1d6630');
      tube(15, 6, 14, 73);
      R(19, 3, 6, 4, '#ff5a90'); R(21, 2, 2, 3, '#ffd0e0'); R(34, 23, 4, 4, '#ff5a90');
    }, { outline: '#123a1e', shadow: [22, 77, 13, 2.5] });
    return { img: c, w: 800, coll: 0.12 };
  }

  // Roca de caras planas en un lienzo de W x H
  function stone(W, H, base, top, outline) {
    const P = pts => pts.map(([x, y]) => [x * W, y * H]);
    return sprite(W, H, (g, R) => {
      poly(g, P([[0.03, 0.96], [0.1, 0.45], [0.3, 0.14], [0.62, 0.06], [0.87, 0.32], [0.97, 0.96]]), base);
      poly(g, P([[0.62, 0.06], [0.87, 0.32], [0.97, 0.96], [0.66, 0.96], [0.58, 0.42]]), shade(base, -0.3));
      poly(g, P([[0.1, 0.45], [0.3, 0.14], [0.62, 0.06], [0.58, 0.42], [0.32, 0.5]]), top);
      poly(g, P([[0.3, 0.14], [0.62, 0.06], [0.5, 0.2], [0.32, 0.24]]), shade(top, 0.35));
      poly(g, P([[0.62, 0.06], [0.87, 0.32], [0.72, 0.36], [0.58, 0.42]]), shade(top, -0.18));
      poly(g, P([[0.03, 0.96], [0.08, 0.74], [0.95, 0.8], [0.97, 0.96]]), shade(base, -0.42));
      const crack = shade(base, -0.5);
      for (let k = 0; k < 6; k++) R(Math.round(W * 0.4 + k * 1.2), Math.round(H * 0.52 + k * 1.5), 1, 2, crack);
      R(Math.round(W * 0.2), Math.round(H * 0.6), 3, 1, crack); R(Math.round(W * 0.76), Math.round(H * 0.55), 2, 2, crack);
    }, { outline, shadow: [W / 2, H * 0.94, W * 0.49, H * 0.06] });
  }
  function rock(base, top) { return { img: stone(64, 40, base, top, '#221c1c'), w: 1300, coll: 0.3 }; }

  function bush(col, col2) {
    const c = sprite(48, 28, g => {
      foliage(g, [[11, 18, 8], [37, 18, 8], [24, 17, 10], [17, 12, 8], [31, 12, 8]], [shade(col2, -0.25), col2, col, shade(col, 0.3)], Util.rng(7));
    }, { outline: shade(col2, -0.6), shadow: [24, 25, 21, 2.5] });
    return { img: c, w: 800, coll: 0 };
  }

  function flowers(rng) {
    const c = sprite(56, 24, (g, R) => {
      for (let i = 0; i < 16; i++) { const x = 2 + Math.floor(rng() * 50); R(x, 15 + Math.floor(rng() * 4), 1, 9, i % 2 ? '#3a7a24' : '#5aa034'); }
      for (let i = 0; i < 10; i++) {
        const x = 4 + i * 5 + Math.floor(rng() * 2), y = 4 + Math.floor(rng() * 9);
        const col = ['#ff5a7a', '#ffd83a', '#ffffff', '#b070ff'][Math.floor(rng() * 4)];
        R(x, y + 2, 1, 22 - y, '#3a7a24'); R(x + 1, y + 8, 2, 1, '#5aa034');
        R(x - 2, y, 5, 1, col); R(x, y - 2, 1, 5, col); R(x - 1, y - 1, 3, 3, col); R(x, y, 1, 1, col === '#ffd83a' ? '#b05a10' : '#ffb010');
      }
    }, { outline: '#2a5a1c' });
    return { img: c, w: 800, coll: 0 };
  }

  function hay() {
    const rng = Util.rng(11);
    const c = sprite(52, 48, (g, R) => {
      circle(g, 26, 24, 22, '#a87420'); circle(g, 25, 23, 20.5, '#dba940');
      for (let r = 18; r > 2; r -= 4) { circle(g, 26, 24, r, '#b8842a'); circle(g, 25.5, 23.5, r - 1.4, '#e4b850'); }
      for (let i = 0; i < 110; i++) {
        const a = rng() * Math.PI * 2, q = rng() * 20;
        R(Math.round(26 + Math.cos(a) * q), Math.round(24 + Math.sin(a) * q), rng() < 0.5 ? 2 : 1, 1, rng() < 0.5 ? '#f8dc88' : '#94641a');
      }
    }, { outline: '#4a300c', shadow: [26, 45, 24, 3] });
    return { img: c, w: 850, coll: 0.3 };
  }

  function building(rng, day) {
    const w = 36 + Math.floor(rng() * 20), h = 70 + Math.floor(rng() * 60), W = w * 2, H = h * 2;
    const c = mk(W, H), g = c.getContext('2d');
    const R = (x, y, rw, rh, col) => { g.fillStyle = col; g.fillRect(x, y, rw, rh); };
    const pick = list => list[Math.floor(rng() * list.length)];
    const col = pick(day ? ['#d8b48a', '#c8705a', '#e6dcc0', '#8fb0c0', '#b8a0b8'] : ['#2b2440', '#1f2a44', '#3a2a3a', '#28303a', '#332848']);
    const hi = shade(col, day ? 0.35 : 0.22), dk = shade(col, -0.22), dk2 = shade(col, -0.45), top = 14;
    // azotea: tinaco o caseta y antena
    if (rng() < 0.5) { R(12, 4, 14, 8, dk2); R(12, 4, 14, 1, hi); R(14, 12, 2, 3, '#444'); R(22, 12, 2, 3, '#444'); }
    else { R(W - 32, 6, 20, 9, dk); R(W - 32, 6, 20, 1, hi); }
    if (rng() < 0.6) { R(W >> 1, 0, 1, 14, '#666'); R((W >> 1) - 1, 0, 3, 2, '#ff3030'); }
    // muro, costado en sombra y cornisa
    R(0, top, W, H - top, col); R(W - 8, top, 8, H - top, dk2); R(0, top, 1, H - top, hi);
    R(0, top, W, 4, hi); R(0, top + 4, W, 2, dk2);
    const style = Math.floor(rng() * 3), sx = style === 1 ? 14 : 10, ww = style === 1 ? 9 : 6;
    for (let y = top + 11; y < H - 26; y += 12) {
      if (style === 2) R(0, y + 9, W - 8, 1, dk);
      for (let x = 6; x + ww < W - 10; x += sx) {
        const lit = rng() < (day ? 0.3 : 0.45);
        const pane = day ? (lit ? '#c8ecff' : '#4f7294') : lit ? (rng() < 0.8 ? '#ffd86a' : '#8ae0ff') : '#15151f';
        R(x - 1, y - 1, ww + 2, 9, dk2); R(x, y, ww, 7, pane);
        if (day || lit) R(x, y, ww, 2, shade(pane, 0.45));
        R(x - 1, y + 7, ww + 2, 1, hi);
        if (style === 1) R(x + 4, y, 1, 7, dk2);
      }
    }
    // planta baja con local y toldo
    R(0, H - 20, W - 8, 20, dk); R(0, H - 21, W - 8, 1, hi);
    R(6, H - 13, W - 32, 11, day ? '#7fb4d0' : '#ffe09a'); R(W - 22, H - 14, 9, 14, dk2);
    const awn = pick(['#d03038', '#2a70c0', '#2a9050', '#e08a20']);
    for (let x = 4; x < W - 26; x += 6) { R(x, H - 18, 3, 5, awn); R(x + 3, H - 18, 3, 5, '#f4f0e8'); }
    if (rng() < 0.5) {   // letrero
      const neon = pick(['#ff2ad4', '#2ad4ff', '#ffe14a', '#4aff8a']), ny = 34 + Math.floor(rng() * (H - 100));
      R(7, ny - 1, W - 22, 14, '#17131f'); R(8, ny, W - 24, 12, neon); R(10, ny + 2, W - 28, 8, '#17131f');
      for (let x = 14; x < W - 22; x += 8) R(x, ny + 4, 5, 4, neon);
    }
    return { img: c, w: w * 75, coll: 0 };
  }

  function lamp() {
    const c = sprite(32, 128, (g, R) => {
      R(12, 18, 4, 108, '#6a7080'); R(12, 18, 1, 108, '#a8b0c0');
      R(10, 112, 8, 15, '#4a4e5c'); R(10, 112, 2, 15, '#7a8090');
      R(12, 12, 14, 3, '#6a7080'); R(12, 12, 14, 1, '#a8b0c0'); R(12, 13, 4, 6, '#6a7080');
      R(19, 15, 10, 3, '#4a4e5c'); R(20, 18, 8, 2, '#fff6c0');
    }, { under: g => { circle(g, 24, 20, 8, 'rgba(255,236,150,0.22)'); circle(g, 24, 20, 5, 'rgba(255,240,170,0.35)'); } });
    return { img: c, w: 450, coll: 0.06 };
  }

  function billboard(rng, text) {
    const col = ['#d01818', '#1840d0', '#18a040', '#e0a000', '#9020c0'][Math.floor(rng() * 5)];
    const c = sprite(128, 80, (g, R) => {
      for (const x of [22, 100]) { R(x, 48, 6, 31, '#5a5e6a'); R(x, 48, 2, 31, '#9aa0ac'); }
      for (let k = 0; k < 24; k++) { R(28 + k * 3, 52 + k, 3, 2, '#4a4e5a'); }
      R(1, 4, 126, 46, '#3a3e4a'); R(1, 4, 126, 1, '#9aa0ac'); R(4, 7, 120, 40, col);
      R(4, 7, 120, 4, shade(col, 0.35)); R(4, 41, 120, 6, shade(col, -0.35));
      for (let k = 0; k < 3; k++) poly(g, [[92 + k * 11, 11], [98 + k * 11, 11], [84 + k * 11, 41], [78 + k * 11, 41]], shade(col, 0.18));
      for (const x of [24, 62, 100]) { R(x, 1, 6, 3, '#c8ccd4'); R(x, 4, 6, 2, '#fff6c0'); }
      R(4, 50, 120, 2, '#6a6e7a');
      g.font = 'bold 24px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#17131f'; g.fillText(text, 66, 29);
      g.fillStyle = '#fff'; g.fillText(text, 64, 27);
    });
    return { img: c, w: 2600, coll: 0.2 };
  }

  function chevron(dir) {
    const c = sprite(32, 52, (g, R) => {
      R(14, 25, 4, 26, '#8a909c'); R(14, 25, 1, 26, '#c8ccd4');
      R(1, 1, 30, 25, '#17131f'); R(2, 2, 28, 23, '#ffce10'); R(2, 2, 28, 2, '#fff08a'); R(2, 23, 28, 2, '#c88a00');
      for (const k of [0, 11]) for (let y = 0; y < 17; y++) {
        const off = 8 - Math.abs(8 - y), x = dir > 0 ? 5 + k + off : 22 - k - off;
        R(x, 5 + y, 5, 1, '#17131f');
      }
    });
    return { img: c, w: 520, coll: 0.08 };
  }

  function snowman() {
    const c = sprite(40, 60, (g, R) => {
      const ball = (x, y, r) => { circle(g, x, y, r, '#b4c8de'); circle(g, x - 1, y - 1.5, r * 0.88, '#e2ecf6'); circle(g, x - 2, y - 3, r * 0.6, '#ffffff'); };
      for (let k = 0; k < 9; k++) { R(8 - k, 34 - k, 2, 1, '#6a4320'); R(31 + k, 34 - k, 1, 1, '#6a4320'); }
      ball(20, 45, 14); ball(20, 25, 10);
      R(16, 23, 2, 3, '#17131f'); R(22, 23, 2, 3, '#17131f'); R(16, 31, 1, 1, '#17131f'); R(18, 32, 4, 1, '#17131f'); R(23, 31, 1, 1, '#17131f');
      R(20, 27, 7, 2, '#ff8a10'); R(20, 28, 4, 1, '#c85a00');
      R(11, 33, 18, 4, '#d02030'); R(11, 33, 18, 1, '#ff6a60'); R(24, 36, 4, 8, '#b01828');
      R(10, 14, 20, 2, '#23232c'); R(13, 3, 14, 11, '#23232c'); R(14, 4, 2, 7, '#4a4a58'); R(13, 11, 14, 3, '#d02030');
      for (const y of [42, 48]) R(19, y, 2, 2, '#17131f');
    }, { outline: '#3a4a64', shadow: [20, 57, 15, 2.5] });
    return { img: c, w: 700, coll: 0.15 };
  }

  function banner() {
    const c = sprite(320, 128, (g, R) => {
      for (const x of [1, 307]) {   // torres de celosía
        R(x, 1, 12, 127, '#3a3e4a'); R(x, 1, 3, 127, '#d4d8e0'); R(x + 9, 1, 3, 127, '#8a909c');
        for (let y = 2; y < 126; y += 12) for (let k = 0; k < 6; k++) { R(x + 3 + k, y + k, 1, 2, '#b0b6c2'); R(x + 8 - k, y + 6 + k, 1, 2, '#b0b6c2'); }
      }
      R(13, 6, 294, 46, '#c81824'); R(13, 40, 294, 6, '#9a1018');
      for (let x = 13; x < 307; x += 6) for (let r = 0; r < 2; r++) {
        const on = ((x - 13) / 6 + r) % 2;
        R(x, 6 + r * 5, 6, 5, on ? '#17131f' : '#f8f8f8'); R(x, 42 + r * 5, 6, 5, on ? '#f8f8f8' : '#17131f');
      }
      for (const x of [40, 88, 226, 274]) { R(x, 1, 10, 4, '#c8ccd4'); R(x + 1, 4, 8, 2, '#fff6c0'); }
      g.font = 'bold 24px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#4a0008'; g.fillText('FASTO  GP', 162, 31);
      g.fillStyle = '#ffd23a'; g.fillText('FASTO  GP', 160, 29);
    });
    return { img: c, w: C.ROAD_WIDTH * 2.5, coll: 0 };
  }

  // -------------------------------------------------------------------------
  // OBSTACULOS EN PISTA
  // -------------------------------------------------------------------------
  function cone() {
    const c = sprite(28, 32, (g, R) => {
      R(2, 27, 24, 4, '#c84a00'); R(2, 27, 24, 1, '#ff9a40');
      for (let y = 2; y < 28; y++) {
        const w = 3 + Math.round((y - 2) * 0.6), x = 14 - Math.round(w / 2);
        const white = (y > 9 && y < 14) || (y > 18 && y < 23);
        R(x, y, w, 1, white ? '#f4f4f4' : '#ff7410');
        R(x, y, Math.ceil(w * 0.3), 1, white ? '#ffffff' : '#ffa850'); R(x + w - Math.ceil(w * 0.3), y, Math.ceil(w * 0.3), 1, white ? '#b8bcc8' : '#c84a00');
      }
    }, { shadow: [15, 30, 13, 2] });
    return { img: c, w: 230, coll: 0.13 };
  }
  function slick(col, sheen, outline) {
    const c = sprite(72, 20, g => {
      ellipse(g, 38, 10, 32, 8, col); ellipse(g, 15, 13, 13, 5, col); ellipse(g, 60, 6, 10, 4, col);
      ellipse(g, 32, 8, 18, 3.5, sheen[0]); ellipse(g, 28, 7.5, 12, 2.2, sheen[1]); ellipse(g, 25, 7, 6, 1.2, sheen[2]);
      ellipse(g, 54, 12, 6, 1.4, sheen[0]);
    }, { outline });
    return { img: c, w: 820, coll: 0.36 };
  }
  function boulder(base, top) { return { img: stone(52, 40, base, top, '#17131f'), w: 540, coll: 0.25 }; }
  function block() {
    const c = sprite(60, 32, (g, R) => {
      poly(g, [[6, 6], [54, 6], [56, 22], [59, 31], [1, 31], [4, 22]], '#c4c8d0');
      R(6, 6, 48, 3, '#f8f8fc'); poly(g, [[4, 22], [56, 22], [59, 31], [1, 31]], '#8a909c');
      for (let k = 0; k < 6; k++) poly(g, [[7 + k * 9, 10], [11 + k * 9, 10], [8 + k * 9, 20], [4 + k * 9, 20]], '#d82430');
      for (const x of [12, 44]) { R(x, 1, 5, 5, '#ffa020'); R(x + 1, 1, 2, 2, '#fff0a0'); }
      R(20, 27, 6, 4, '#3a3e4a'); R(35, 27, 6, 4, '#3a3e4a');
    }, { shadow: [30, 30, 29, 2] });
    return { img: c, w: 720, coll: 0.33 };
  }
  function mud(c1, c2) {
    const c = sprite(80, 24, g => {
      ellipse(g, 40, 13, 37, 9, c1); ellipse(g, 14, 16, 12, 5, c1); ellipse(g, 66, 9, 11, 5, c1);
      ellipse(g, 24, 13, 15, 5, c2); ellipse(g, 54, 12, 17, 5, c2);
      ellipse(g, 24, 14, 11, 3, shade(c1, -0.25)); ellipse(g, 54, 13, 12, 3, shade(c1, -0.25));
      ellipse(g, 21, 13, 5, 1, shade(c2, 0.45)); ellipse(g, 50, 12, 6, 1, shade(c2, 0.45)); ellipse(g, 38, 18, 4, 1, c2);
    }, { outline: shade(c1, -0.45) });
    return { img: c, w: 980, coll: 0.45 };
  }
  function snowpile() {
    const c = sprite(72, 28, g => {
      ellipse(g, 36, 19, 33, 8, '#a8bcd4'); ellipse(g, 24, 14, 17, 9, '#a8bcd4'); ellipse(g, 48, 15, 16, 8, '#a8bcd4');
      ellipse(g, 33, 17, 29, 7, '#dce8f4'); ellipse(g, 23, 12, 14, 7, '#dce8f4'); ellipse(g, 46, 13, 13, 6, '#dce8f4');
      ellipse(g, 21, 10, 9, 4, '#ffffff'); ellipse(g, 44, 11, 8, 3, '#ffffff');
    }, { outline: '#6a80a0', shadow: [36, 25, 34, 3] });
    return { img: c, w: 950, coll: 0.44 };
  }

  const OBSTACLE_MAKERS = {
    cone: cone,
    oil: () => slick('#15131c', ['#3a2a5c', '#5a3a94', '#4a90a8'], '#08070c'),
    ice: () => slick('#8ed0f0', ['#b8e8fc', '#dcf6ff', '#ffffff'], '#4a90b8'),
    boulder: () => boulder('#7d776d', '#a39d92'),
    boulder_red: () => boulder('#94532f', '#b8744a'),
    boulder_snow: () => boulder('#6f7884', '#f2f6fa'),
    block: block,
    mud: () => mud('#5a3a1a', '#6e4a25'),
    sand: () => mud('#c8954a', '#b5823a'),
    snowpile: snowpile,
  };

  function obstacle(kind) {
    const key = 'ob:' + kind;
    if (!cache[key]) cache[key] = OBSTACLE_MAKERS[kind]();
    return cache[key];
  }

  // Sprite de escenario por nombre (con variaciones cacheadas)
  function scenery(kind, rng) {
    const variants = { palm: 4, building: 10, building_day: 10, billboard: 4, flowers: 4, tree: 3 };
    const n = variants[kind] || 1;
    const v = Math.floor(rng() * n);
    const key = 'sc:' + kind + ':' + v;
    if (cache[key]) return cache[key];
    const r = Util.rng(Util.hash(key));
    let s;
    switch (kind) {
      case 'palm': s = palm(r); break;
      case 'tree': s = tree(r); break;
      case 'pine': s = pine(); break;
      case 'cactus': s = cactus(); break;
      case 'rock': s = rock('#837c71', '#a8a196'); break;
      case 'rock_red': s = rock('#9a5634', '#c07a4e'); break;
      case 'rock_snow': s = rock('#6f7884', '#f2f6fa'); break;
      case 'bush': s = bush('#2f8f2f', '#226b22'); break;
      case 'drybush': s = bush('#9a8a3a', '#7a6a2a'); break;
      case 'flowers': s = flowers(r); break;
      case 'hay': s = hay(); break;
      case 'building': s = building(r); break;
      case 'building_day': s = building(r, true); break;
      case 'lamp': s = lamp(); break;
      case 'billboard': s = billboard(r, ['FASTO', 'TURBO', 'NITRO', '¡GO!'][v]); break;
      case 'chevronL': s = chevron(-1); break;
      case 'chevronR': s = chevron(1); break;
      case 'snowman': s = snowman(); break;
      case 'banner': s = banner(); break;
      default: s = rock('#837c71', '#a8a196');
    }
    cache[key] = s;
    return s;
  }

  // -------------------------------------------------------------------------
  // FONDOS (capas panorámicas que se repiten cada 1280 px = una vuelta de 360°)
  // -------------------------------------------------------------------------
  const BG_W = 1280;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function tileNoise(rng, terms) {
    const ph = terms.map(() => rng() * Math.PI * 2);
    return x => terms.reduce((s, [k, a], i) => s + a * Math.sin(2 * Math.PI * k * x / BG_W + ph[i]), 0);
  }

  // Dibuja algo tres veces para que la capa empalme; la semilla hace idénticas las copias
  function wrap(g, rng, draw) {
    const seed = (rng() * 4294967296) >>> 0;
    for (const ox of [-BG_W, 0, BG_W]) { g.save(); g.translate(ox, 0); draw(Util.rng(seed)); g.restore(); }
  }
  const painter = g => (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  function skyLayer(theme, rng) {
    const H = 200, c = mk(BG_W, H), g = c.getContext('2d');
    // degradado en franjas con tramado
    const top = rgb(theme.sky[0]), low = rgb(theme.sky[1]), levels = 16;
    const im = g.getImageData(0, 0, BG_W, H), d = im.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < BG_W; x++) {
      const p = Math.min(1, Math.floor(y / (H - 20) * levels + BAYER[(y % 4) * 4 + x % 4] / 16) / levels), k = (y * BG_W + x) * 4;
      for (let i = 0; i < 3; i++) d[k + i] = top[i] + (low[i] - top[i]) * p;
      d[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const R = painter(g);
    if (theme.stars) {
      for (let i = 0; i < 190; i++) {
        const x = rng() * BG_W, y = rng() * H * 0.75, col = rng() < 0.7 ? '#ffffff' : '#ffe6a0';
        R(x, y, 1, 1, col);
        if (i % 14 === 0) { R(x - 1, y, 3, 1, 'rgba(255,255,255,0.5)'); R(x, y - 1, 1, 3, 'rgba(255,255,255,0.5)'); }
      }
    }
    // sol o luna, con halo escalonado
    const s = theme.sun, disc = mk(BG_W, H), dg = disc.getContext('2d');
    for (let k = 4; k > 0; k--) circle(g, s.x, s.y, s.r + k * k * 2.2, `rgba(255,250,215,${theme.moon ? 0.05 : 0.1})`);
    circle(dg, s.x, s.y, s.r, s.color);
    if (theme.moon) {
      circle(dg, s.x + 2, s.y + 1, s.r - 2, shade(s.color, -0.08));
      for (const [x, y, r] of [[-4, -3, 3], [4, 3, 2.4], [-2, 5, 1.6], [5, -5, 1.5]]) circle(dg, s.x + x, s.y + y, r, shade(s.color, -0.2));
    } else { circle(dg, s.x, s.y, s.r * 0.84, shade(s.color, 0.18)); circle(dg, s.x, s.y, s.r * 0.6, shade(s.color, 0.36)); }
    pixelate(disc);
    g.drawImage(disc, 0, 0);
    // nubes: cúmulos de tres tonos, o jirones si el tema no tiene
    const sky = mk(BG_W, H), sg = sky.getContext('2d'), SR = painter(sg);
    for (let i = 0; i < (theme.clouds ? 13 : 16); i++) {
      const cx = (i + rng() * 0.8) * BG_W / (theme.clouds ? 13 : 16), cy = 28 + rng() * 85, size = 0.55 + rng() * 0.75;
      wrap(sg, rng, r => {
        if (!theme.clouds) {
          for (let k = 0; k < 4; k++) { const w = (20 + r() * 60) * size; SR(cx - w / 2 + r() * 24, cy + 30 + k * 3, w, k % 2 ? 1 : 2, shade(theme.sky[1], k % 2 ? 0.08 : 0.2)); }
          return;
        }
        // cada nube en su lienzo: así el corte de la base no afecta a las vecinas
        const cloud = mk(150, 70), cg = cloud.getContext('2d'), base = 48;
        theme.clouds.forEach((col, t) => {
          for (let k = 0; k < 7; k++) {
            const u = k / 6 - 0.5, bulge = 1 - 4 * u * u;
            circle(cg, 75 + u * 62 * size - t * 1.2, base - (6 + bulge * 7 + t * 2.2) * size, (8 + bulge * 9 + k * 5 % 4) * size * (1 - t * 0.14), col);
          }
        });
        cg.clearRect(0, base, 150, 70);   // base plana
        sg.drawImage(cloud, Math.round(cx - 75), Math.round(cy - base));
      });
    }
    pixelate(sky);
    g.drawImage(sky, 0, 0);
    return c;
  }

  // Cerros suaves por columnas: borde iluminado, cuerpo y base en sombra tramada
  function hills(g, H, f, [edge, light, body, dark]) {
    const R = painter(g);
    for (let x = 0; x < BG_W; x++) {
      const h = Math.max(1, Math.round(f(x))), y = H - h, lit = f(x + 3) > f(x - 3);
      R(x, y, 1, h, body);
      R(x, y, 1, lit ? 7 + x % 2 * 2 : 3 + x % 2, light);
      R(x, y, 1, 1, edge);
      R(x, y + 18 + x % 2 * 3, 1, Math.max(0, h - 18 - x % 2 * 3), dark);
    }
  }

  // Montaña facetada: ladera izquierda con luz, derecha en sombra y nieve opcional
  function mountain(g, rng, x, base, h, w, [light, body, dark, snow, snowDark], snowLine) {
    const top = base - h, n = 7, left = [], right = [], ridge = [];
    for (let k = 0; k <= n; k++) {
      const p = k / n, j = k && k < n ? 1 : 0;
      left.push([x - w * p * (0.92 + rng() * 0.16 * j), top + h * p + (rng() - 0.5) * h * 0.09 * j]);
      right.push([x + w * p * (0.92 + rng() * 0.16 * j), top + h * p + (rng() - 0.5) * h * 0.09 * j]);
      ridge.push([x + (k % 2 ? 1 : -0.6) * w * 0.1 * j + w * p * 0.12, top + h * p]);
    }
    poly(g, [...left, ...right.slice().reverse()], dark);
    poly(g, [...left, ...ridge.slice().reverse()], body);
    for (const k of [1, 3, 5]) {   // aristas secundarias
      poly(g, [left[k], ridge[k], [ridge[k][0] - w * 0.16, ridge[k][1] + h * 0.22], [left[k][0] + w * 0.04, left[k][1] + h * 0.1]], light);
      poly(g, [ridge[k], right[k], [right[k][0] - w * 0.1, right[k][1] + h * 0.13]], shade(dark, -0.12));
    }
    if (!snowLine) return;
    const cut = Math.round(n * snowLine), zig = (from, to, m) => {
      const pts = [];
      for (let k = 0; k <= m; k++) pts.push([from[0] + (to[0] - from[0]) * k / m, from[1] + (to[1] - from[1]) * k / m + (k % 2 ? h * 0.13 : -h * 0.02)]);
      return pts;
    };
    poly(g, [...left.slice(0, cut + 1), ...zig(left[cut], ridge[cut], 5), ...ridge.slice(0, cut + 1).reverse()], snow);
    poly(g, [...ridge.slice(0, cut + 1), ...zig(ridge[cut], right[cut], 5), ...right.slice(0, cut + 1).reverse()], snowDark);
  }

  function farTree(g, x, y, r, [dark, mid, light]) {
    const R = painter(g);
    R(x - 1, y - r, 2, r + 1, '#5a3a1a');
    circle(g, x, y - r * 1.7, r, dark); circle(g, x - r * 0.7, y - r * 1.2, r * 0.7, dark); circle(g, x + r * 0.7, y - r * 1.2, r * 0.7, dark);
    circle(g, x - r * 0.25, y - r * 1.9, r * 0.7, mid); circle(g, x - r * 0.45, y - r * 2.1, r * 0.35, light);
  }
  function farPine(g, x, y, h, [dark, light], snow) {
    const w = h * 0.3;
    for (let k = 2; k >= 0; k--) {
      const t = y - h + k * h * 0.24, b = t + h * 0.5, q = w * (0.5 + k * 0.25);
      poly(g, [[x, t], [x + q, b], [x, b - 1]], dark); poly(g, [[x, t], [x, b - 1], [x - q, b]], light);
      if (snow) poly(g, [[x, t], [x + q * 0.4, t + h * 0.2], [x, t + h * 0.15], [x - q * 0.55, t + h * 0.27]], '#f6faff');
    }
    painter(g)(x - 1, y - 2, 2, 3, '#4a2c14');
  }
  function house(g, x, y, w, h, wall, roof, window) {
    const R = painter(g);
    R(x, y - h, w, h, wall); R(x + w - 3, y - h, 3, h, shade(wall, -0.25));
    poly(g, [[x - 2, y - h], [x + w * 0.5, y - h - w * 0.45], [x + w + 2, y - h]], roof);
    R(x + 2, y - h + 2, 3, 3, window); R(x + w - 7, y - h + 2, 3, 3, window); R(x + w / 2 - 1, y - 5, 3, 5, shade(wall, -0.5));
  }

  const SCENES = {
    coast(fg, FH, ng, NH, rng) {
      const F = painter(fg), N = painter(ng), sea = FH - 36;
      for (let i = 0; i < 6; i++) {
        const x = (i + rng() * 0.7) * BG_W / 6, h = 14 + rng() * 26, w = 50 + rng() * 60;
        wrap(fg, rng, r => mountain(fg, r, x, sea + 1, h, w, ['#a4bce0', '#8ca8d2', '#7894c4']));
      }
      ['#a8e0f4', '#6cc0ea', '#4aa6de', '#358ed0', '#2a78be'].forEach((col, k) => F(0, sea + [0, 2, 7, 14, 23][k], BG_W, 40, col));
      for (let i = 0; i < 420; i++) { const q = rng(); F(rng() * BG_W, sea + 2 + q * 32, 2 + q * 9, 1, rng() < 0.45 ? '#e8faff' : '#7cc8ee'); }
      for (let i = 0; i < 7; i++) {   // veleros
        const x = (i + 0.2 + rng() * 0.6) * BG_W / 7, y = sea + 6 + rng() * 8, s = 0.8 + rng() * 0.6, sail = ['#ffffff', '#ff6a5a', '#ffd84a'][i % 3];
        poly(fg, [[x, y - 15 * s], [x, y - 2], [x + 9 * s, y - 2]], sail); poly(fg, [[x - 1, y - 12 * s], [x - 1, y - 2], [x - 6 * s, y - 2]], shade(sail, -0.15));
        F(x - 7 * s, y - 1, 16 * s, 3, '#7a3a20'); F(x - 6 * s, y + 3, 14 * s, 1, '#c8f0ff');
      }
      const n = tileNoise(rng, [[2, 3], [5, 2.5], [11, 1]]);
      hills(ng, NH, x => 27 + n(x), ['#fff2c4', '#f4dca0', '#e4c47e', '#3c9c3c']);
      for (let i = 0; i < 34; i++) {
        const x = (i + rng() * 0.8) * BG_W / 34, y = NH - 26 - n(x), kind = i % 11, h = 15 + rng() * 9, lean = (rng() - 0.5) * 7;
        if (kind === 3) house(ng, x, y + 2, 17, 8, ['#ffffff', '#ffd8b0', '#bfe4f0'][i % 3], '#d8503a', '#4f7294');
        else if (kind === 7) {   // sombrilla
          N(x, y - 6, 1, 8, '#ffffff'); poly(ng, [[x - 6, y - 5], [x - 3, y - 9], [x + 4, y - 9], [x + 7, y - 5]], '#e83a48'); poly(ng, [[x - 2, y - 5], [x - 1, y - 9], [x + 2, y - 9], [x + 3, y - 5]], '#ffffff');
        } else wrap(ng, rng, () => {
          for (let k = 0; k < h; k++) N(x + lean * (k / h) * (k / h), y + 2 - k, 2, 1, k % 3 ? '#9a6a38' : '#6a4320');
          for (const [dx, dy] of [[-8, 3], [-7, -1], [-3, -4], [4, -4], [8, -1], [8, 3]]) for (let t = 0; t <= 1; t += 0.12) N(x + lean + dx * t, y + 2 - h + dy * t + t * t * 2, 2, 2, dy < 0 ? '#3aa04a' : '#1f7a34');
        });
      }
      wrap(ng, rng, () => {   // faro
        const x = 420, y = NH - 24 - n(420);
        for (let k = 0; k < 34; k++) N(x - 4 + k * 0.06, y - k, 9 - k * 0.12, 1, Math.floor(k / 7) % 2 ? '#e03a40' : '#ffffff');
        N(x - 3, y - 36, 8, 2, '#3a3e4a'); N(x - 1, y - 41, 5, 5, '#fff3a0'); poly(ng, [[x - 3, y - 41], [x + 1.5, y - 46], [x + 6, y - 41]], '#c02830');
      });
    },

    desert(fg, FH, ng, NH, rng) {
      const mesa = (x, h, w, tone) => wrap(fg, rng, r => {
        const top = FH - h, tw = w * (0.55 + r() * 0.2), wall = h * 0.55, F = painter(fg);
        poly(fg, [[x - w / 2, FH], [x - tw / 2 - 3, top + wall], [x + tw / 2 + 3, top + wall], [x + w / 2, FH]], shade(tone, -0.12));   // talud
        poly(fg, [[x + tw * 0.2, FH], [x + tw * 0.2, top + wall], [x + tw / 2 + 3, top + wall], [x + w / 2, FH]], shade(tone, -0.3));
        F(x - tw / 2, top, tw, wall + 1, tone); F(x + tw * 0.2, top, tw * 0.3, wall + 1, shade(tone, -0.22));
        for (let y = top + 5; y < top + wall; y += 5 + r() * 5) { F(x - tw / 2, y, tw * 0.7, 2, shade(tone, 0.14)); F(x + tw * 0.2, y, tw * 0.3, 2, shade(tone, -0.34)); }
        for (let k = 0; k < tw / 9; k++) F(x - tw / 2 + 3 + r() * (tw - 6), top + 3 + r() * 6, 1, wall * (0.4 + r() * 0.5), shade(tone, -0.38));   // grietas
        F(x - tw / 2, top, tw, 2, shade(tone, 0.4)); F(x - tw / 2, top, 2, wall, shade(tone, 0.25));
      });
      for (let i = 0; i < 8; i++) mesa((i + rng() * 0.7) * BG_W / 8, 34 + rng() * 26, 80 + rng() * 80, '#d98a5e');
      for (let i = 0; i < 7; i++) mesa((i + rng() * 0.6) * BG_W / 7, 40 + rng() * 46, 50 + rng() * 100, i % 3 ? '#bf5f3c' : '#b05236');
      const back = tileNoise(rng, [[3, 5], [7, 3]]), n = tileNoise(rng, [[2, 7], [5, 5], [9, 2]]);
      hills(ng, NH, x => 32 + back(x), ['#f8c888', '#eab06a', '#dc9e5a', '#c88a4a']);
      hills(ng, NH, x => 26 + n(x), ['#ffe4a8', '#f4cc84', '#e2b56b', '#d6a85e']);
      const N = painter(ng);
      for (let i = 0; i < 30; i++) {
        const x = (i + rng() * 0.8) * BG_W / 30, y = NH - 25 - n(x), h = 7 + rng() * 9;
        if (i % 4 === 0) { circle(ng, x, y, 3, '#9a5634'); N(x - 2, y - 3, 3, 1, '#d88a5c'); continue; }
        N(x, y - h, 3, h + 2, '#2f7a3a'); N(x, y - h, 1, h + 2, '#5aae60');
        N(x - 3, y - h * 0.7, 2, h * 0.35, '#2f7a3a'); N(x - 3, y - h * 0.4, 4, 2, '#2f7a3a'); N(x + 4, y - h * 0.85, 2, h * 0.4, '#256430'); N(x + 2, y - h * 0.5, 4, 2, '#256430');
      }
    },

    city(fg, FH, ng, NH, rng) {
      const F = painter(fg), N = painter(ng);
      for (let k = 0; k < 9; k++) F(0, FH - 20 - k * 8, BG_W, 8, `rgba(255,70,170,${0.2 - k * 0.022})`);   // resplandor
      const skyline = (g, R, H, cols, wMin, wVar, hMin, hVar, lit) => {
        for (let x = 0; x < BG_W;) {
          const bw = wMin + Math.floor(rng() * wVar), bh = hMin + Math.floor(rng() * hVar), at = x;
          wrap(g, rng, r => {
            const col = cols[Math.floor(r() * cols.length)], y = H - bh, crown = r();
            R(at, y, bw, bh, col); R(at, y, bw, 1, shade(col, 0.35)); R(at, y, 1, bh, shade(col, 0.2)); R(at + bw - 4, y, 4, bh, shade(col, -0.35));
            if (crown < 0.25) { R(at + bw * 0.25, y - 6, bw * 0.5, 6, col); R(at + bw * 0.25, y - 6, bw * 0.5, 1, shade(col, 0.35)); }
            else if (crown < 0.4) poly(g, [[at + bw * 0.2, y], [at + bw / 2, y - 14], [at + bw * 0.8, y]], shade(col, 0.1));
            if (crown > 0.6) { R(at + bw / 2, y - 12, 1, 12, '#5a4a78'); R(at + bw / 2 - 1, y - 13, 2, 2, '#ff3a4a'); }
            for (let wy = y + 5; wy < H - 2; wy += 5) for (let wx = at + 3; wx < at + bw - 6; wx += 4) if (r() < lit) R(wx, wy, 2, 2, ['#ffd86a', '#ffd86a', '#ffb04a', '#8ae0ff'][Math.floor(r() * 4)]);
            if (r() < lit * 0.8) { const neon = ['#ff2ad4', '#2ad4ff', '#4aff8a'][Math.floor(r() * 3)]; R(at + 3, y + 7, bw - 9, 6, neon); R(at + 5, y + 9, bw - 13, 2, '#17131f'); }
          });
          x += bw + Math.floor(rng() * 4);
        }
      };
      skyline(fg, F, FH, ['#33255c', '#2c2050', '#3a2a66'], 16, 30, 34, 74, 0.16);
      skyline(ng, N, NH, ['#1a1430', '#15112a', '#201838'], 24, 34, 30, 42, 0.36);
    },

    snow(fg, FH, ng, NH, rng) {
      for (let i = 0; i < 9; i++) {
        const x = (i + rng() * 0.5) * BG_W / 9, h = 62 + rng() * 38, w = 85 + rng() * 40;
        wrap(fg, rng, r => mountain(fg, r, x, FH, h, w, ['#a4b8d8', '#94aacc', '#8098c0', '#f0f6fc', '#c8d8ec'], 0.6));
      }
      for (let i = 0; i < 7; i++) {
        const x = (i + 0.4 + rng() * 0.5) * BG_W / 7, h = 44 + rng() * 36, w = 80 + rng() * 45;
        wrap(fg, rng, r => mountain(fg, r, x, FH, h, w, ['#7c8eb0', '#64789c', '#4c5e84', '#ffffff', '#b4c8e4'], 0.45));
      }
      const n = tileNoise(rng, [[2, 5], [5, 4], [9, 2]]);
      for (let i = 0; i < 110; i++) { const x = rng() * BG_W, h = 14 + rng() * 14; wrap(ng, rng, () => farPine(ng, x, NH - 27 - n(x), h, ['#1c4448', '#2a5a5c'], false)); }
      hills(ng, NH, x => 28 + n(x), ['#ffffff', '#f4f9ff', '#e0eaf6', '#e2e9f0']);
      for (let i = 0; i < 70; i++) {
        const x = (i + rng() * 0.9) * BG_W / 70, y = NH - 25 - n(x), h = 14 + rng() * 18;
        if (i % 18 === 9) { house(ng, x, y + 2, 20, 9, '#8a5430', '#f6faff', '#ffd86a'); for (let k = 0; k < 4; k++) circle(ng, x + 15 + k * 2, y - 18 - k * 4, 1.5 + k * 0.5, '#e8eef6'); }
        else wrap(ng, rng, () => farPine(ng, x, y, h, ['#14402c', '#22603c'], true));
      }
    },

    meadow(fg, FH, ng, NH, rng) {
      for (let i = 0; i < 8; i++) {
        const x = (i + rng() * 0.6) * BG_W / 8, h = 48 + rng() * 34, w = 85 + rng() * 50;
        wrap(fg, rng, r => mountain(fg, r, x, FH, h, w, ['#a8c4e0', '#94b2d4', '#80a0c8', '#f4faff', '#cfe0f0'], 0.3));
      }
      const a = tileNoise(rng, [[2, 9], [3, 7], [7, 3]]), b = tileNoise(rng, [[2, 8], [5, 5], [9, 2]]), F = painter(fg);
      hills(fg, FH, x => 38 + a(x), ['#b4dca4', '#98c890', '#84b884', '#74a878']);
      for (let i = 0; i < 24; i++) {   // parcelas y arboledas lejanas
        const x = rng() * BG_W, y = FH - 32 - a(x) + rng() * 8, w = 14 + rng() * 26, col = ['#c8dc80', '#e4d888', '#a4cc70'][i % 3];
        if (i % 2) for (let k = 0; k < 6; k++) F(x + k, y + k, w, 1, k % 2 ? col : shade(col, -0.1));
        else for (let k = 0; k < 6; k++) circle(fg, x + k * 4, FH - 38 - a(x + k * 4), 2.5, '#5c946c');
      }
      const n = tileNoise(rng, [[2, 8], [5, 5], [9, 2]]), N = painter(ng);
      hills(ng, NH, x => 32 + b(x), ['#a8dc68', '#80c04c', '#6cae40', '#5c9c38']);
      hills(ng, NH, x => 27 + n(x), ['#ccf084', '#9cd658', '#84c444', '#7cbf3f']);
      for (let i = 0; i < 40; i++) {
        const x = (i + rng() * 0.8) * BG_W / 40, y = NH - 25 - n(x);
        if (i % 13 === 5) { house(ng, x, y + 2, 22, 12, '#c83c34', '#f0f0f0', '#fff3c0'); continue; }
        if (i % 20 === 12) {   // molino
          poly(ng, [[x - 5, y + 2], [x - 3, y - 20], [x + 3, y - 20], [x + 5, y + 2]], '#f4ead0'); poly(ng, [[x + 1, y + 2], [x + 1, y - 20], [x + 3, y - 20], [x + 5, y + 2]], '#cfc0a0');
          poly(ng, [[x - 4, y - 20], [x, y - 26], [x + 4, y - 20]], '#b04a30'); N(x - 1, y - 3, 3, 5, '#6a4320');
          for (let k = 2; k < 16; k++) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) N(x + dx * k * 0.75, y - 20 + dy * k * 0.75, 2, 1, k % 3 ? '#ffffff' : '#8a6a4a');
          continue;
        }
        const r = 3 + rng() * 3.5; wrap(ng, rng, () => farTree(ng, x, y + 2, r, ['#1f6030', '#36883c', '#6cb850']));
      }
    },
  };

  function background(themeId) {
    const key = 'bg:' + themeId;
    if (cache[key]) return cache[key];
    const theme = THEMES[themeId], rng = Util.rng(Util.hash(key));
    const sky = skyLayer(theme, rng), far = mk(BG_W, 120), near = mk(BG_W, 80);
    SCENES[themeId](far.getContext('2d'), 120, near.getContext('2d'), 80, rng);
    if (themeId !== 'city') pixelate(far);   // la ciudad conserva su resplandor translúcido
    pixelate(near);
    return cache[key] = { sky, far, near, ground: theme.ground, top: theme.sky[0] };
  }

  return { car, vehicle, scenery, obstacle, background, shade, SHAPES };
})();
