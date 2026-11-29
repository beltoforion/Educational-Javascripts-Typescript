// Zeichnet die beiden Szenen untereinander: oben der ebene Spiegel, unten der Retroreflektor. In jeder steht
// links das Teleskop, das ein Bündel Laserstrahlen sendet und empfängt, rechts der Reflektor. Rechnet nichts
// selbst aus: Die Wege der Strahlen und der Anteil des empfangenen Lichts kommen aus dem Modell.
(function (RR) {
'use strict';

class SceneView {
  // view: RR.config.view; settings: RR.config.model; pivots: { flat, corner }, Abstand der Drehpunkte vom Teleskop
  constructor(view, settings, texts, pivots) {
    this.view = view;
    this.settings = settings;
    this.pivots = pivots;
    this.texts = texts;
    this.font = ExoKit.labelFont(1);
  }

  // Bis hierhin reichen Strahlen, die das Teleskop verfehlen (in den Einheiten der Rechnung)
  get box() {
    const v = this.view;
    return { left: v.scenes.left - v.originX, right: v.scenes.right - v.originX, half: v.rowHalf };
  }

  // Der Drehpunkt [x, y] des Reflektors, der an der Stelle (x, y) des Bildes angefasst werden kann, oder null.
  // Anfassen lässt sich ein Reflektor im Umkreis grabRadius um seine Mitte.
  pivotAt(x, y) {
    const v = this.view, middleX = v.originX + this.settings.distance;        // Mitte beider Körper bei Neigung 0
    for (const kind of Object.keys(v.rows)) {
      if (Math.hypot(x - middleX, y - v.rows[kind]) <= v.grabRadius) return [v.originX + this.pivots[kind], v.rows[kind]];
    }
    return null;
  }

  // scenes: [{ kind, color, rays, mirrors, share }]; flow: Zeit in Sekunden, mit der die Pfeilspitzen wandern
  draw(ctx, scenes, flow) {
    const area = this.view.scenes;
    ctx.save();                                           // Strahlen enden am Rand der Szenen, nicht im Diagramm
    ctx.beginPath();
    ctx.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
    ctx.clip();
    for (const scene of scenes) {
      this._y0 = this.view.rows[scene.kind];
      this._reflector(ctx, scene);
      this._rays(ctx, scene, flow);
      this._telescope(ctx, scene);
      this._labels(ctx, scene);
    }
    ctx.restore();
  }

  // Ort der Rechnung → Ort im Bild (y in der Rechnung nach oben, im Bild nach unten)
  _sx(x) { return this.view.originX + x; }
  _sy(y) { return this._y0 - y; }

  // Die Spiegelflächen. Beim Retroreflektor liegt zwischen ihnen der Glaskörper des Prismas.
  _reflector(ctx, scene) {
    const v = this.view, mirrors = scene.mirrors;
    const mirrorColor = ExoKit.colors.mirror || v.mirrorColor;
    if (scene.kind === 'corner') {
      ctx.fillStyle = v.glassColor;
      ctx.beginPath();
      ctx.moveTo(this._sx(mirrors[0].bx), this._sy(mirrors[0].by));
      ctx.lineTo(this._sx(mirrors[0].ax), this._sy(mirrors[0].ay));
      ctx.lineTo(this._sx(mirrors[1].bx), this._sy(mirrors[1].by));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = mirrorColor;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      ctx.stroke();                                               // Umriss samt der offenen Vorderseite
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = mirrorColor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    ctx.beginPath();
    for (const mirror of mirrors) {
      ctx.moveTo(this._sx(mirror.ax), this._sy(mirror.ay));
      ctx.lineTo(this._sx(mirror.bx), this._sy(mirror.by));
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // Die Strahlen mit wandernden Pfeilspitzen, in zwei Teilen: der Hinweg bis zum ersten Spiegel dünn und
  // blass, der zurückgeworfene Teil kräftig, wenn er beim Teleskop ankommt, sonst noch blasser. Die
  // Pfeilspitzen laufen über beide Teile ohne Sprung weiter.
  _rays(ctx, scene, flow) {
    const v = this.view, light = ExoKit.colors.light, offset = flow * v.arrowSpeed;
    ctx.strokeStyle = light;
    ctx.fillStyle = light;
    ctx.setLineDash([]);
    for (const ray of scene.rays) {
      const points = ray.points.map(([x, y]) => [this._sx(x), this._sy(y)]);
      const outbound = points.slice(0, 2), back = points.slice(1);
      ctx.globalAlpha = v.outboundAlpha;
      ctx.lineWidth = 1.1;
      ExoKit.draw.polyline(ctx, outbound);
      ExoKit.draw.arrowsAlong(ctx, outbound, v.arrowSpacing, offset, v.arrowSize - 1, 10);
      if (back.length < 2) continue;
      const travelled = Math.hypot(outbound[1][0] - outbound[0][0], outbound[1][1] - outbound[0][1]);
      ctx.globalAlpha = ray.returned ? 1 : v.missedAlpha;
      ctx.lineWidth = ray.returned ? 2 : 1.1;
      ExoKit.draw.polyline(ctx, back);
      ExoKit.draw.arrowsAlong(ctx, back, v.arrowSpacing, offset - travelled, v.arrowSize + (ray.returned ? 1 : -1), 0);
    }
    ctx.globalAlpha = 1;
  }

  // Das Teleskop: ein Rohr mit der Öffnung nach rechts auf einem Fuß. Kommt Licht zurück, leuchtet die Öffnung.
  _telescope(ctx, scene) {
    const v = this.view, radius = this.settings.receiverRadius, x = this._sx(0), y = this._y0;
    const length = 84, half = radius + 5;
    ctx.fillStyle = v.telescopeColor;
    ctx.strokeStyle = v.telescopeEdge;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([]);
    // Fuß
    ctx.beginPath();
    ctx.moveTo(x - length * 0.55, y + half);
    ctx.lineTo(x - length * 0.55 - 20, y + v.rowHalf - 6);
    ctx.lineTo(x - length * 0.55 + 20, y + v.rowHalf - 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Rohr, hinten abgerundet
    ctx.beginPath();
    ctx.moveTo(x, y - half);
    ctx.lineTo(x - length + 14, y - half);
    ctx.quadraticCurveTo(x - length, y - half, x - length, y - half + 14);
    ctx.lineTo(x - length, y + half - 14);
    ctx.quadraticCurveTo(x - length, y + half, x - length + 14, y + half);
    ctx.lineTo(x, y + half);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Öffnung: heller, je mehr Licht zurückkommt
    if (scene.share > 0) {
      const glow = ctx.createLinearGradient(x - 46, 0, x, 0);
      glow.addColorStop(0, 'rgba(255, 232, 26, 0)');
      glow.addColorStop(1, 'rgba(255, 232, 26, ' + (0.75 * scene.share).toFixed(3) + ')');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 46, y - radius, 46, 2 * radius);
    }
    ctx.strokeStyle = scene.share > 0 ? ExoKit.colors.light : v.telescopeEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x, y + radius);
    ctx.stroke();
  }

  // Überschrift der Szene und der Anteil des Lichts, der wieder ankommt
  _labels(ctx, scene) {
    const v = this.view, t = this.texts, top = this._y0 - v.rowHalf + 14;
    ExoKit.draw.caption(ctx, this.font, t[scene.kind], scene.color, (v.scenes.left + v.scenes.right) / 2, top);
    const percent = Math.round(100 * scene.share);
    ExoKit.draw.text(ctx, this.font, percent + ' % ' + t.arrives, 14, top, 'left', percent > 0 ? ExoKit.colors.light : ExoKit.colors.text);
  }
}

RR.SceneView = SceneView;
})(globalThis.Retroreflector = globalThis.Retroreflector || {});
