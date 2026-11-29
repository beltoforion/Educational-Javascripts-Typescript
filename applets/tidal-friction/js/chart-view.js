// Das Diagramm rechts neben der Szene, mit den Namen seiner Kurven darunter. Zwei Auftragungen derselben Rechnung: Tageslänge und Mondabstand im
// Verhältnis zum Beginn, oder die Energien (Drehung der Erde, Bahn des Mondes, Wärme).
(function (TF) {
'use strict';

class ChartView {
  constructor(view, texts) {
    this.view = view;
    this.texts = texts;
    const kit = ExoKit, c = kit.colors;
    this.modes = {
      motion: {
        chart: new kit.Chart(view.chart, Object.assign({ xTitle: texts.time, yTitle: texts.relative }, view.motionRange)),
        level: 1,
        curves: [{ key: 'dayLength', name: texts.dayLength, color: c.primary }, { key: 'distance', name: texts.distance, color: c.secondary }],
      },
      energy: {
        chart: new kit.Chart(view.chart, Object.assign({ xTitle: texts.time, yTitle: texts.energy }, view.energyRange)),
        level: 0,
        curves: [{ key: 'rotation', name: texts.rotationEnergy, color: c.primary }, { key: 'orbit', name: texts.orbitEnergy, color: c.secondary },
          { key: 'heat', name: texts.heat, color: c.light }],
      },
    };
  }

  set font(font) {
    this._font = font;
    for (const mode of Object.values(this.modes)) mode.chart.font = font;
  }

  // curves: Kurven aus Session.curves(); energy: Energien statt Tageslänge und Abstand zeigen
  draw(ctx, curves, energy) {
    const mode = energy ? this.modes.energy : this.modes.motion, chart = mode.chart, v = this.view;
    chart.axes(ctx);
    chart.level(ctx, mode.level);
    chart.clip(ctx);
    for (const curve of mode.curves) chart.line(ctx, curves[curve.key], curve.color, 2.2);
    ctx.restore();
    mode.curves.forEach((curve, i) => {
      ExoKit.draw.legend(ctx, this._font, curve.name, curve.color, v.legend.x, v.legend.y + i * v.legend.step);
    });
    ExoKit.draw.divider(ctx, v.scene.right, v.scene.top, v.scene.bottom);        // Trennlinie zur Szene
  }
}

TF.ChartView = ChartView;
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
