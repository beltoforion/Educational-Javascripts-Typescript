// Prüft, wie der Renderer mit schwacher oder fehlender Grafik umgeht (ohne Browser, mit nachgestellter
// Zeichenfläche).  Aufruf:  node --test applets/little-boy/test/renderer.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const name of ['config', 'geometry', 'math3d', 'meshes', 'lighting', 'shaders', 'renderer']) require(`../js/${name}.js`);
const LB = globalThis.LittleBoy;

test('Zwischenbild: erst Gleitkommafarben mit voller Kantenglättung, dann weniger, zuletzt 8 Bit ohne Glättung', () => {
  const choices = LB.Renderer.targetChoices({ float: 8, byte: 8 }, 4);
  assert.deepEqual(choices[0], { float: true, samples: 4 });
  assert.deepEqual(choices[choices.length - 1], { float: false, samples: 0 });
  const firstByte = choices.findIndex(c => !c.float);
  assert.ok(firstByte > 0 && choices.slice(firstByte).every(c => !c.float), 'alle Gleitkommaversuche kommen zuerst');
  for (const group of [choices.slice(0, firstByte), choices.slice(firstByte)]) {
    assert.equal(group[group.length - 1].samples, 0, 'jede Art wird auch ohne Glättung versucht');
    for (let i = 1; i < group.length; i++) assert.ok(group[i].samples < group[i - 1].samples, 'mit fallender Glättung');
  }
});

test('Zwischenbild: Die Glättung richtet sich nach dem, was das Farbformat hergibt', () => {
  assert.deepEqual(LB.Renderer.targetChoices({ float: 2, byte: 8 }, 4)[0], { float: true, samples: 2 });
  const byte = LB.Renderer.targetChoices({ float: 2, byte: 8 }, 4).find(c => !c.float);
  assert.deepEqual(byte, { float: false, samples: 4 });
});

test('Zwischenbild: Ohne Gleitkommabilder wird nur mit 8 Bit versucht', () => {
  const choices = LB.Renderer.targetChoices({ float: null, byte: 4 }, 4);
  assert.ok(choices.length >= 2 && choices.every(c => !c.float));
  assert.deepEqual(choices[0], { float: false, samples: 4 });
});

test('Kommt kein Grafikkontext zustande, gibt es keinen Renderer statt einer Ausnahme', () => {
  const saved = globalThis.document;
  let asked = 0;
  // Die Probe gelingt, der eigentliche Kontext nicht (so verhalten sich Browser am Kontextlimit)
  globalThis.document = { createElement: () => ({ getContext: () => (asked++ === 0 ? {} : null), addEventListener() {} }) };
  try {
    assert.equal(LB.Renderer.create(LB.config, null), null);
  } finally {
    globalThis.document = saved;
  }
});

test('Ohne WebGL 2 gibt es keinen Renderer', () => {
  const saved = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => null, addEventListener() {} }) };
  try {
    assert.equal(LB.Renderer.create(LB.config, null), null);
  } finally {
    globalThis.document = saved;
  }
});
