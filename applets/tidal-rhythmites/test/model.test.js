'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../js/model.js');
const { stateAt, depositsAt, cycles, peakCurrent, transportThreshold, slackWidth } = globalThis.TidalRhythmites.model;

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);
}

test('level extrema and slack water alternate with peak flood and ebb currents', () => {
  for (let cycle = 0; cycle < cycles; cycle++) {
    for (const [f, level, flow, phase] of [[0, -1, 0, 'low'], [0.25, 0, 1, 'flood'], [0.5, 1, 0, 'high'], [0.75, 0, -1, 'ebb']]) {
      const state = stateAt(cycle + f);
      near(state.level, level);
      near(state.current, flow * peakCurrent);
      assert.equal(state.phase, phase);
    }
  }
  const end = stateAt(cycles);
  assert.equal(end.phase, 'low');
  assert.equal(end.fraction, 1);
  assert.equal(end.cycle, cycles - 1);
});

test('slack water makes one continuous mud drape across the cycle boundary', () => {
  const before = depositsAt(1 - slackWidth / 2), after = depositsAt(1 + slackWidth / 2);
  assert.deepEqual(before.slice(0, -1), after.slice(0, -1));
  assert.equal(after.at(-1).material, 'mud');
  near(after.at(-1).thickness, before.at(-1).thickness * 3);
  near(Math.abs(stateAt(slackWidth).current), transportThreshold);
  for (const t of [slackWidth - 1e-6, slackWidth + 1e-6, 0.5 + slackWidth + 1e-6, 1 - slackWidth + 1e-6]) {
    const state = stateAt(t);
    assert.equal(state.material, Math.abs(state.current) > transportThreshold ? 'sand' : 'mud');
    assert.equal(depositsAt(t).at(-1).material, state.material);
  }
});

test('the highlighted phase stays within the displayed cycle, including both ends of the low-water interval', () => {
  for (let cycle = 0; cycle < cycles; cycle++) {
    for (const [fraction, start, end] of [
      [0, 0, slackWidth], [0.25, slackWidth, 0.5 - slackWidth],
      [0.5, 0.5 - slackWidth, 0.5 + slackWidth], [0.75, 0.5 + slackWidth, 1 - slackWidth],
      [0.99, 1 - slackWidth, 1]
    ]) {
      const state = stateAt(cycle + fraction);
      near(state.phaseStart, start);
      near(state.phaseEnd, end);
    }
  }
  near(stateAt(cycles).phaseEnd, 1);
});

test('rewinding restores the same profile and every tide adds two opposed sand beds', () => {
  assert.deepEqual(depositsAt(0), []);
  const sample = depositsAt(0.25);
  for (let n = 1; n <= cycles; n++) {
    const beds = depositsAt(n), sand = beds.filter(b => b.material === 'sand');
    assert.equal(sand.length, 2 * n);
    sand.forEach((b, i) => {
      near(b.thickness, 1);
      assert.equal(b.direction, i % 2 ? -1 : 1);
    });
    near(beds.filter(b => b.material === 'mud').reduce((sum, b) => sum + b.thickness, 0), 0.44 * n);
  }
  assert.deepEqual(depositsAt(0.25), sample);
  near(sample.at(-1).thickness, 0.5);
});
