// Prüft die Aufzeichnung der Zerfälle und das Diagramm dazu.  Aufruf:  node --test applets/little-boy/test/chart.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../../../shared/exo-kit/js/kit.js');
require('../../../shared/exo-kit/js/draw.js');
require('../../../shared/exo-kit/js/chart.js');
for (const name of ['config', 'texts', 'geometry', 'atom-lattice', 'neutron-paths', 'initiators', 'atom-grid', 'simulation', 'decay-history', 'decay-chart']) require(`../js/${name}.js`);
const LB = globalThis.LittleBoy, cfg = LB.config, m = cfg.model, view = cfg.view.chart, TEXTS = LB.texts('de');

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ein ganzer Lauf, nach jedem Takt aufgezeichnet
function recordedRun(seed) {
  const sim = new LB.Simulation(cfg, seeded(seed)), history = new LB.DecayHistory(cfg);
  sim.fire();
  for (let tick = 0; sim.state !== 'done' && tick < 5000; tick++) { sim.step(); history.record(sim); }
  return { sim, history };
}

// Zeichenfläche, die nur mitschreibt, was gezeichnet wird; gefüllte Rechtecke samt ihrer Farbe
function recorder() {
  const calls = [], fills = [], shapes = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name in target ? target[name] : (...args) => {
      calls.push([name, ...args]);
      if (name === 'fillRect') fills.push({ style: target.fillStyle, x: args[0], y: args[1], w: args[2], h: args[3] });
      if (name === 'fill') shapes.push(target.fillStyle);
      return { width: 10 * String(args[0] || '').length };
    }),
    set: (target, name, value) => { target[name] = value; return true; },
  });
  return { ctx, calls, fills, shapes, count: name => calls.filter(c => c[0] === name).length };
}

test('Die Aufzeichnung hält nach jedem Takt fest, wie viele Atome zerfallen sind', () => {
  const { sim, history } = recordedRun(3), points = history.points();
  assert.ok(points.length > 300, 'ein Punkt je Takt');
  assert.deepEqual(points[0], [m.tick / view.seconds, 0]);
  const last = points[points.length - 1];
  assert.equal(last[1], sim.decayed);
  assert.ok(Math.abs(last[0] - sim.time / view.seconds) < 1e-9);
  for (let i = 1; i < points.length; i++) assert.ok(points[i][1] >= points[i - 1][1] && points[i][0] > points[i - 1][0], 'Zeit und Zahl wachsen');
});

test('Der ganze Lauf passt auf die Zeitachse', () => {
  const { sim } = recordedRun(3);
  assert.ok(sim.time < view.seconds, `Lauf ${sim.time} s, Achse ${view.seconds} s`);
  assert.ok(sim.time > 0.85 * view.seconds, 'die Achse ist nicht viel länger als der Lauf');
});

test('Die Aufzeichnung merkt sich den Zeitpunkt des Anschlags', () => {
  const { history } = recordedRun(3);
  assert.ok(history.stoppedAt > 5.4 && history.stoppedAt < 5.6, String(history.stoppedAt));
  const fresh = new LB.DecayHistory(cfg);
  assert.equal(fresh.stoppedAt, null);
});

test('Leeren beginnt eine neue Aufzeichnung', () => {
  const { history } = recordedRun(3);
  history.clear();
  assert.deepEqual(history.points(), []);
  assert.equal(history.stoppedAt, null);
});

test('Läuft die Rechnung länger als die Achse, bleibt die Kurve an deren Ende stehen', () => {
  const history = new LB.DecayHistory(cfg);
  history.record({ time: view.seconds + 1, decayed: 7, stopped: false });
  assert.deepEqual(history.points(), [[1, 7]]);
});

// Was das Diagramm für einen ganzen Lauf zeichnet
function drawn(history, total) {
  const chart = new LB.DecayChart(cfg, TEXTS, total), r = recorder();
  chart.font = '12px sans-serif';
  chart.draw(r.ctx, history);
  const written = r.calls.filter(c => c[0] === 'fillText');
  return { chart, r, texts: written.map(c => c[1]), at: text => { const c = written.find(w => w[1] === text); return { x: c[2], y: c[3] }; } };
}

test('Das Diagramm zeigt Überschrift, Skalen in Prozent und Sekunden, die Bereiche der Wertung, den Anschlag und die Kurve', () => {
  const { sim, history } = recordedRun(3), d = drawn(history, sim.total);
  for (const text of ['Zerfallene Atome', '0 %', '20 %', '40 %', '60 %', '80 %', '100 %', '0 s', '2 s', '4 s', '6 s', 'nicht gezündet', 'verpufft', 'Kettenreaktion', 'Anschlag']) {
    assert.ok(d.texts.includes(text), `Beschriftung „${text}“ fehlt: ${d.texts}`);
  }
  assert.ok(!d.texts.includes('30 %'), 'die Schwellen der Wertung stehen nicht als Zahlen zwischen den Werten der Skala');
  assert.ok(d.r.count('lineTo') > history.points().length, 'die Kurve hat einen Abschnitt je Punkt');
});

