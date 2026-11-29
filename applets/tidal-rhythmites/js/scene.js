// Isometric cutaway: x runs towards land, z runs from the near to the far face.
(function (R) {
  'use strict';

  function randomGenerator(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function grainPattern(ctx, seed, fine) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 160;
    const g = tile.getContext('2d');
    const random = randomGenerator(seed);
    const inks = fine ? ['#3a423d55', '#e1e0c343'] : ['#65462566', '#fff1bcaa', '#7f583c5c', '#ffefca66'];
    for (let i = 0; i < (fine ? 2200 : 3200); i++) {
      g.fillStyle = inks[i % inks.length];
      const x = random() * 160, y = random() * 160, size = 0.4 + random() * 1.1;
      g.fillRect(x, y, size * 1.3, size);
    }
    return ctx.createPattern(tile, 'repeat');
  }

  function path(ctx, points, fill, stroke, width = 1) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function arrow(ctx, ax, ay, bx, by, color) {
    const angle = Math.atan2(by - ay, bx - ax);
    const head = Math.min(6, Math.hypot(bx - ax, by - ay) * 0.38);
    ctx.lineCap = 'round';
    path(ctx, [[ax, ay], [bx, by]], null, color, 2);
    path(ctx, [[bx - head * Math.cos(angle - 0.5), by - head * Math.sin(angle - 0.5)], [bx, by],
      [bx - head * Math.cos(angle + 0.5), by - head * Math.sin(angle + 0.5)]], null, color, 2);
  }

  // Both canvases use CSS pixels for drawing, including on high-DPI displays.
  R.sizeCanvas = function (canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '11px "Open Sans", sans-serif';
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  };

  R.createScene = function (canvas, tideLabel) {
    const context = canvas.getContext('2d');
    const textures = { mud: grainPattern(context, 71, true), sand: grainPattern(context, 48, false) };
    const random = randomGenerator(192);
    const glints = Array.from({ length: 125 }, () => [random(), random(), random(), random()]);
    const grains = [];
    const columns = 20, rows = 9;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        for (const material of ['sand', 'mud']) {
          grains.push({
            material, u: (col + random()) / columns, z: (row + random()) / rows,
            phase: random(), size: random()
          });
        }
      }
    }
    grains.sort((a, b) => b.z - a.z);
    const sampleCount = 80;

    return function drawScene(state) {
      const { ctx, w, h } = R.sizeCanvas(canvas);
      if (!w || !h) return;
      const left = 0.068 * w, length = w * 0.718, dx = w * 0.146, dy = -0.17 * h;
      const bottom = 0.813 * h, tilt = h * 0.055;
      const unit = h * 0.042;
      const front = (x, z, y) => [left + length * x + dx * z, y + tilt * x + dy * z];
      const wave = (x, z) => 0.54 * Math.sin(11 * x + z) + 0.36 * Math.sin(21 * x - 1.8 * z) + 0.19 * Math.cos(38 * x + z);
      function curve(from, to, fn, n = sampleCount) {
        return Array.from({ length: n + 1 }, (_, i) => fn(from + (to - from) * i / n));
      }
      function tint(top, base, color1, color2) {
        const gradient = ctx.createLinearGradient(0, top, 0, base);
        gradient.addColorStop(0, color1);
        gradient.addColorStop(1, color2);
        return gradient;
      }

      // Soft shadow on the plotting paper underneath the sample.
      ctx.save();
      ctx.translate(w * 0.50, h * 0.801);
      ctx.rotate(tilt / (length * 1.7));
      ctx.scale(w * 0.49, h * 0.112);
      const shadow = ctx.createRadialGradient(0, 0, 0.12, 0, 0, 1);
      shadow.addColorStop(0, 'rgba(51,61,44,.24)');
      shadow.addColorStop(1, 'rgba(51,61,44,0)');
      ctx.fillStyle = shadow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();

      // Existing substrate has a fixed thickness. Only the layers above it grow.
      const substrate = [
        { material: 'sand', direction: -1, thickness: 1.05, old: true },
        { material: 'mud', direction: 0, thickness: 0.30, old: true },
        { material: 'sand', direction: 1, thickness: 1.32, old: true },
        { material: 'mud', direction: 0, thickness: 0.27, old: true },
      ];
      const layers = substrate.concat(R.model.depositsAt(state.time));
      const sandTransport = state.material === 'sand';

      let depth = 0;
      // Relief changes gradually with accumulated thickness, keeping thin drapes conformable.
      function boundary(x, z, accumulated) {
        const relief = (1 - Math.exp(-accumulated)) * unit;
        return bottom - accumulated * unit + relief * (0.31 * wave(x, z) + 0.18 * Math.sin(x * 25 + z - accumulated * 0.9));
      }
      function drawLayer(layer, index) {
        const next = depth + layer.thickness, sandy = layer.material === 'sand';
        const top = (x, z) => front(x, z, boundary(x, z, next));
        const base = (x, z) => front(x, z, boundary(x, z, depth));
        const near = curve(0, 1, x => top(x, 0)).concat(curve(1, 0, x => base(x, 0)));
        const side = curve(0, 1, z => top(1, z), 24).concat(curve(1, 0, z => base(1, z), 24));
        const forming = !layer.old && index === layers.length - 1 && layer.material === state.material;
        const sandColor = layer.old ? '#c5aa7c' : (layer.direction > 0 ? '#dfbc83' : '#d5ae72');
        const mudColor = layer.old ? '#888677' : '#85877a';
        const layerColor = sandy ? sandColor : mudColor;
        const freshColor = sandy ? '#edb15f' : '#626e65';
        path(ctx, near, forming ? freshColor : layerColor);
        ctx.save();
        ctx.clip();
        ctx.fillStyle = textures[layer.material];
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = sandy ? '#7857328c' : '#4d554cbb';
        ctx.lineWidth = sandy ? 1.0 : 0.75;
        const thickness = unit * layer.thickness;
        if (sandy) {
          // Only reveal the portion of each foreset reached by the growing bed surface.
          const spacing = Math.max(14, w * 0.026);
          const slant = unit * 2.5 * layer.direction;
          for (let px = -spacing * 3; px < length + spacing * 4; px += spacing) {
            const x = (px + Math.sin(px * 0.04 + index) * spacing * 0.20) / length;
            const [bx, by] = base(x, 0);
            ctx.beginPath();
            ctx.moveTo(bx, by + 0.6);
            ctx.bezierCurveTo(bx - slant * 0.45, by - 1, bx - slant * 0.72, by - unit * 0.55, bx - slant * 1.24, by - unit * 1.8);
            ctx.stroke();
          }
        } else {
          for (let fraction = 0.33; fraction < 1; fraction += 0.34) {
            path(ctx, curve(0, 1, x => front(x, 0, boundary(x, 0, depth + fraction * layer.thickness))), null, '#454e455e', 0.8);
          }
        }
        ctx.restore();
        path(ctx, side, sandy ? '#b59564' : '#6c7468');
        ctx.fillStyle = textures[layer.material];
        ctx.fill();
        if (thickness > 1) {
          for (let k = 1; k <= 2; k++) {
            path(ctx, curve(0, 1, z => front(1, z, boundary(1, z, depth + layer.thickness * k / 3)), 24), null, '#564e343e', 0.75);
          }
        }
        path(ctx, curve(0, 1, x => top(x, 0)), null, '#635c4580', 0.9);
        path(ctx, curve(0, 1, z => top(1, z), 24), null, '#4d56466e', 0.8);
        depth = next;
      }
      layers.forEach(drawLayer);

      // Bed top visible through the water, with crests moving in the direction of transport.
      const bed = (x, z) => front(x, z, boundary(x, z, depth));
      const topBed = curve(0, 1, x => bed(x, 0)).concat(curve(0, 1, z => bed(1, z), 24),
        curve(1, 0, x => bed(x, 1)), curve(1, 0, z => bed(0, z), 24));
      path(ctx, topBed, sandTransport ? '#d9be84' : '#95a49b');
      ctx.save();
      ctx.clip();
      const drift = 0.014 * (1 - Math.cos(state.time * 2 * Math.PI));
      for (let i = -1; i <= 30; i++) {
        path(ctx, curve(0, 1, z => bed((i + 0.35 * Math.sin(i + z * 3)) / 28 + drift, z), 22), null, '#867e5e88', 1.35);
      }
      ctx.fillStyle = textures.sand;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      const surfaceY = h * (0.28 - 0.045 * state.level);
      const surface = (x, z) => front(x, z, surfaceY + 1.25 * Math.sin(17 * x + z * 3 - state.time * 14) + 0.75 * Math.sin(39 * x + 4 * z + state.time * 8));
      const nearWater = curve(0, 1, x => surface(x, 0)).concat(curve(1, 0, x => bed(x, 0)));
      const sideWater = curve(0, 1, z => surface(1, z), 24).concat(curve(1, 0, z => bed(1, z), 24));
      const topWater = curve(0, 1, x => surface(x, 0)).concat(curve(0, 1, z => surface(1, z), 24),
        curve(1, 0, x => surface(x, 1)), curve(1, 0, z => surface(0, z), 24));
      const waterOutline = curve(0, 1, x => bed(x, 0)).concat(curve(0, 1, z => bed(1, z), 24),
        curve(1, 0, x => surface(x, 1)), curve(1, 0, z => surface(0, z), 24));
      const travel = (1 + state.level) * 0.20;
      // Fines settle fastest at slack water. Use model time so seeking reproduces each trajectory.
      const settling = state.time + 0.8 * Math.sin(4 * Math.PI * state.time) / (4 * Math.PI);
      const grainScale = Math.max(0.78, Math.min(1.25, w / 620));
      ctx.save();
      path(ctx, waterOutline, tint(surfaceY + dy, bottom - depth * unit, '#9bcfc3c9', '#88c2b67a'));
      ctx.clip();
      for (const { material, u, z, phase, size } of grains) {
        const sand = material === 'sand';
        const x = (u + travel * (sand ? 0.65 : 1) * (0.85 + 0.3 * size)) % 1;
        const [px, floorY] = bed(x, z);
        const waterDepth = floorY - surface(x, z)[1];
        const radius = grainScale * (1 - 0.25 * z) * (sand ? 1.7 + size : 1.15 + size * 0.85);
        let lift;
        if (sand) {
          const hop = Math.abs(Math.sin(Math.PI * (phase + travel * 22)));
          lift = radius * 0.6 + Math.abs(state.flow) * hop * Math.min(unit * (0.3 + size), waterDepth * 0.18);
        } else {
          lift = waterDepth * (1 - (phase + settling * (0.8 + 0.4 * size)) % 1);
        }
        const moving = sand === sandTransport;
        ctx.globalAlpha = (1 - 0.23 * z) * (moving ? 1 : 0.75);
        const py = floorY - lift;
        if (!sand && !sandTransport) {
          const tail = Math.min(radius * (2 + size), waterDepth - lift);
          path(ctx, [[px, py - tail], [px, py]], null, '#47675e99', radius);
        }
        ctx.beginPath();
        ctx.ellipse(px, py, radius, radius * (sand ? 0.66 : 0.85), 0, 0, Math.PI * 2);
        const sandInk = sandTransport ? '#ffd28a' : '#b8ab86';
        ctx.fillStyle = sand ? sandInk : '#2f4741';
        ctx.fill();
        if (sand) {
          ctx.strokeStyle = '#73502e';
          ctx.lineWidth = 0.9 * grainScale;
          ctx.stroke();
        }
      }
      ctx.restore();

      // Glaze the visible faces after the grains so even the far side reads as submerged.
      path(ctx, nearWater, tint(surfaceY, bottom - depth * unit, '#58b3af40', '#4a918838'), '#438f8d66', 0.9);
      path(ctx, sideWater, '#427f794f', '#468b8466', 0.8);
      path(ctx, topWater, tint(surfaceY + dy, surfaceY + tilt, '#c6e7d855', '#81c4bb40'), '#559b9199', 1);
      ctx.save();
      ctx.clip();
      for (const [u, z, r, f] of glints) {
        const x = (u + travel * 0.5) % 1;
        const [px, py] = surface(x, z);
        const span = (3 + r * 16) * w / 740;
        ctx.beginPath();
        ctx.moveTo(px - span, py);
        ctx.bezierCurveTo(px - 0.2 * span, py - 2.1, px + 0.2 * span, py + 1.5, px + span, py);
        ctx.strokeStyle = f > 0.32 ? 'rgba(245,255,239,.66)' : 'rgba(51,128,117,.28)';
        ctx.lineWidth = 0.7 + r * 0.8;
        ctx.stroke();
      }
      if (sandTransport) {
        for (const [cx, z] of [[0.20, 0.3], [0.52, 0.65], [0.81, 0.38]]) {
          const dir = Math.sign(state.flow), span = 0.08 * Math.abs(state.flow);
          const [ax, ay] = surface(cx - dir * span, z), [bx, by] = surface(cx + dir * span, z);
          arrow(ctx, ax, ay, bx, by, '#216a61');
        }
      }
      ctx.restore();
      if (!sandTransport) {
        ctx.save();
        for (const [x, z] of [[0.18, 0.28], [0.50, 0.72], [0.82, 0.4]]) {
          const [px, floorY] = bed(x, z);
          const column = floorY - surface(x, z)[1];
          const tip = floorY - column * 0.18;
          arrow(ctx, px, tip - Math.min(column * 0.57, 24), px, tip, '#37564d');
        }
        ctx.restore();
      }
      path(ctx, curve(0, 1, x => surface(x, 0)), null, '#e7f7e7bd', 1.3);
      const edge = sandTransport ? '#94632d' : '#46584e';
      path(ctx, curve(0, 1, x => bed(x, 0)).concat(curve(0, 1, z => bed(1, z), 24)), null, edge, 1.4);

      // Bracket the actual deposits between the last two completed low waters.
      const completed = Math.floor(state.time);
      if (completed >= 1) {
        const baseDepth = substrate.reduce((sum, layer) => sum + layer.thickness, 0);
        const atLowWater = n => boundary(0, 0, R.model.depositsAt(n).reduce((sum, layer) => sum + layer.thickness, baseDepth));
        const upper = atLowWater(completed), lower = atLowWater(completed - 1), x = left - 7;
        path(ctx, [[x + 4, upper], [x, upper], [x, lower], [x + 4, lower]], null, '#52685a', 1);
        ctx.save();
        ctx.translate(x - 7, (lower + upper) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = '#435a4d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tideLabel, 0, 0);
        ctx.restore();
      }
    };
  };
})(globalThis.TidalRhythmites = globalThis.TidalRhythmites || {});
