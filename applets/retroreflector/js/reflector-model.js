// Das Modell: ein Teleskop, das bei x = 0 ein Bündel paralleler Strahlen nach rechts sendet, und ein Reflektor
// im Abstand distance, der um seinen Drehpunkt geneigt werden kann. Zwei Arten von Reflektor:
//   'flat'    ein ebener Spiegel, bei Neigung 0 senkrecht zum Bündel; er dreht sich um seine Mitte
//   'corner'  zwei Spiegelflächen im rechten Winkel, die Öffnung zum Teleskop hin (Schnitt durch ein Tripelprisma);
//             er dreht sich um seinen Scheitel. Der liegt so weit hinter distance, dass die Mitte des Prismas bei
//             Neigung 0 genau im Abstand distance steht, auf der Höhe des ebenen Spiegels.
// Was beim Teleskop wieder ankommt, ergibt sich allein aus der Strahlverfolgung (optics.js).
(function (RR) {
'use strict';

class ReflectorModel {
  // settings: RR.config.model
  constructor(settings) {
    this.settings = settings;
  }

  // Wo der Drehpunkt des Reflektors liegt: sein Abstand x vom Teleskop (y ist 0)
  pivot(kind) {
    return this.settings.distance + (kind === 'corner' ? this.settings.faceLength / Math.SQRT2 / 2 : 0);
  }

  // Die Spiegelstrecken des Reflektors bei der Neigung tilt (positiv: gegen den Uhrzeigersinn, y nach oben)
  mirrors(kind, tilt) {
    const s = this.settings, px = this.pivot(kind), cos = Math.cos(tilt), sin = Math.sin(tilt);
    // dreht den Punkt (x, y) um den Drehpunkt (px, 0)
    const turned = (x, y) => [px + x * cos - y * sin, x * sin + y * cos];
    if (kind === 'flat') {
      const [ax, ay] = turned(0, -s.mirrorWidth / 2), [bx, by] = turned(0, s.mirrorWidth / 2);
      return [{ ax, ay, bx, by }];
    }
    // Scheitel im Drehpunkt, die Flächen laufen von dort schräg zum Teleskop zurück
    const reach = s.faceLength / Math.SQRT2, [ax, ay] = turned(0, 0);
    const [ux, uy] = turned(-reach, reach), [lx, ly] = turned(-reach, -reach);
    return [{ ax, ay, bx: ux, by: uy }, { ax, ay, bx: lx, by: ly }];
  }

  // Wege von count Strahlen, gleichmäßig über das Bündel verteilt. Sie liegen um ein Viertel ihres Abstands
  // aus der Mitte gerückt: So trifft keiner genau den Scheitel des Retroreflektors, und die zurückkommenden
  // Strahlen (an der Achse gespiegelt) laufen zwischen den ausgesandten statt auf ihnen.
  // box = { left, right, half }: Dort enden Strahlen, die das Teleskop verfehlen (x von left bis right, y von
  // −half bis +half). Liefert je Strahl { points: [[x, y], …], returned, bounces }.
  rays(kind, tilt, count, box) {
    const s = this.settings, mirrors = this.mirrors(kind, tilt), rays = [];
    for (let i = 0; i < count; i++) {
      const y = s.beamWidth * ((i + 0.25) / count - 0.5);
      const path = RR.Optics.trace(0, y, 1, 0, mirrors, s.maxBounces);
      const [x, endY] = path.points[path.points.length - 1];
      // Läuft der Strahl nach links, erreicht er die Ebene des Teleskops auf der Höhe home.
      const home = path.dx < 0 ? endY + path.dy * (0 - x) / path.dx : null;
      const returned = path.bounces > 0 && home !== null && Math.abs(home) <= s.receiverRadius;
      if (returned) path.points.push([0, home]);
      else if (box) path.points.push(ReflectorModel._exit(x, endY, path.dx, path.dy, box));
      rays.push({ points: path.points, returned, bounces: path.bounces });
    }
    return rays;
  }

  // Anteil des gesendeten Lichts, der wieder beim Teleskop ankommt (0 … 1)
  share(kind, tilt) {
    const rays = this.rays(kind, tilt, this.settings.rays, null);
    return rays.filter(ray => ray.returned).length / rays.length;
  }

  // Wo ein Strahl ab (x, y) in Richtung (dx, dy) den Rand von box erreicht
  static _exit(x, y, dx, dy, box) {
    let reach = Infinity;
    if (dx > 0) reach = Math.min(reach, (box.right - x) / dx);
    if (dx < 0) reach = Math.min(reach, (box.left - x) / dx);
    if (dy > 0) reach = Math.min(reach, (box.half - y) / dy);
    if (dy < 0) reach = Math.min(reach, (-box.half - y) / dy);
    reach = Math.max(0, reach);
    return [x + reach * dx, y + reach * dy];
  }
}

RR.ReflectorModel = ReflectorModel;
})(globalThis.Retroreflector = globalThis.Retroreflector || {});
