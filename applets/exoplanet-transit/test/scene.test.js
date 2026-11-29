// Prüft die Zeichnung der Szene.  Aufruf:  node --test applets/exoplanet-transit/test/scene.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../../../shared/exo-kit/js/kit.js');
require('../../../shared/exo-kit/js/draw.js');
require('../../../shared/exo-kit/js/observatory.js');
require('../js/config.js');
require('../js/transit-model.js');
require('../js/scene-view.js');
const TR = globalThis.Transit, cfg = TR.config;

// Zeichenfläche, die nur mitschreibt, was die Mitte des Planeten wie deckend überzeichnet: gefüllte Kreise
// und Bilder. Was innerhalb eines Ausschnitts (clip) gezeichnet wird, zählt nicht; das ist der beleuchtete
// Teil, der beim Transit verschwindend schmal ist.
function recorder() {
  const ops = [];
  let circle = null, clipped = false;
  const stack = [];
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get(target, name) {
      if (name in target) return target[name];
      if (name === 'beginPath') return () => { circle = null; };
      if (name === 'arc') return (x, y, r) => { circle = { x, y, r }; };
      if (name === 'save') return () => { stack.push(clipped); };
      if (name === 'restore') return () => { clipped = stack.pop(); };
      if (name === 'clip') return () => { clipped = true; };
      if (name === 'fill') return () => { if (circle && !clipped) ops.push(Object.assign({ alpha: target.globalAlpha }, circle)); };
      return () => {};
    },
    set(target, name, value) { target[name] = value; return true; },
  });
  const sprites = {
    draw() {},
    drawCentered(c, name, x, y, size) { if (!clipped) ops.push({ name, x, y, r: size / 2, alpha: c.globalAlpha }); },
  };
  return { ctx, sprites, ops };
}

test('beim Transit verdeckt der Planet den Stern: seine Nachtseite ist deckend', () => {
  const model = new TR.TransitModel(cfg.model);
  const { ctx, sprites, ops } = recorder();
  const scene = new TR.SceneView(cfg.view, cfg.model, {}, sprites);
  const planet = model.planet(0.25);
  scene.draw(ctx, planet, model.phaseAngle(0.25));

  const x = cfg.view.starX + planet.x, y = cfg.view.starY + planet.y;
  const afterStar = ops.slice(ops.findIndex((op) => op.name === 'sun') + 1);
  const overCentre = afterStar.filter((op) => Math.hypot(op.x - x, op.y - y) < op.r);
  const throughput = overCentre.reduce((light, op) => light * (1 - op.alpha), 1);   // Anteil des Sternlichts, der durchscheint
  assert.ok(overCentre.length > 0, 'der Planet wird vor dem Stern gezeichnet');
  assert.equal(throughput, 0);
});
