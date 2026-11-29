// Zeichnet die Szene, von oben auf den Nordpol gesehen: den Sternenhimmel, das Netz der Erde, den Mond auf
// seiner Bahn, einen Kreis zum Vergleich mit der verformten Erde, die Achse des Flutbergs und die beiden
// Pfeile für Schub und Bremsung. Rechnet nichts selbst aus: Was sie
// zeigt, kommt fertig aus der Rechnung (frame).
(function (TF) {
'use strict';

class SceneView {
  constructor(config, texts, sprites) {
    this.view = config.view;
    this.texts = texts;
    this.sprites = sprites;
    this.font = ExoKit.labelFont(1);
    this.sky = new TF.Sky(config.view);
    this.globe = null;                     // Bild der echten Erde (TF.Globe), von app.js gesetzt; ohne es bleibt das Netz allein
    this._x = null; this._y = null;        // Bildorte der Punkte
    this._trail = [];                      // die letzten Bildorte des umlaufenden Körpers
    this.camera = 'centre';                // gewünschter Standort der Kamera: 'centre', 'earth' oder 'moon' (siehe config.js)
    this.rotation = 'none';                // gewünschte Drehung der Kamera: 'none', 'orbit' (mit dem Mondumlauf) oder 'earth'
    this._camera = null;                   // Stand der Kamera im Bild, siehe _aim
    this._ride = {                         // Fahrt der Kamera von einem Standort zum nächsten
      to: 'centre', rotation: 'none', from: 'centre', frozen: null, progress: 1, last: 0,
      angle: 0, rate: 0,                                 // Drehwinkel der Kamera und ihre Drehrate (je Sekunde)
      seen: {},                                          // Winkel von Mondumlauf und Erddrehung im letzten Bild
      // Anteil, mit dem die Kamera jede der Drehungen mitmacht: jetzt und bei der letzten Abfahrt
      weights: { none: 1, orbit: 0, earth: 0 }, fromWeights: { none: 1, orbit: 0, earth: 0 },
      rates: { none: 0, orbit: 0, earth: 0 },            // geglättete Drehraten von Mondumlauf und Erde (je Sekunde)
      orbit: null,                                       // fortlaufender Winkel des Mondumlaufs (ohne Sprung bei ±π)
      level: null,                                       // Winkel des Mondes im Bild bei Drehung mit Erde–Mond: Vielfaches von π
      share: 1,                                          // Anteil der Fahrt, der im letzten Bild schon zurückgelegt war
    };
  }

  // vergisst die Spur des Mondes (nach einem Neubeginn)
  reset() {
    this._trail.length = 0;
  }

  // true, solange die Kamera zu einem neuen Standort oder in eine andere Drehung unterwegs ist
  get cameraMoving() {
    return this.camera !== this._ride.to || this.rotation !== this._ride.rotation || this._ride.progress < 1;
  }

  // frame: { model, earth, orbit, bulge, pose, lead, force, torque }
  //   lead, force, torque: geglättete Werte für Winkel und Pfeile
  draw(ctx, frame) {
    this._aim(frame);
    this._place(frame);
    // Die Szene bleibt links neben dem Diagramm, auch wenn die Kamera nah herangeht.
    const area = this.view.scene;
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
    ctx.clip();
    this.sky.draw(ctx, this._camera.angle, this._ride.rate);
    this._orbit(ctx, frame);
    this._earth(ctx, frame);
    this._roundShape(ctx, frame);
    this._moonLine(ctx, frame);
    this._bulgeAxis(ctx, frame);
    this._barycentre(ctx, frame);
    this._moon(ctx, frame);
    this._torque(ctx, frame);
    this._labels(ctx, frame);
    ctx.restore();
  }

  // Im Bild: Einheitsvektor quer zur Linie Erde–Mond (für Beschriftungen, die neben der Linie stehen)
  _beside(frame) {
    const angle = frame.orbit.angle - this._camera.angle;
    return [Math.sin(angle), Math.cos(angle)];
  }

  // Richtet die Kamera aus: Ort (x, y) und Drehwinkel in der Rechnung, Maßstab und Ort im Bild.
  // Standort (camera) und Drehung (rotation) sind unabhängig voneinander wählbar. Wird eines von beiden
  // geändert, springt das Bild nicht um: Die Kamera fährt in cameraSeconds zum neuen Standort. Ort und Maßstab
  // werden dabei zwischen dem alten und dem neuen Standort überblendet, während beide weiterlaufen. Beim
  // Drehen wird nicht der Winkel überblendet, sondern die Drehrate: Die Kamera dreht gleichmäßig an oder aus
  // und schwenkt nicht zurück. In welcher Stellung sie ankommt, ist gleichgültig, außer bei der Drehung mit
  // Erde–Mond: Dort kommt sie so zur Ruhe, dass der Mond genau rechts oder genau links der Erde steht. Dazu
  // wird während der Fahrt laufend vorausgerechnet, um welchen Winkel sie die Lage verfehlen würde, und
  // dieser Rest gleichmäßig über die verbleibende Fahrt verteilt.
  _aim(frame) {
    const v = this.view, ride = this._ride, moon = frame.model.moon;
    // Um wie viel sich Mondumlauf und Erde seit dem letzten Bild gedreht haben
    const turning = { orbit: frame.orbit.angle, earth: frame.pose.angle }, step = { none: 0 };
    for (const key of Object.keys(turning)) {
      step[key] = ride.seen[key] === undefined ? 0 : TF.wrapAngle(turning[key] - ride.seen[key], 2 * Math.PI);
      ride.seen[key] = turning[key];
    }
    ride.orbit = ride.orbit === null ? turning.orbit : ride.orbit + step.orbit;
    const standpoint = mode => ({
      x: mode === 'earth' ? frame.earth.x : mode === 'moon' ? moon.x : 0,
      y: mode === 'earth' ? frame.earth.y : mode === 'moon' ? moon.y : 0,
      scale: v.cameras[mode].scale,
    });

    const now = performance.now(), elapsed = Math.min(0.1, (now - ride.last) / 1000);
    ride.last = now;
    // Drehraten je Sekunde Bildschirmzeit, geglättet. Ein Sprung (Neubeginn der Rechnung) zählt nicht.
    if (elapsed > 0) {
      for (const key of Object.keys(step)) if (Math.abs(step[key]) < 0.6) ride.rates[key] += 0.2 * (step[key] / elapsed - ride.rates[key]);
    }
    if ((this.camera !== ride.to || this.rotation !== ride.rotation) && this._camera) {
      // Abfahrt: vom bisherigen Standort, oder mitten aus einer Fahrt vom Stand der Kamera
      ride.from = ride.progress >= 1 ? ride.to : null;
      ride.frozen = Object.assign({}, this._camera);
      ride.fromWeights = Object.assign({}, ride.weights);
      ride.to = this.camera;
      ride.rotation = this.rotation;
      ride.progress = 0;
      ride.share = 0;
      ride.level = null;
      this._trail.length = 0;
    } else if (ride.progress < 1) {
      ride.progress = Math.min(1, ride.progress + elapsed / v.cameraSeconds);
      if (ride.progress === 1) this._trail.length = 0;
    }
    const to = standpoint(ride.to), p = ride.progress, share = p * p * (3 - 2 * p);
    if (p >= 1) {
      this._camera = to;
    } else {
      const from = ride.from ? standpoint(ride.from) : ride.frozen;
      this._camera = { share };
      for (const key of Object.keys(to)) this._camera[key] = from[key] + share * (to[key] - from[key]);
    }
    // Drehung in diesem Bild: Mondumlauf und Erddrehung, gewichtet danach, wie weit die Kamera schon in die
    // gewählte Drehung hineingefunden hat
    const before = ride.angle;
    let fromRate = 0;                       // Drehrate, mit der die Kamera abgefahren ist
    for (const key of Object.keys(step)) {
      ride.weights[key] = ride.fromWeights[key] + share * ((key === ride.rotation ? 1 : 0) - ride.fromWeights[key]);
      ride.angle += ride.weights[key] * step[key];
      fromRate += ride.fromWeights[key] * ride.rates[key];
    }
    if (ride.rotation === 'orbit' && p < 1) {
      // Ginge die Fahrt so weiter, käme der Mond im Bild beim Winkel wanted zu stehen (0: rechts, π: links).
      // ahead ist, was die Kamera bis zur Ankunft noch hinter dem Mondumlauf zurückbleibt oder ihm vorauseilt.
      const faster = ride.rates.orbit - fromRate;
      const ahead = v.cameraSeconds * faster * (0.5 - p + p ** 3 - p ** 4 / 2);
      const wanted = ride.orbit - ride.angle + ahead;
      // Gewählt wird die nähere der beiden Lagen, im Zweifel die, zu der die Kamera in der Richtung nachdrehen
      // muss, in die sie ohnehin schneller wird: So schwenkt sie aus dem Stand nicht erst merklich zurück.
      const bias = Math.max(-1, Math.min(1, faster)) * Math.PI / 4;
      if (ride.level === null) ride.level = Math.PI * Math.round((wanted - bias) / Math.PI);
      ride.angle += (wanted - ride.level) * (share - ride.share) / (1 - ride.share);
    } else if (ride.rotation === 'orbit' && ride.level !== null) {
      ride.angle = ride.orbit - ride.level;                                              // angekommen: genau mitdrehen
    }
    ride.share = share;
    // Drehrate für die Strichspuren der Sterne, geglättet. Ein Sprung (Neubeginn der Rechnung) zählt nicht.
    const turned = ride.angle - before;
    if (elapsed > 0 && Math.abs(turned) < 0.6) ride.rate += 0.25 * (turned / elapsed - ride.rate);
    const c = this._camera;
    c.angle = ride.angle;
    c.cos = Math.cos(c.angle); c.sin = Math.sin(c.angle);
    // Welcher Standort das Bild gerade bestimmt (für die Bahn zu Beginn) und wie deutlich
    c.mode = p < 1 && share < 0.5 && ride.from ? ride.from : ride.to;
    c.clarity = p < 1 && ride.from !== ride.to ? Math.abs(1 - 2 * share) : 1;     // nur die Drehung geändert: nichts blendet um
    c.riding = p < 1;
  }

  // Ort der Rechnung → Ort im Bild (y in der Rechnung nach oben, im Bild nach unten)
  _sx(x, y) { const c = this._camera; return this.view.centreX + c.scale * (c.cos * (x - c.x) + c.sin * (y - c.y)); }
  _sy(x, y) { const c = this._camera; return this.view.centreY - c.scale * (c.cos * (y - c.y) - c.sin * (x - c.x)); }

  // Bildorte der Punkte. Überhöht ist nur die Streckung des Netzes zur Ellipse, also der Flutberg: Sie wird
  // mit exaggeration vervielfacht. Drehung, gleichmäßige Weitung durch die Fliehkraft und die feineren
  // Abweichungen einzelner Punkte bleiben, wie sie die Rechnung ergibt.
  _place(frame) {
    const { model, pose } = frame, gain = this.view.exaggeration;
    if (!this._x) {
      this._x = new Float64Array(model.count); this._y = new Float64Array(model.count);
      // mittlerer Halbmesser des Randes in der Ruheform
      const rim = model.mesh.rim;
      let sum = 0;
      for (let i = 0; i < rim.length; i++) sum += Math.hypot(model.restX[rim[i]], model.restY[rim[i]]);
      this._restRadius = sum / rim.length;
    }
    const [d11, d12] = pose.stretch, [a11, a12, a21, a22] = pose.matrix;
    const cos = Math.cos(pose.angle), sin = Math.sin(pose.angle), extra = gain - 1;
    // zusätzliche Streckung: Drehung · (extra · stretch)
    const e11 = extra * (cos * d11 - sin * d12), e12 = extra * (cos * d12 + sin * d11);
    const e21 = extra * (sin * d11 + cos * d12), e22 = extra * (sin * d12 - cos * d11);
    // Die gezeichnete Gestalt als Ganzes: Ruheform → Lage in der Rechnung (für das Bild der Erde, siehe _globe)
    this._shape = { l11: a11 + e11, l12: a12 + e12, l21: a21 + e21, l22: a22 + e22, radius: this._restRadius };
    for (let i = 0; i < model.count; i++) {
      const px = model.restX[i], py = model.restY[i];
      const wx = model.x[i] + e11 * px + e12 * py, wy = model.y[i] + e21 * px + e22 * py;
      this._x[i] = this._sx(wx, wy);
      this._y[i] = this._sy(wx, wy);
    }
  }

  // Bahn zu Beginn als gestrichelter Kreis, so wie sie vom Standort der Kamera aus erscheint: über dem
  // Schwerpunkt die Bahn des Mondes um den Schwerpunkt, über der Erde seine Bahn um die Erde, über dem Mond
  // die Bahn der Erde um den Mond. Dazu die Spur des Körpers, der im Bild umläuft.
  _orbit(ctx, frame) {
    const c = this._camera, moon = frame.model.moon, earth = frame.earth, settings = frame.model.settings;
    const onCentre = c.mode === 'centre', onMoon = c.mode === 'moon';
    const radius = c.scale * (onCentre ? settings.moonDistance / (1 + settings.moonMass) : settings.moonDistance);
    const middle = onCentre ? { x: 0, y: 0 } : onMoon ? moon : earth, runner = onMoon ? earth : moon;
    const cx = this._sx(middle.x, middle.y), cy = this._sy(middle.x, middle.y);
    ctx.globalAlpha = c.clarity;            // während einer Kamerafahrt blendet der Kreis um
    ctx.strokeStyle = ExoKit.colors.divider;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
    // Name unter dem Kreis, nur solange dessen unterer Rand im Bild ist (über der Erde ist er es nicht)
    if (cy + radius + 13 < this.view.scene.bottom - 12) this._label(ctx, this.texts.startOrbit, cx, cy + radius + 13, 'center', ExoKit.colors.divider);
    ctx.globalAlpha = 1;
    if (c.riding) return;                   // die Spur gehört zu einem Standort: während der Fahrt keine

    const trail = this._trail, last = trail[trail.length - 1], x = this._sx(runner.x, runner.y), y = this._sy(runner.x, runner.y);
    const t = this.view.trail;
    if (!last || Math.hypot(x - last[0], y - last[1]) > t.spacing) trail.push([x, y]);
    if (trail.length > t.points) trail.shift();
    if (trail.length > 1) {
      // Die Spur wird zum alten Ende hin dunkler. Gezeichnet wird sie in kurzen Stücken, jedes so hell, wie es
      // seinem Alter entspricht (gemessen an der vollen Länge: Eine kurze Spur ist noch überall hell).
      const points = trail.concat([[x, y]]), newest = points.length - 1;
      ctx.strokeStyle = ExoKit.colors.orbit;
      ctx.lineWidth = 1.3;
      for (let from = 0; from < newest; from += t.piece) {
        const to = Math.min(newest, from + t.piece), age = (newest - (from + to) / 2) / t.points;
        ctx.globalAlpha = 1 - (1 - t.faintest) * Math.min(1, age);
        ExoKit.draw.polyline(ctx, points.slice(from, to + 1));
      }
      ctx.globalAlpha = 1;
    }
  }

  // Linie Erde–Mond (gestrichelt), von der Erdmitte aus über die Erde gezeichnet. Ein dunkler Saum hebt sie
  // vom hellen Netz ab.
  _moonLine(ctx, frame) {
    const { earth, model } = frame;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(this._sx(earth.x, earth.y), this._sy(earth.x, earth.y));
    ctx.lineTo(this._sx(model.moon.x, model.moon.y), this._sy(model.moon.x, model.moon.y));
    ctx.strokeStyle = this.view.bodyColor;
    ctx.lineWidth = this.view.moonLineWidth + 2;
    ctx.stroke();
    ctx.strokeStyle = this.view.moonLineColor;
    ctx.lineWidth = this.view.moonLineWidth;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Achse des Flutbergs, quer über die Erde gezeichnet, mit dem Winkel zur Linie Erde–Mond
  _bulgeAxis(ctx, frame) {
    const v = this.view, { earth } = frame, scale = this._camera.scale, moonAngle = frame.orbit.angle - this._camera.angle;
    const ex = this._sx(earth.x, earth.y), ey = this._sy(earth.x, earth.y), reach = 1.42 * scale;
    const axis = moonAngle + frame.lead;
    ctx.strokeStyle = ExoKit.colors.secondary;
    ctx.lineWidth = v.guideWidth;
    ctx.beginPath();
    ctx.moveTo(ex - reach * Math.cos(axis), ey + reach * Math.sin(axis));
    ctx.lineTo(ex + reach * Math.cos(axis), ey - reach * Math.sin(axis));
    ctx.stroke();
    if (Math.abs(frame.lead) >= v.alignedBelow) {
      ctx.beginPath();
      ctx.arc(ex, ey, 1.3 * scale, -moonAngle, -axis, frame.lead > 0);
      ctx.stroke();
    }
  }

  // Die Erde: dunkle Scheibe, darauf das Bild der echten Erde, darüber das Netz aus Federn und Punkten
  // und ein heller Rand. Ihre Drehung ist am Erdbild zu sehen.
  _earth(ctx, frame) {
    const v = this.view, model = frame.model, x = this._x, y = this._y, mesh = model.mesh, rim = mesh.rim;
    ctx.beginPath();
    for (let i = 0; i < rim.length; i++) ctx.lineTo(x[rim[i]], y[rim[i]]);
    ctx.closePath();
    ctx.fillStyle = v.bodyColor;
    ctx.fill();
    const pictured = this._globe(ctx, frame), net = pictured ? v.globe.netAlpha : 1;

    ctx.strokeStyle = v.springColor;
    ctx.globalAlpha = 0.6 * net;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let s = 0; s < mesh.rest.length; s++) {
      const a = mesh.springs[2 * s], b = mesh.springs[2 * s + 1];
      ctx.moveTo(x[a], y[a]);
      ctx.lineTo(x[b], y[b]);
    }
    ctx.stroke();
    ctx.globalAlpha = net;
    ctx.fillStyle = v.pointColor;
    ctx.beginPath();
    for (let i = 0; i < model.count; i++) {
      ctx.moveTo(x[i] + 2, y[i]);
      ctx.arc(x[i], y[i], 2, 0, 2 * Math.PI);
    }
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = v.rimColor;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < rim.length; i++) ctx.lineTo(x[rim[i]], y[rim[i]]);
    ctx.closePath();
    ctx.stroke();
  }

  // Legt das Bild der echten Erde in den Umriss des Netzes (der Pfad des Umrisses ist schon angelegt). Das
  // Bild zeigt die Erde beim jetzigen Drehwinkel als Kreis; es wird so verzerrt wie das Netz als Ganzes
  // (Dehnung und überhöhte Streckung, siehe _place) und so gedreht und vergrößert, wie die Kamera steht.
  // Meldet, ob das Bild gezeichnet wurde.
  _globe(ctx, frame) {
    const picture = this.globe ? this.globe.render(frame.pose.angle) : null;
    if (!picture) return false;
    const c = this._camera, s = this._shape, cos = Math.cos(frame.pose.angle), sin = Math.sin(frame.pose.angle);
    // Ort im Bild der Erde (Erdradius 1, ungedreht) → Ort in der Rechnung: Verzerrung · Rückdrehung in die Ruheform
    const g11 = s.radius * (s.l11 * cos - s.l12 * sin), g12 = s.radius * (s.l11 * sin + s.l12 * cos);
    const g21 = s.radius * (s.l21 * cos - s.l22 * sin), g22 = s.radius * (s.l21 * sin + s.l22 * cos);
    // … → Ort auf dem Schirm (wie _sx, _sy), je Bildpunkt des Erdbildes
    const unit = c.scale * 2 * TF.Globe.reach / picture.width;
    const a = unit * (c.cos * g11 + c.sin * g21), b = unit * (c.sin * g11 - c.cos * g21);
    const cc = -unit * (c.cos * g12 + c.sin * g22), d = -unit * (c.sin * g12 - c.cos * g22);
    const ex = this._sx(frame.earth.x, frame.earth.y), ey = this._sy(frame.earth.x, frame.earth.y), half = picture.width / 2;
    ctx.save();
    ctx.clip();
    ctx.transform(a, b, cc, d, ex - (a + cc) * half, ey - (b + d) * half);
    ctx.drawImage(picture, 0, 0);
    ctx.restore();
    return true;
  }

  // Gestrichelter Kreis über der Erde zum Vergleich: die Gestalt, die sie ohne Flutberg hätte. Sein Halbmesser
  // ist der mittlere der Erde (Ruheform mal gleichmäßige Dehnung durch die Fliehkraft), sodass die Flutberge
  // über ihn hinausragen und die Erde dazwischen hinter ihm zurückbleibt.
  _roundShape(ctx, frame) {
    const { earth, pose } = frame;
    ctx.strokeStyle = this.view.roundColor;
    ctx.lineWidth = this.view.guideWidth;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(this._sx(earth.x, earth.y), this._sy(earth.x, earth.y), this._restRadius * pose.scale * this._camera.scale, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Marke am gemeinsamen Schwerpunkt von Erde und Mond (in der Rechnung der Ursprung)
  _barycentre(ctx, frame) {
    const x = this._sx(0, 0), y = this._sy(0, 0), size = this.view.barycentreSize, [nx, ny] = this._beside(frame);
    if (!this.sprites.drawCentered(ctx, 'center_of_mass', x, y, size)) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, 2 * Math.PI);
      ctx.moveTo(x - size / 2, y); ctx.lineTo(x + size / 2, y);
      ctx.moveTo(x, y - size / 2); ctx.lineTo(x, y + size / 2);
      ctx.stroke();
    }
    // Name neben der Linie Erde–Mond, auf der der Schwerpunkt liegt. Er läuft von der Linie weg und, wo sie
    // flach liegt, zum Mond hin, damit er nicht auf der nahen Erde steht. lean: wohin er läuft (−1 nach links,
    // +1 nach rechts); dazwischen verschiebt er sich stetig.
    // Bei kleinem Maßstab (Kamera über dem Mond) liegt der Schwerpunkt so dicht an der Erde, dass für den
    // Namen kein Platz ist; dann steht nur die Marke.
    const room = Math.hypot(frame.earth.x, frame.earth.y) * this._camera.scale;      // Pixel bis zur Erdmitte
    const visible = Math.max(0, Math.min(1, (room - this.view.barycentreLabelFrom) / 15));
    if (visible === 0) return;
    ctx.font = this.font;
    const distance = size / 2 + 12, width = ctx.measureText(this.texts.barycentre).width;
    const toMoon = Math.cos(frame.orbit.angle - this._camera.angle), lean = nx + 0.9 * toMoon * (1 - Math.abs(nx));
    const start = 0.5 - 0.5 * Math.max(-1, Math.min(1, 2 * lean));           // Anteil des Textes links vom Ankerpunkt
    ctx.globalAlpha = visible;
    this._label(ctx, this.texts.barycentre, x + nx * distance - start * width, y + ny * distance, 'left', ExoKit.colors.text);
    ctx.globalAlpha = 1;
  }

  // Text, der ganz in der Szene bleibt: Ragte er über den Rand, wird er hereingeschoben.
  _label(ctx, text, x, y, align, color) {
    ctx.font = this.font;
    const v = this.view, area = v.scene, width = ctx.measureText(text).width, margin = 6, half = 9;      // half: halbe Zeilenhöhe
    const left = align === 'left' ? x : align === 'right' ? x - width : x - width / 2;
    // Unten links liegen die Knöpfe zum Anhalten und für das Vollbild, unten rechts die der Kamera: Dort
    // beginnt der Text erst hinter ihnen und endet schon vor ihnen.
    const first = area.left + (y > area.bottom - v.cornerButtons.height ? v.cornerButtons.width : margin);
    const last = area.right - (y > area.bottom - v.cameraButtons.height ? v.cameraButtons.width : margin);
    const shift = Math.max(first - left, 0) + Math.min(last - (left + width), 0);
    const inside = Math.max(area.top + margin + half, Math.min(area.bottom - margin - half, y));
    ExoKit.draw.text(ctx, this.font, text, x + shift, inside, align, color);
  }

  // Der Mond, immer mit derselben Seite zur Erde (gebundene Rotation: das Bild dreht sich mit dem Umlauf),
  // und der Pfeil der Kraft in Bahnrichtung. Liegt der Mond
  // außerhalb des Bildes, zeigt stattdessen ein Pfeil am Bildrand in seine Richtung.
  _moon(ctx, frame) {
    const v = this.view, { model, earth } = frame, moonAngle = frame.orbit.angle - this._camera.angle;
    const mx = this._sx(model.moon.x, model.moon.y), my = this._sy(model.moon.x, model.moon.y);
    const size = 2 * v.moonRadius * this._camera.scale;
    const area = v.scene;
    this._moonVisible = mx > area.left - size / 2 && mx < area.right + size / 2 && my > area.top - size / 2 && my < area.bottom + size / 2;
    if (!this._moonVisible) {
      this._pointer(ctx, frame, this._sx(earth.x, earth.y), this._sy(earth.x, earth.y), mx, my);
      return;
    }
    if (!this.sprites.drawCentered(ctx, 'moon', mx, my, size, -moonAngle)) {
      ctx.fillStyle = '#bbb';
      ctx.beginPath();
      ctx.arc(mx, my, size / 2, 0, 2 * Math.PI);
      ctx.fill();
    }
    const length = Math.max(-90, Math.min(90, frame.force * v.forceScale));
    if (Math.abs(length) < 6) return;
    // Bahnrichtung: quer zur Linie Erde–Mond, gegen den Uhrzeigersinn
    const tx = -Math.sin(moonAngle), ty = -Math.cos(moonAngle);
    ExoKit.draw.arrow(ctx, mx, my, mx + tx * length, my + ty * length, ExoKit.colors.primary, 3, 11);
  }

  // Pfeil am Bildrand, von (fromX, fromY) aus in Richtung des Ziels außerhalb des Bildes
  _pointer(ctx, frame, fromX, fromY, toX, toY) {
    const area = this.view.scene, margin = 22, length = 44;
    const dx = toX - fromX, dy = toY - fromY, distance = Math.hypot(dx, dy), ux = dx / distance, uy = dy / distance;
    // so weit in Zielrichtung, bis der Rand der Szene erreicht ist
    const reachX = ux > 0 ? (area.right - margin - fromX) / ux : ux < 0 ? (area.left + margin - fromX) / ux : Infinity;
    const reachY = uy > 0 ? (area.bottom - margin - fromY) / uy : uy < 0 ? (area.top + margin - fromY) / uy : Infinity;
    const reach = Math.min(reachX, reachY), tipX = fromX + ux * reach, tipY = fromY + uy * reach;
    ExoKit.draw.arrow(ctx, tipX - ux * length, tipY - uy * length, tipX, tipY, ExoKit.colors.text, 3, 12);
    // Beschriftung auf der anderen Seite der Linie als der Name des Schwerpunkts
    const [nx, ny] = this._beside(frame), midX = tipX - ux * length / 2 - nx * 16, midY = tipY - uy * length / 2 - ny * 16;
    this._label(ctx, this.texts.toMoon, midX, midY, nx > 0.35 ? 'right' : nx < -0.35 ? 'left' : 'center', ExoKit.colors.text);
  }

  // Bogenpfeil an der Erde, eine Vierteldrehung hinter dem Mond: Richtung und Länge des Drehmoments
  _torque(ctx, frame) {
    const v = this.view, { earth } = frame, ex = this._sx(earth.x, earth.y), ey = this._sy(earth.x, earth.y);
    const moonAngle = frame.orbit.angle - this._camera.angle;
    const sweep = Math.max(-1.1, Math.min(1.1, frame.torque * v.torqueScale));
    if (Math.abs(sweep) < 0.08) return;
    const radius = 1.2 * this._camera.scale, from = moonAngle - Math.PI / 2 - sweep / 2, to = from + sweep;
    ctx.strokeStyle = ExoKit.colors.primary;
    ctx.fillStyle = ExoKit.colors.primary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey, radius, -from, -to, sweep > 0);
    ctx.stroke();
    const direction = Math.sign(sweep);
    ExoKit.draw.arrowHead(ctx, ex + radius * Math.cos(to), ey - radius * Math.sin(to),
      Math.atan2(-direction * Math.cos(to), -direction * Math.sin(to)), 11);
  }

  // Beschriftungen stehen außen an ihrem Gegenstand und laufen von der Erde weg, damit sie sich nicht
  // in die Quere kommen: Flutberg am mondfernen Ende seiner Achse, Drehmoment an seinem Bogenpfeil,
  // die Kraft auf den Mond jenseits des Mondes.
  _labels(ctx, frame) {
    const v = this.view, t = this.texts, { earth, model } = frame, scale = this._camera.scale;
    const moonAngle = frame.orbit.angle - this._camera.angle;
    const ex = this._sx(earth.x, earth.y), ey = this._sy(earth.x, earth.y);
    const mx = this._sx(model.moon.x, model.moon.y), my = this._sy(model.moon.x, model.moon.y);
    // Text beim Winkel angle (von der Erde aus), im Abstand distance von der Erdmitte
    const outward = (label, angle, distance, color) => {
      const cos = Math.cos(angle), sin = Math.sin(angle);
      this._label(ctx, label, ex + distance * cos, ey - distance * sin - 12 * sin,
        cos > 0.35 ? 'left' : cos < -0.35 ? 'right' : 'center', color);
    };

    const bulge = Math.abs(frame.lead) < v.alignedBelow ? t.bulgeAligned : frame.lead > 0 ? t.bulgeAhead : t.bulgeBehind;
    outward(bulge, moonAngle + frame.lead + Math.PI, 1.42 * scale + 10, ExoKit.colors.secondary);

    if (Math.abs(frame.torque * v.torqueScale) >= 0.08) {
      const label = frame.torque * Math.sign(earth.spin || 1) < 0 ? t.earthSlower : t.earthFaster;
      outward(label, moonAngle - Math.PI / 2, 1.2 * scale + 16, ExoKit.colors.primary);
    }

    // Am Mond: die Kraft, solange ihr Pfeil gezeichnet ist, sonst sein Name
    if (!this._moonVisible) return;
    const beyond = Math.hypot(mx - ex, my - ey) + v.moonRadius * scale + 12;
    if (Math.abs(frame.force * v.forceScale) >= 6) {
      outward(frame.force > 0 ? t.moonForward : t.moonBackward, moonAngle, beyond, ExoKit.colors.primary);
    } else {
      outward(t.moon, moonAngle, beyond, ExoKit.colors.text);
    }
  }
}

TF.SceneView = SceneView;
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