test('Die Werte der Skalen stehen an ihrer Stelle: Prozent aller Atome senkrecht, Sekunden waagerecht', () => {
  const total = 2000, d = drawn(new LB.DecayHistory(cfg), total), axes = d.chart.chart;
  for (const percent of [0, 20, 100]) assert.ok(Math.abs(d.at(percent + ' %').y - axes.y(total * percent / 100)) < 0.5, percent + ' %');
  for (const seconds of [0, 4, 6]) assert.ok(Math.abs(d.at(seconds + ' s').x - axes.x(seconds / view.seconds)) < 0.5, seconds + ' s');
  assert.ok(d.at('100 %').x < view.rect.left && d.at('6 s').y > view.rect.bottom, 'links neben und unter den Achsen');
});

test('Die Bereiche der Wertung liegen zwischen ihren Schwellen', () => {
  const total = 2000, d = drawn(new LB.DecayHistory(cfg), total), axes = d.chart.chart;
  assert.deepEqual(d.chart.bands, [
    { from: 0, to: 400, text: 'nicht gezündet' },
    { from: 400, to: 600, text: 'verpufft' },
    { from: 600, to: 2000, text: 'Kettenreaktion' },
  ]);
  for (const band of d.chart.bands) {
    const y = d.at(band.text).y;
    assert.ok(y < axes.y(band.from) && y > axes.y(band.to), `„${band.text}“ zwischen ${band.from} und ${band.to}`);
    assert.ok(d.at(band.text).x > view.rect.right, 'rechts neben der Kurve');
  }
});

test('Die Bereiche der Wertung sind als Flächen hinterlegt: ein Farbton in drei zurückhaltenden Stufen', () => {
  const total = 2000, d = drawn(new LB.DecayHistory(cfg), total), axes = d.chart.chart, fills = d.r.fills;
  assert.equal(fills.length, 3);
  d.chart.bands.forEach((band, i) => {
    const f = fills[i];
    assert.ok(Math.abs(f.y - axes.y(band.to)) < 0.5 && Math.abs(f.y + f.h - axes.y(band.from)) < 0.5, `${band.text}: von ${f.y} bis ${f.y + f.h}`);
    assert.ok(f.x <= view.rect.left + 2 && f.x + f.w > d.at(band.text).x + 40, 'reicht von der Achse bis unter den Namen');
  });
  const tint = fills.map(f => /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(f.style));
  assert.ok(tint.every(Boolean), String(fills.map(f => f.style)));
  assert.ok(tint.every(t => t.slice(1, 4).join() === tint[0].slice(1, 4).join()), 'ein Farbton');
  const cover = tint.map(t => Number(t[4]));
  assert.ok(cover[0] > 0 && cover[0] < cover[1] && cover[1] < cover[2] && cover[2] <= 0.25, `Deckkraft steigt, bleibt aber gering: ${cover}`);
  // die Flächen liegen unter Kurve und Beschriftung
  const order = name => d.r.calls.findIndex(c => c[0] === name);
  assert.ok(d.r.calls.map(c => c[0]).lastIndexOf('fillRect') < order('clip'));
});

test('Vor dem Start zeichnet das Diagramm Skalen und Bereiche, aber keinen Anschlag', () => {
  const d = drawn(new LB.DecayHistory(cfg), 2000);
  assert.ok(d.texts.includes('Zerfallene Atome') && d.texts.includes('verpufft') && !d.texts.includes('Anschlag'));
});

test('Das Diagramm liegt klein oben rechts im Bild: höchstens ein Zwölftel der Fläche, mit Rand zum Bildrand', () => {
  const panel = new LB.DecayChart(cfg, TEXTS, 2000).panel, w = cfg.view.width, h = cfg.view.height;
  assert.ok(panel.left > w / 2 && panel.right <= w - 8 && panel.top >= 8 && panel.bottom < h / 3, JSON.stringify(panel));
  assert.ok((panel.right - panel.left) * (panel.bottom - panel.top) <= w * h / 12, 'Fläche des Feldes');
  assert.ok(view.rect.left > panel.left && view.rect.right < panel.right && view.rect.top > panel.top && view.rect.bottom < panel.bottom);
});

test('Das Feld des Diagramms ist halb durchsichtig, seine Schrift kleiner als die der Beschriftung', () => {
  const d = drawn(new LB.DecayHistory(cfg), 2000), cover = Number(/^rgba\(\d+, \d+, \d+, ([\d.]+)\)$/.exec(d.r.shapes[0])[1]);
  assert.ok(cover >= 0.35 && cover <= 0.65, `Deckkraft des Feldes ${cover}`);
  assert.ok(view.labelSize < cfg.view.labelSize);
});
