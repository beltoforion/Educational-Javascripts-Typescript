// Prüft die Beschriftung der Baugruppen mit Hinweislinien.  Aufruf:  node --test applets/little-boy/test/labels.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../../../shared/exo-kit/js/kit.js');
require('../../../shared/exo-kit/js/draw.js');
require('../../../shared/exo-kit/js/chart.js');
for (const name of ['config', 'texts', 'geometry', 'atom-lattice', 'neutron-paths', 'initiators', 'atom-grid', 'simulation', 'math3d', 'orbit-camera', 'part-labels', 'decay-chart']) require(`../js/${name}.js`);
const LB = globalThis.LittleBoy, cfg = LB.config, a = cfg.assembly, view = cfg.view, TEXTS = LB.texts('de');

const ALL = { casing: true, initiators: true };
const NAMES = ['Hülle', 'Tamper', 'Initiatoren', 'Ziel (Uran-235)', 'Kanonenrohr', 'Projektil (Uran-235)'];
const startPose = () => new LB.OrbitCamera(cfg.camera).pose();
const labels = () => new LB.PartLabels(cfg, TEXTS);
const named = (items, text) => items.find(item => item.text === text);

function quiet() {
  const sim = new LB.Simulation(cfg, () => 0.5);
  sim.setDecaySteps(0);
  return sim;
}

// Zeichenfläche, die nur mitschreibt, was gezeichnet wird
function recorder() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name in target ? target[name] : (...args) => { calls.push([name, ...args]); return { width: 7 * String(args[0] || '').length }; }),
    set: (target, name, value) => { target[name] = value; return true; },
  });
  return { ctx, calls };
}

test('Die Beschriftung ist anfangs eingeschaltet und entfällt nur, wenn das Bild sehr klein dargestellt wird', () => {
  assert.equal(view.labels.show, true);
  assert.equal(view.labels.minScale, view.chart.minScale);
});

test('Jede Baugruppe ist einmal beschriftet', () => {
  const items = labels().layout(quiet(), ALL, startPose());
  assert.deepEqual(items.map(item => item.text).sort(), NAMES.slice().sort());
});

test('Ohne Hülle und ohne Initiatoren entfallen deren Beschriftungen', () => {
  const sim = quiet(), pose = startPose();
  const texts = options => labels().layout(sim, options, pose).map(item => item.text);
  assert.ok(!texts({ casing: false, initiators: true }).includes('Hülle'));
  assert.ok(!texts({ casing: true, initiators: false }).includes('Initiatoren'));
  assert.equal(texts({ casing: false, initiators: false }).length, NAMES.length - 2);
});

test('Die Hinweislinien zeigen auf ihre Teile: Ziel und Tamper links im Bild, das Projektil am Start rechts davon', () => {
  const items = labels().layout(quiet(), ALL, startPose());
  const x = text => named(items, text).anchor[0];
  assert.ok(x('Tamper') < x('Ziel (Uran-235)') && x('Ziel (Uran-235)') < x('Kanonenrohr') && x('Kanonenrohr') < x('Projektil (Uran-235)'));
  for (const item of items) {
    assert.ok(item.anchor[0] > 0 && item.anchor[0] < view.width && item.anchor[1] > 0 && item.anchor[1] < view.height, `${item.text}: ${item.anchor}`);
  }
});

test('Jede Beschriftung steht um ihren Versatz neben der Spitze ihrer Linie', () => {
  const items = labels().layout(quiet(), ALL, startPose());
  const offsets = Object.values(view.labels.offsets);
  for (const item of items) {
    const offset = [item.label[0] - item.anchor[0], item.label[1] - item.anchor[1]];
    assert.ok(offsets.some(o => Math.abs(o[0] - offset[0]) < 1e-6 && Math.abs(o[1] - offset[1]) < 1e-6), `${item.text}: ${offset}`);
    assert.ok(Math.hypot(offset[0], offset[1]) > 40, 'die Linie ist lang genug, um als Hinweislinie zu wirken');
  }
});

