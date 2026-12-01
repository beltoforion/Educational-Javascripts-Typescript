// Das Diagramm oben rechts im Bild: der Anteil der zerfallenen Atome über der Zeit seit dem Start. Die Achsen
// tragen Skalen in Prozent aller Atome und in Sekunden. Die Bereiche der Wertung sind als Flächen in drei Stufen
// eines Farbtons hinterlegt und durch gestrichelte Linien getrennt, ihre Namen stehen rechts daneben; eine
// senkrechte Marke zeigt den Anschlag des Projektils.
//
//   const chart = new LittleBoy.DecayChart(LittleBoy.config, texts, simulation.total);
//   chart.font = shell.font;
//   chart.draw(ctx, history);          history: LittleBoy.DecayHistory
//
// chart.bands: die Bereiche der Wertung als Zahl zerfallener Atome, [{ from, to, text }, …]
// chart.panel: das Feld, das das Diagramm im Bild einnimmt, { left, right, top, bottom }
(function (LB) {
'use strict';

const PANEL = { left: 48, right: 105, top: 20, bottom: 20 };       // Rand des Feldes um die Achsen
const CORNER = 6;
const TICK = 4;                // Länge eines Skalenstrichs
const BAND_GAP = 10;           // Abstand der Bereichsnamen von der Fläche der Kurve

class DecayChart {
  constructor(config, texts, total) {
    const verdict = config.model.verdict, failed = total * verdict.failedBelow / 100, fizzled = total * verdict.fizzledBelow / 100;
    this.view = config.view.chart;
    this.texts = texts;
    this.total = total;
    // Die Achsen kommen ohne Titel aus: Die Überschrift nennt die Größe, die Skalenwerte tragen ihre Einheit.
    this.chart = new ExoKit.Chart(this.view.rect, { xTitle: '', yTitle: '', min: 0, max: total });
    this.bands = [
      { from: 0, to: failed, text: texts.bandFailed },
      { from: failed, to: fizzled, text: texts.bandFizzled },
      { from: fizzled, to: total, text: texts.bandChain },
    ];
  }

  set font(font) {
    this._font = font;
    this.chart.font = font;
  }

  get panel() {
    const r = this.view.rect;
    return { left: r.left - PANEL.left, right: r.right + PANEL.right, top: r.top - PANEL.top, bottom: r.bottom + PANEL.bottom };
  }

  draw(ctx, history) {
    const kit = ExoKit, chart = this.chart, r = this.view.rect;
    this._panel(ctx);
    this._zones(ctx);
    chart.axes(ctx);
    kit.draw.text(ctx, this._font, this.texts.decayedAtoms, this.panel.left + 8, r.top - 11, 'left', kit.colors.axis);
    this._scales(ctx);
    this._bands(ctx);
    if (history.stoppedAt !== null) this._impact(ctx, history.stoppedAt);
    chart.clip(ctx);
    chart.line(ctx, history.points(), kit.colors.primary, 2);
    ctx.restore();
  }

  // Skalenstriche mit ihren Werten: Prozent aller Atome links, Sekunden unten
  _scales(ctx) {
    const kit = ExoKit, chart = this.chart, r = this.view.rect, view = this.view;
    ctx.strokeStyle = kit.colors.axis;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([]);
    ctx.beginPath();
    for (let percent = 0; percent <= 100; percent += view.percentStep) {
      const y = chart.y(this.total * percent / 100);
      ctx.moveTo(r.left - TICK, y);
      ctx.lineTo(r.left, y);
    }
    for (let seconds = 0; seconds <= view.seconds; seconds += view.secondStep) {
      const x = chart.x(seconds / view.seconds);
      ctx.moveTo(x, r.bottom);
      ctx.lineTo(x, r.bottom + TICK);
    }
    ctx.stroke();
    for (let percent = 0; percent <= 100; percent += view.percentStep) {
      kit.draw.text(ctx, this._font, this.texts.percent(percent), r.left - TICK - 3, chart.y(this.total * percent / 100), 'right', kit.colors.axis);
    }
    for (let seconds = 0; seconds <= view.seconds; seconds += view.secondStep) {
      kit.draw.text(ctx, this._font, this.texts.seconds(seconds), chart.x(seconds / view.seconds), r.bottom + TICK + 9, 'center', kit.colors.axis);
    }
  }

  // Flächen der Bereiche der Wertung, von der senkrechten Achse bis unter ihre Namen
  _zones(ctx) {
    const chart = this.chart, r = this.view.rect, left = r.left + 1, width = r.right + PANEL.right - 6 - left;
    this.bands.forEach((band, i) => {
      ctx.fillStyle = this.view.zones[i];
      ctx.fillRect(left, chart.y(band.to), width, chart.y(band.from) - chart.y(band.to));
    });
  }

  // Bereiche der Wertung: gestrichelte Linien an ihren Schwellen, die Namen rechts neben der Fläche der Kurve
  _bands(ctx) {
    const kit = ExoKit, chart = this.chart, r = this.view.rect, right = r.right + BAND_GAP - 4;
    ctx.strokeStyle = kit.colors.divider;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (const band of this.bands.slice(1)) {
      ctx.moveTo(r.left, chart.y(band.from));
      ctx.lineTo(right, chart.y(band.from));
    }
    ctx.stroke();
    ctx.setLineDash([]);
    for (const band of this.bands) {
      kit.draw.text(ctx, this._font, band.text, r.right + BAND_GAP, (chart.y(band.from) + chart.y(band.to)) / 2, 'left', kit.colors.axis);
    }
  }

  // senkrechte Marke im Augenblick des Anschlags
  _impact(ctx, stoppedAt) {
    const kit = ExoKit, r = this.view.rect, x = this.chart.x(stoppedAt / this.view.seconds);
    ctx.strokeStyle = kit.colors.divider;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x, r.bottom);
    ctx.lineTo(x, r.top - 2);
    ctx.stroke();
    ctx.setLineDash([]);
    kit.draw.text(ctx, this._font, this.texts.impact, x, r.top - 11, 'center', kit.colors.axis);
  }

  // dunkles, halb durchsichtiges Feld hinter dem Diagramm, damit es auch vor dem gedrehten Modell lesbar bleibt
  _panel(ctx) {
    const { left, right, top, bottom } = this.panel;
    ctx.beginPath();
    ctx.moveTo(left + CORNER, top);
    ctx.arcTo(right, top, right, bottom, CORNER);
    ctx.arcTo(right, bottom, left, bottom, CORNER);
    ctx.arcTo(left, bottom, left, top, CORNER);
    ctx.arcTo(left, top, right, top, CORNER);
    ctx.closePath();
    ctx.fillStyle = this.view.background;
    ctx.fill();
    ctx.strokeStyle = this.view.border;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.stroke();
  }
}

LB.DecayChart = DecayChart;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
