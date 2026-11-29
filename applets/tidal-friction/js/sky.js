// Der Sternenhimmel hinter der Szene. An ihm ist zu sehen, ob und wie schnell sich die Kamera dreht. Die
// Sterne stehen fest am Himmel und unendlich fern: Fährt die Kamera zu einem anderen Standort oder ändert
// sie den Maßstab, bleiben sie, wo sie sind; dreht sie sich, laufen sie um die Bildmitte. Bei ruhender
// Kamera sind sie Punkte, bei drehender ziehen sie Strichspuren wie auf einer lang belichteten Aufnahme.
(function (TF) {
'use strict';

// Zufallszahlen in [0, 1) mit festem Anfang (mulberry32), damit der Himmel jedes Mal derselbe ist
function seeded(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Sky {
  // view: TF.config.view
  constructor(view) {
    this.view = view;
    const s = view.sky, random = seeded(s.seed);
    // Die Scheibe der Sterne reicht bis in die fernste Ecke der Szene, damit beim Drehen keine Lücke entsteht.
    const reach = Math.hypot(Math.max(view.centreX - view.scene.left, view.scene.right - view.centreX),
      Math.max(view.centreY - view.scene.top, view.scene.bottom - view.centreY));
    this.stars = [];
    for (let i = 0; i < s.count; i++) {
      const faint = random();                 // viele schwache, wenige helle Sterne
      this.stars.push({
        distance: reach * Math.sqrt(random()),                // Abstand von der Bildmitte in Pixeln
        direction: 2 * Math.PI * random(),                    // Richtung am Himmel
        radius: s.minRadius + (s.maxRadius - s.minRadius) * faint * faint,
        alpha: s.minAlpha + (s.maxAlpha - s.minAlpha) * faint * faint,
      });
    }
  }

  // angle: Drehwinkel der Kamera; rate: ihre Drehrate in Bogenmaß je Sekunde Bildschirmzeit
  draw(ctx, angle, rate) {
    const v = this.view, s = v.sky, pieces = 3;
    const sweep = Math.max(-s.longestTrail, Math.min(s.longestTrail, rate * s.exposure));
    ctx.fillStyle = s.color;
    ctx.strokeStyle = s.color;
    ctx.lineCap = 'butt';
    for (const star of this.stars) {
      // Dreht sich die Kamera nach links, laufen die Sterne im Bild nach rechts herum.
      const head = angle - star.direction;
      if (Math.abs(sweep) * star.distance > 1.5) {
        // Strichspur: vom Ort vor der Belichtungszeit bis zum jetzigen, zum Ende hin heller
        ctx.lineWidth = 2 * star.radius;
        for (let k = 0; k < pieces; k++) {
          ctx.globalAlpha = star.alpha * (k + 1) / pieces;
          ctx.beginPath();
          ctx.arc(v.centreX, v.centreY, star.distance, head - sweep * (1 - k / pieces), head - sweep * (1 - (k + 1) / pieces), sweep < 0);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = star.alpha;
      ctx.beginPath();
      ctx.arc(v.centreX + star.distance * Math.cos(head), v.centreY + star.distance * Math.sin(head), star.radius, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

TF.Sky = Sky;
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
