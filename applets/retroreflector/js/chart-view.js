// Das Diagramm rechts neben den Szenen: Anteil des gesendeten Lichts, der wieder beim Teleskop ankommt, aufgetragen
// über der Neigung des Reflektors, je eine Kurve für den ebenen Spiegel und den Retroreflektor. Eine
// senkrechte Marke zeigt die jetzige Neigung.
(function (RR) {
'use strict';

class ChartView {
  // view: RR.config.view; tilt: RR.config.tilt; curves: [{ color, name, share(tilt) }]
  constructor(view, tilt, texts, curves) {
    this.view = view;
    this.tilt = tilt;
    this.texts = texts;
    this.chart = new ExoKit.Chart(view.chart, { xTitle: texts.tilt, yTitle: texts.received, min: 0, max: 1.08 });
    // Die Kurven ändern sich nicht: einmal vorab berechnen.
    this.curves = curves.map(curve => {
      const points = [];
      for (let i = 0; i < view.chartSamples; i++) {
        const fraction = i / (view.chartSamples - 1);
        points.push([fraction, curve.share(this._tiltAt(fraction))]);
      }
      return { color: curve.color, name: curve.name, share: curve.share, points };
    });
  }

  set font(font) {
    this._font = font;
    this.chart.font = font;
  }

  // Neigung an der Stelle fraction (0 … 1) der waagerechten Achse und umgekehrt
  _tiltAt(fraction) { return (2 * fraction - 1) * this.tilt.max; }
  _fractionOf(tilt) { return (tilt / this.tilt.max + 1) / 2; }

  // tilt: jetzige Neigung des Reflektors
  draw(ctx, tilt) {
    const chart = this.chart, v = this.view, r = v.chart;
    chart.axes(ctx);
    // Gradzahlen an der Neigungsachse
    ctx.font = this._font;
    ctx.fillStyle = ExoKit.colors.text;
    ctx.strokeStyle = ExoKit.colors.axis;
    ctx.lineWidth = 1.2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const outermost = Math.floor(this.tilt.max / v.tickEvery + 1e-9);
    for (let k = -outermost; k <= outermost; k++) {
      const mark = k * v.tickEvery, x = chart.x(this._fractionOf(mark)), degrees = Math.round(mark / RR.DEGREE);
      ctx.beginPath();
      ctx.moveTo(x, r.bottom); ctx.lineTo(x, r.bottom + 5);
      ctx.stroke();
      // Die Zahl entfällt, wo am rechten Ende der Name der Achse steht.
      if (x < r.right - ctx.measureText(this.texts.tilt).width - 28) {
        ctx.fillText((degrees > 0 ? '+' : degrees < 0 ? '−' : '') + Math.abs(degrees) + '°', x, r.bottom + 16);
      }
    }

    for (const curve of this.curves) {
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([]);
      ExoKit.draw.polyline(ctx, curve.points.map(([fraction, share]) => [chart.x(fraction), chart.y(share)]));
    }

    // Marke bei der jetzigen Neigung, mit je einem Punkt auf den Kurven
    const x = chart.x(this._fractionOf(tilt));
    ctx.strokeStyle = ExoKit.colors.divider;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, r.top); ctx.lineTo(x, r.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const curve of this.curves) {
      ctx.fillStyle = curve.color;
      ctx.beginPath();
      ctx.arc(x, chart.y(curve.share(tilt)), 4.5, 0, 2 * Math.PI);
      ctx.fill();
    }

    this.curves.forEach((curve, i) => {
      ExoKit.draw.legend(ctx, this._font, curve.name, curve.color, v.legend.x, v.legend.y + i * v.legend.step);
    });
    ExoKit.draw.divider(ctx, v.scenes.right, v.scenes.top, v.scenes.bottom);     // Trennlinie zu den Szenen
  }
}

RR.ChartView = ChartView;
})(globalThis.Retroreflector = globalThis.Retroreflector || {});