test('Die Beschriftung des Projektils fliegt mit, die übrigen bleiben stehen', () => {
  const sim = quiet(), pose = startPose(), parts = labels();
  const before = parts.layout(sim, ALL, pose);
  sim.fire();
  for (let tick = 0; !sim.stopped && tick < 2000; tick++) sim.step();
  const after = parts.layout(sim, ALL, pose);
  assert.ok(named(before, 'Projektil (Uran-235)').anchor[0] - named(after, 'Projektil (Uran-235)').anchor[0] > 150, 'das Projektil ist nach links geflogen');
  for (const text of NAMES.filter(name => name !== 'Projektil (Uran-235)')) assert.deepEqual(named(after, text).anchor, named(before, text).anchor);
  // über dem Ziel zeigen die beiden Linien auf verschiedene Stellen
  const target = named(after, 'Ziel (Uran-235)').anchor, projectile = named(after, 'Projektil (Uran-235)').anchor;
  assert.ok(Math.hypot(target[0] - projectile[0], target[1] - projectile[1]) > 30);
});

// Rechteck, das ein Text der Länge nach etwa einnimmt (7 Pixel je Zeichen, 14 hoch)
function box(item) {
  const width = 7 * item.text.length, x = item.align === 'left' ? item.textAt[0] : item.align === 'right' ? item.textAt[0] - width : item.textAt[0] - width / 2;
  return { left: x, right: x + width, top: item.textAt[1] - 7, bottom: item.textAt[1] + 7 };
}
const overlap = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;

test('In der Ausgangsansicht liegen alle Beschriftungen im Bild, verdecken einander nicht und meiden das Diagramm', () => {
  const sim = quiet(), pose = startPose(), parts = labels(), chart = new LB.DecayChart(cfg, TEXTS, 1).panel;
  const check = () => {
    const boxes = parts.layout(sim, ALL, pose).map(item => ({ text: item.text, ...box(item) }));
    for (const b of boxes) {
      assert.ok(b.left > 4 && b.right < view.width - 4 && b.top > 4 && b.bottom < view.height - 4, `${b.text} ragt aus dem Bild`);
      assert.ok(!overlap(b, chart), `${b.text} liegt im Diagramm`);
      for (const other of boxes) if (other !== b) assert.ok(!overlap(b, other), `${b.text} und ${other.text} überdecken sich (Projektil bei z = ${sim.projectileZ.toFixed(2)})`);
    }
  };
  check();
  sim.fire();
  for (let tick = 0; !sim.stopped && tick < 2000; tick++) { sim.step(); if (tick % 10 === 0) check(); }
  check();
});

test('Teile hinter der Kamera werden nicht beschriftet', () => {
  const pose = startPose(), forward = [pose.rotation[2], pose.rotation[5], pose.rotation[8]];
  // die Kamera in Blickrichtung an Ziel und Tamper vorbeigeschoben
  const beyond = { position: a.target.position.map((v, i) => v + 3 * forward[i]), rotation: pose.rotation, swing: pose.swing };
  const texts = labels().layout(quiet(), ALL, beyond).map(item => item.text);
  assert.ok(!texts.includes('Ziel (Uran-235)'), String(texts));
});

test('Gezeichnet werden je Baugruppe ihr Name und eine Linie von der Spitze zur Beschriftung', () => {
  const parts = labels(), r = recorder(), sim = quiet(), pose = startPose();
  parts.font = '12px sans-serif';
  parts.draw(r.ctx, sim, ALL, pose);
  const texts = r.calls.filter(c => c[0] === 'fillText').map(c => c[1]);
  assert.deepEqual(texts.slice().sort(), NAMES.slice().sort());
  for (const item of parts.layout(sim, ALL, pose)) {
    const near = (c, p) => Math.abs(c[1] - p[0]) < 0.01 && Math.abs(c[2] - p[1]) < 0.01;
    assert.ok(r.calls.some(c => c[0] === 'moveTo' && near(c, item.anchor)), `${item.text}: Linie beginnt an der Spitze`);
    assert.ok(r.calls.some(c => c[0] === 'lineTo' && near(c, item.label)), `${item.text}: Linie endet an der Beschriftung`);
  }
});

test('Die Namen der Baugruppen gibt es auch englisch', () => {
  const items = new LB.PartLabels(cfg, LB.texts('en')).layout(quiet(), ALL, startPose());
  assert.deepEqual(items.map(item => item.text).sort(), ['Casing', 'Gun barrel', 'Initiators', 'Projectile (uranium-235)', 'Tamper plug', 'Target (uranium-235)'].sort());
});
