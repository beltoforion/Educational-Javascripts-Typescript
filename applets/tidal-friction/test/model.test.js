// Prüft Netz und Rechnung.  Aufruf:  node --test applets/tidal-friction/test/model.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/config.js');
require('../js/mesh.js');
require('../js/tidal-model.js');
require('../js/diagnostics.js');
const TF = globalThis.TidalFriction, D = TF.Diagnostics, cfg = TF.config;
const degrees = radians => radians * 180 / Math.PI;

// Rechnet orbits Mondumläufe und liefert Mittelwerte über den letzten Umlauf.
function evolve(spin, orbits) {
  const model = new TF.TidalModel(Object.assign({}, cfg.model, { spin }));
  const start = { spin: D.earth(model).spin, momentum: D.momentum(model) };
  const perOrbit = Math.round(2 * Math.PI / model.startRate / cfg.model.dt), samples = 20;
  model.advance((orbits - 1) * perOrbit);
  const mean = { spin: 0, distance: 0, lead: 0, torque: 0, alongOrbit: 0 };
  for (let k = 0; k < samples; k++) {
    model.advance(Math.round(perOrbit / samples));
    const earth = D.earth(model), orbit = D.orbit(model, earth);
    const bulge = D.bulge(orbit, D.pose(model, earth)), coupling = D.coupling(model, earth, orbit);
    mean.spin += earth.spin / samples; mean.distance += orbit.distance / samples;
    mean.lead += bulge.lead / samples; mean.torque += coupling.torque / samples;
    mean.alongOrbit += coupling.alongOrbit / samples;
  }
  return { model, start, mean };
}

test('das Netz: Ringe mit sectors·j Punkten, lückenlos zu Dreiecken verbunden', () => {
  const rings = 4, sectors = 7, mesh = TF.Mesh.disc(rings, sectors);
  assert.equal(mesh.count, 1 + sectors * rings * (rings + 1) / 2);
  const n = mesh.rim.length;
  assert.equal(n, sectors * rings);
  for (const i of mesh.rim) assert.ok(Math.abs(Math.hypot(mesh.x[i], mesh.y[i]) - 1) < 1e-12);
  // Kanten einer Triangulation in der Ebene: 3·Punkte − 3 − Randpunkte; der Rand ist ringsum verbunden
  assert.equal(mesh.rest.length, 3 * mesh.count - 3 - n);
  const edges = new Set();
  for (let s = 0; s < mesh.rest.length; s++) edges.add(mesh.springs[2 * s] + ',' + mesh.springs[2 * s + 1]);
  for (let i = 0; i < n; i++) {
    const a = mesh.rim[i], b = mesh.rim[(i + 1) % n];
    assert.ok(edges.has(Math.min(a, b) + ',' + Math.max(a, b)), `Randkante ${a}–${b}`);
  }
  for (const length of mesh.rest) assert.ok(length > 0.18 && length < 0.4, String(length));    // Ringabstand 0,25
  // Die Dreiecke füllen genau das Vieleck des Randes.
  assert.ok(Math.abs(mesh.area.reduce((a, b) => a + b, 0) - 0.5 * n * Math.sin(2 * Math.PI / n)) < 1e-9);
});

test('das Netz hat keine Vorzugsrichtung: Schwerpunkt in der Mitte, in alle Richtungen gleich träge', () => {
  const model = new TF.TidalModel(cfg.model);
  let x = 0, y = 0, xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < model.count; i++) {
    const m = model.mass[i], px = model.mesh.x[i], py = model.mesh.y[i];
    x += m * px; y += m * py; xx += m * px * px; yy += m * py * py; xy += m * px * py;
  }
  assert.ok(Math.hypot(x, y) < 1e-12);
  assert.ok(Math.hypot(xx - yy, 2 * xy) < 1e-12 * (xx + yy));
});

test('unter der Fliehkraft bleibt die Erde rund', () => {
  const model = new TF.TidalModel(Object.assign({}, cfg.model, { moonMass: 1e-12 }));
  model.advance(8000);
  const earth = D.earth(model);
  let nearest = Infinity, farthest = 0;
  for (const i of model.mesh.rim) {
    const r = Math.hypot(model.x[i] - earth.x, model.y[i] - earth.y);
    nearest = Math.min(nearest, r); farthest = Math.max(farthest, r);
  }
  assert.ok(farthest - nearest < 0.008, `Rand zwischen ${nearest} und ${farthest}`);    // unter einem Pixel im Bild
});

