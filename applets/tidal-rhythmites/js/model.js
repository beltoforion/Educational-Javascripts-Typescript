// Idealized standing tide. Time is measured in tidal cycles starting at low water.
(function (R) {
  'use strict';

  const periodHours = 12.4206;
  const cycles = 3;
  const peakLevel = 1.5;
  const peakCurrent = 0.8;
  const transportThreshold = 0.28;
  const slackWidth = Math.asin(transportThreshold / peakCurrent) / (2 * Math.PI);

  // A mud drape continues uninterrupted across the low-water boundary of two cycles.
  const beds = [];
  function addBed(start, end, material, direction) {
    const previous = beds[beds.length - 1];
    if (previous && previous.material === 'mud' && material === 'mud') {
      previous.end = end;
    } else {
      beds.push({ start, end, material, direction });
    }
  }
  for (let cycle = 0; cycle < cycles; cycle++) {
    addBed(cycle, cycle + slackWidth, 'mud', 0);
    addBed(cycle + slackWidth, cycle + 0.5 - slackWidth, 'sand', 1);
    addBed(cycle + 0.5 - slackWidth, cycle + 0.5 + slackWidth, 'mud', 0);
    addBed(cycle + 0.5 + slackWidth, cycle + 1 - slackWidth, 'sand', -1);
    addBed(cycle + 1 - slackWidth, cycle + 1, 'mud', 0);
  }

  function clampTime(time) {
    return Math.max(0, Math.min(cycles, time));
  }

  function stateAt(time) {
    time = clampTime(time);
    const cycle = Math.min(cycles - 1, Math.floor(time));
    const fraction = time - cycle;
    const angle = 2 * Math.PI * fraction;
    const level = -Math.cos(angle);
    const flow = Math.sin(angle);
    const bed = beds.find(b => time < b.end) || beds[beds.length - 1];
    const phase = bed.material === 'sand' ? (bed.direction > 0 ? 'flood' : 'ebb') : (level > 0 ? 'high' : 'low');
    const phaseStart = Math.max(0, bed.start - cycle);
    const phaseEnd = Math.min(1, bed.end - cycle);
    return { time, cycle, fraction, level, flow, waterMetres: level * peakLevel, current: flow * peakCurrent,
      phase, material: bed.material, phaseStart, phaseEnd };
  }

  function depositsAt(time) {
    const layers = [];
    for (const bed of beds) {
      const duration = Math.min(time, bed.end) - bed.start;
      if (duration <= 0) break;
      const isSand = bed.material === 'sand';
      const fullDuration = isSand ? 0.5 - 2 * slackWidth : 2 * slackWidth;
      // Schematic vertical units. A complete sand bed is thicker than a mud drape.
      const thickness = (isSand ? 1 : 0.22) * duration / fullDuration;
      layers.push({ material: bed.material, direction: bed.direction, thickness });
    }
    return layers;
  }

  R.model = { periodHours, cycles, peakLevel, peakCurrent, transportThreshold, slackWidth, clampTime, stateAt, depositsAt };
})(globalThis.TidalRhythmites = globalThis.TidalRhythmites || {});
