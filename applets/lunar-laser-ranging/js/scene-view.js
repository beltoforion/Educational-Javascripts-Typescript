// Zeichnet die Szene: Erde und Mond maßstäblich auf einer Linie, die Laserpulse dazwischen, die Maßlinie mit dem
// Abstand, die Laufzeit des Lichts und das Histogramm der Echos. Rechnet nichts selbst aus: Wo die Pulse sind, kommt aus der Rechnung.
(function (LR) {
'use strict';

class SceneView {
  // view: LR.config.view; train: LR.PulseTrain;
  // format: { kilometres(value), seconds(value, digits), pulses(count) } → Text
  constructor(view, train, texts, sprites, format) {
    this.view = view;
    this.train = train;
    this.texts = texts;
    this.sprites = sprites;
    this.format = format;
    this.font = ExoKit.labelFont(1);
    const s = train.settings;
    this.scale = (view.moonX - view.earthX) / s.distance;         // Pixel je Kilometer
    this.earthRadius = s.earthRadius * this.scale;
    this.moonRadius = s.moonRadius * this.scale;
    this.startX = view.earthX + this.earthRadius;                 // die Pulse laufen von Oberfläche zu Oberfläche
    this.endX = view.moonX - this.moonRadius;
  }

  // pulse: der Puls aus PulseTrain.pulse(time) oder null; time: Zeit der Rechnung in Sekunden;
  // histogram: LR.EchoHistogram auf dem Stand der Zeit time
  draw(ctx, pulse, time, histogram) {
    this._measure(ctx);
    this._histogram(ctx, histogram, time);
    this._bodies(ctx);
    this._flashes(ctx, time);
    if (pulse) this._pulse(ctx, pulse);
    this._stopwatch(ctx, pulse, time);
  }

  // Farbe des Pulses; er wird mit seiner Laufzeit dunkler: vom Start (voll) bis zur Rückkehr (faintest)
  _color(age) {
    const v = this.view, share = Math.max(0, Math.min(1, age / this.train.roundTrip));
    return 'rgba(' + v.pulseColor + ', ' + (1 - (1 - v.faintest) * share).toFixed(3) + ')';
  }

  // Maßlinie unter den Körpern, von Mittelpunkt zu Mittelpunkt
  _measure(ctx) {
    const v = this.view, y = v.scaleY;
    ctx.strokeStyle = ExoKit.colors.divider;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(v.earthX, y); ctx.lineTo(v.moonX, y);
    for (const x of [v.earthX, v.moonX]) { ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); }
    ctx.stroke();
    // dünne Lotlinien von den Mittelpunkten herunter
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(v.earthX, v.axisY + this.earthRadius + 26); ctx.lineTo(v.earthX, y - 7);
    ctx.moveTo(v.moonX, v.axisY + this.moonRadius + 26); ctx.lineTo(v.moonX, y - 7);
    ctx.stroke();
    ctx.setLineDash([]);
    const label = this.texts.distance + ' ' + this.format.kilometres(this.train.settings.distance);
    ExoKit.draw.text(ctx, this.font, label, (v.earthX + v.moonX) / 2, y, 'center', ExoKit.colors.text);
  }

  // Erde und Mond in ihrer wahren Größe im Verhältnis zum Abstand, mit Namen darunter
  _bodies(ctx) {
    const v = this.view, t = this.texts;
    const body = (name, x, radius, fallback) => {
      if (this.sprites.drawCentered(ctx, name, x, v.axisY, 2 * radius)) return;
      ctx.fillStyle = fallback;
      ctx.beginPath();
      ctx.arc(x, v.axisY, radius, 0, 2 * Math.PI);
      ctx.fill();
    };
    body('earth', v.earthX, this.earthRadius, '#3d7fd0');
    body('moon', v.moonX, this.moonRadius, '#bbbbbb');
    ExoKit.draw.text(ctx, this.font, t.earth, v.earthX, v.axisY + this.earthRadius + 14, 'center', ExoKit.colors.text);
    ExoKit.draw.text(ctx, this.font, t.moon, v.moonX, v.axisY + this.moonRadius + 14, 'center', ExoKit.colors.text);
  }

  // Deutliches Aufleuchten, wenn ein Puls am Mond zurückgeworfen wird und wenn er wieder an der Station ankommt:
  // weißer Kern, Hof in der Farbe des Pulses, der in der ersten Zehntelsekunde aufgeht und dann verlischt.
  _flashes(ctx, time) {
    const v = this.view, f = v.flash, pulse = 'rgba(' + v.pulseColor + ', ';
    const flash = (event, x, y, size) => {
      const since = this.train.since(event, time);
      if (since >= f.seconds) return;
      const share = since / f.seconds, radius = size * Math.min(1, 0.4 + since / 0.1 * 0.6);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
      glow.addColorStop(0.15, 'rgba(255, 255, 255, 0.95)');
      glow.addColorStop(0.35, pulse + '0.8)');
      glow.addColorStop(1, pulse + '0)');
      ctx.globalAlpha = (1 - share) * (1 - share);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    flash('reflected', this.endX, v.axisY, f.moonRadius);
    flash('received', this.startX, v.axisY, f.earthRadius);
  }

  // Ort des Pulses im Bild: Hin- und Rückweg liegen auf derselben Linie, er kommt an, wo er gestartet ist.
  _place(pulse) {
    return [this.startX + pulse.along * (this.endX - this.startX), this.view.axisY];
  }

  // Ein Puls: kurzer leuchtender Strich mit hellem Kopf, der nach hinten ausläuft
  _pulse(ctx, pulse) {
    const v = this.view, [x, y] = this._place(pulse), direction = pulse.returning ? -1 : 1;
    const tail = Math.max(this.startX, Math.min(this.endX, x - direction * v.pulseLength));
    const fade = ctx.createLinearGradient(tail, 0, x, 0), color = this._color(pulse.age);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fade.addColorStop(0.55, color);
    fade.addColorStop(1, color);
    ctx.save();
    ctx.shadowColor = color;                                      // Leuchten um den Strich
    ctx.shadowBlur = 8;
    ctx.strokeStyle = fade;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(tail, y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  }

  // Histogramm der Echos oben rechts, wie Abbildung 7-15 im Apollo-11-Bericht: je Zeitfenster ein Balken mit den
  // bisher gezählten Photonen. Der mittlere, in dem das Echo erwartet wird, hat die Farbe des Pulses, die übrigen
  // zeigen den Untergrund. Was der gerade angekommene Puls beigetragen hat, leuchtet kurz auf. Die senkrechte
  // Skala ist fest, damit man den mittleren Balken mit jedem Puls wachsen sieht.
  _histogram(ctx, histogram, time) {
    const h = this.view.histogram, n = histogram.counts.length;
    const scale = Math.max(histogram.settings.capacity, histogram.peak);
    const slot = (h.right - h.left) / n, bar = slot * 0.72, height = h.bottom - h.top;
    const glow = Math.max(0, 1 - this.train.since('received', time) / this.view.flash.seconds);
    for (let i = 0; i < n; i++) {
      const x = h.left + i * slot + (slot - bar) / 2, total = histogram.counts[i] * height / scale;
      const fresh = histogram.last[i] * height / scale, middle = i === histogram.middle;
      ctx.fillStyle = middle ? 'rgb(' + this.view.pulseColor + ')' : 'rgba(255, 255, 255, 0.5)';
      ctx.fillRect(x, h.bottom - total, bar, total);
      if (glow > 0 && fresh > 0) {                                // Beitrag des jüngsten Pulses
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.85 * glow).toFixed(3) + ')';
        ctx.fillRect(x, h.bottom - total, bar, fresh);
      }
    }
    ctx.strokeStyle = ExoKit.colors.divider;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(h.left, h.bottom + 0.5); ctx.lineTo(h.right, h.bottom + 0.5);
    ctx.stroke();
    const centre = (h.left + h.right) / 2;
    ExoKit.draw.text(ctx, this.font, this.format.pulses(histogram.shots), centre, h.titleY, 'center', ExoKit.colors.text);
    ExoKit.draw.text(ctx, this.font, this.texts.arrival, centre, h.axisY, 'center', ExoKit.colors.text);
  }

  // Oben links läuft die Laufzeit des Pulses mit, vom Start bis zur Rückkehr, in größerer Schrift. In der
  // Pause danach bleibt die volle Laufzeit stehen, bis der nächste Puls startet. Der Name steht linksbündig am
  // Rand, die Zahl rechtsbündig in einem Feld fester Breite dahinter, damit ihre Einheit nicht wackelt.
  _stopwatch(ctx, pulse, time) {
    const place = this.view.time, elapsed = pulse ? pulse.age : time < 0 ? 0 : this.train.roundTrip;
    const large = this.font.replace(/^[\d.]+/, size => (parseFloat(size) * place.enlarge).toFixed(1));
    ctx.font = large;
    const slot = ctx.measureText(this.format.seconds(8.88, 2)).width, name = ctx.measureText(this.texts.travelTime).width;
    ExoKit.draw.text(ctx, large, this.texts.travelTime, place.left, place.y, 'left', ExoKit.colors.text);
    ExoKit.draw.text(ctx, large, this.format.seconds(elapsed, 2), place.left + name + 12 + slot, place.y, 'right', 'rgb(' + this.view.pulseColor + ')');
  }
}

LR.SceneView = SceneView;
})(globalThis.LunarLaserRanging = globalThis.LunarLaserRanging || {});