test('die Punkte tragen zusammen eine Erdmasse, der Schwerpunkt liegt in der Mitte', () => {
  const model = new TF.TidalModel(cfg.model);
  assert.equal(model.count, model.mesh.count);
  assert.ok(Math.abs(model.mass.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  const earth = D.earth(model), expected = -cfg.model.moonDistance * cfg.model.moonMass / (1 + cfg.model.moonMass);
  assert.ok(Math.abs(earth.x - expected) < 1e-12 && Math.abs(earth.y) < 1e-12);
  // einheitliche Dichte: Die Masse jedes Punkts entspricht seiner Fläche.
  const area = model.mesh.area.reduce((sum, value) => sum + value, 0);
  for (let i = 0; i < model.count; i++) assert.ok(Math.abs(model.mass[i] - model.mesh.area[i] / area) < 1e-15);
});

test('der Zeitschritt ist klein genug für die Dämpferrechnung', () => {
  assert.ok(new TF.TidalModel(cfg.model).stability() < 2);
});

test('eine starre Drehung ohne Mond bleibt, wie sie ist', () => {
  const model = new TF.TidalModel(Object.assign({}, cfg.model, { moonMass: 1e-12 }));
  model.advance(4000);                                   // das Netz weitet sich durch die Fliehkraft und beruhigt sich
  const spin = D.earth(model).spin, heat = model.heat;
  model.advance(4000);
  assert.ok(Math.abs(D.earth(model).spin - spin) < 1e-4 * spin);
  assert.ok(model.heat - heat < 0.02 * heat);            // kaum noch Reibung
});

test('Impuls und Drehimpuls bleiben erhalten, Energie geht nur in Wärme über', () => {
  const { model, start } = evolve(cfg.model.spin, 3);
  const now = D.momentum(model);
  assert.ok(Math.abs(now.x) < 1e-12 && Math.abs(now.y) < 1e-12);
  assert.ok(Math.abs(now.angular - start.momentum.angular) < 1e-11 * start.momentum.angular);
  const before = D.energy(new TF.TidalModel(cfg.model), D.earth(new TF.TidalModel(cfg.model)));
  const after = D.energy(model, D.earth(model));
  assert.ok(after.heat > 0);
  assert.ok(Math.abs(after.total - before.total) < 0.2 * after.heat, `${after.total - before.total} gegen Wärme ${after.heat}`);
  assert.ok(after.rotation < before.rotation && after.orbit > before.orbit);     // Rotationsenergie sinkt, Bahnenergie steigt
});

test('dreht die Erde schneller, als der Mond umläuft: Flutberg voraus, Erde gebremst, Mond entfernt sich', () => {
  const { start, mean } = evolve(2.5, 4);
  assert.ok(degrees(mean.lead) > 8 && degrees(mean.lead) < 30, String(degrees(mean.lead)));
  assert.ok(mean.torque < 0 && mean.alongOrbit > 0);
  assert.ok(mean.spin < 0.95 * start.spin);
  assert.ok(mean.distance > cfg.model.moonDistance * 1.004, String(mean.distance));
});

test('dreht die Erde langsamer: Flutberg hängt nach, Erde beschleunigt, Mond nähert sich', () => {
  const { start, mean } = evolve(0.4, 4);
  assert.ok(degrees(mean.lead) < -3 && degrees(mean.lead) > -30, String(degrees(mean.lead)));
  assert.ok(mean.torque > 0 && mean.alongOrbit < 0);
  assert.ok(mean.spin > 1.05 * start.spin);
  assert.ok(mean.distance < cfg.model.moonDistance * 0.997, String(mean.distance));
});

test('Drehmoment und Schub pulsieren nicht mit der Drehung des Netzes', () => {
  const model = new TF.TidalModel(cfg.model), perOrbit = Math.round(2 * Math.PI / model.startRate / cfg.model.dt);
  model.advance(2 * perOrbit);
  const torque = [], push = [];
  for (let k = 0; k < 60; k++) {
    model.advance(Math.round(perOrbit / 60));
    const earth = D.earth(model), orbit = D.orbit(model, earth), coupling = D.coupling(model, earth, orbit);
    torque.push(coupling.torque); push.push(coupling.alongOrbit);
  }
  const swing = values => (Math.max(...values) - Math.min(...values)) / Math.abs(values.reduce((a, b) => a + b, 0) / values.length);
  assert.ok(swing(torque) < 0.15, `Drehmoment schwankt um ${swing(torque)}`);
  assert.ok(swing(push) < 0.15, `Schub schwankt um ${swing(push)}`);
});

test('gebundene Rotation: der Flutberg zeigt zum Mond, die Drehung bleibt', () => {
  const { start, mean } = evolve(1, 4);
  assert.ok(Math.abs(degrees(mean.lead)) < 2, String(degrees(mean.lead)));
  assert.ok(Math.abs(mean.spin - start.spin) < 0.04 * start.spin);
});

test('setSpinRate stellt die Drehung ein, ohne den Schwerpunkt zu stören', () => {
  const model = new TF.TidalModel(cfg.model);
  model.advance(500);
  const before = D.momentum(model);
  model.setSpinRate(0.3);
  const after = D.momentum(model);
  assert.ok(Math.abs(D.earth(model).spin - 0.3) < 1e-12);
  assert.ok(Math.abs(after.x - before.x) < 1e-12 && Math.abs(after.y - before.y) < 1e-12);
});

test('die starre Lage folgt der Drehung des Netzes', () => {
  const model = new TF.TidalModel(Object.assign({}, cfg.model, { moonMass: 1e-12 }));
  const spin = D.earth(model).spin;
  model.advance(1000);
  const pose = D.pose(model, D.earth(model));
  // Das Netz weitet sich und dreht deshalb eine Spur langsamer als zu Beginn (Drehimpuls bleibt erhalten).
  const turned = spin * 1000 * cfg.model.dt;
  assert.ok(pose.angle > 0.95 * turned && pose.angle <= turned, `${pose.angle} gegen ${turned}`);
  assert.ok(pose.scale > 1 && pose.scale < 1.1);          // durch die Fliehkraft etwas geweitet
});
