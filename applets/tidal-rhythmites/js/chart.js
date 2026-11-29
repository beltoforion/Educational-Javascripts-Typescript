(function (R) {
  'use strict';

  const left = 42, right = 49;
  R.chartFraction = (x, width) => Math.max(0, Math.min(1, (x - left) / (width - left - right)));

  R.drawChart = function (canvas, state, format, phaseLabel) {
    const { ctx, w, h } = R.sizeCanvas(canvas);
    if (!w || !h) return;
    const top = 26, bottom = h - 25, span = w - left - right;
    const x = f => left + span * f;
    const y = value => top + (bottom - top) * (1 - value) / 2;
    ctx.textBaseline = 'middle';
    const start = x(state.phaseStart), end = x(state.phaseEnd);
    const sand = state.material === 'sand';
    ctx.fillStyle = sand ? '#f5ecda' : '#e2e9e2';
    ctx.fillRect(start, top, end - start, bottom - top);
    ctx.fillStyle = sand ? '#805c2b' : '#46594e';
    ctx.fillRect(start, top - 2, end - start, 2);
    ctx.textAlign = 'center';
    const halfLabel = ctx.measureText(phaseLabel).width / 2;
    ctx.fillText(phaseLabel, Math.max(left + halfLabel, Math.min(x(1) - halfLabel, (start + end) / 2)), top - 11);
    for (const value of [-1, 0, 1]) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#226962';
      ctx.fillText(format.format(value * R.model.peakLevel) + ' m', left - 5, y(value));
      ctx.textAlign = 'left';
      ctx.fillStyle = '#934c30';
      ctx.fillText(format.format(value * R.model.peakCurrent) + ' m/s', x(1) + 5, y(value));
      ctx.strokeStyle = value === 0 ? '#bdc6be' : '#dce1d8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, y(value));
      ctx.lineTo(x(1), y(value));
      ctx.stroke();
    }
    for (let step = 0; step <= 4; step++) {
      const f = step / 4;
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = '#d6ded5';
      ctx.beginPath();
      ctx.moveTo(x(f), top);
      ctx.lineTo(x(f), bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#637370';
      ctx.textAlign = 'center';
      if (w >= 300 || step % 2 === 0) {
        ctx.fillText(format.format((state.cycle + f) * R.model.periodHours) + ' h', x(f), bottom + 16);
      }
    }

    function trace(fn, color, dashed) {
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const f = i / 160, py = y(fn(f * 2 * Math.PI));
        if (i === 0) ctx.moveTo(x(f), py);
        else ctx.lineTo(x(f), py);
      }
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = color;
      ctx.setLineDash(dashed ? [5, 4] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    trace(a => -Math.cos(a), '#227c75', false);
    trace(Math.sin, '#ab5b39', true);

    const cursor = x(state.fraction);
    ctx.strokeStyle = '#485e5688';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cursor, top - 5);
    ctx.lineTo(cursor, bottom + 3);
    ctx.stroke();
    for (const [value, color] of [[state.flow, '#ab5b39'], [state.level, '#227c75']]) {
      ctx.beginPath();
      ctx.arc(cursor, y(value), 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  };
})(globalThis.TidalRhythmites = globalThis.TidalRhythmites || {});
