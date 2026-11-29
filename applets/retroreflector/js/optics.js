// Strahlverfolgung an ebenen Spiegeln in der Ebene: Schnittpunkt eines Strahls mit einer Spiegelstrecke und
// das Reflexionsgesetz (Einfallswinkel = Ausfallswinkel). Kennt weder Teleskop noch Reflektor.
(function (RR) {
'use strict';

const NEAR = 1e-9;             // so weit muss ein Treffer vom Startpunkt entfernt sein (sonst träfe der Strahl
                               // gleich wieder den Spiegel, den er gerade verlässt)
const SAME_POINT = 1e-7;       // Treffer zweier Spiegel, die näher beieinander liegen, gelten als derselbe Punkt

const Optics = {
  // Wo der Strahl ab (ox, oy) in Richtung (dx, dy) die Spiegelstrecke mirror = { ax, ay, bx, by } trifft:
  // Entfernung in Einheiten der Richtungslänge, oder null, wenn er sie verfehlt.
  hit(ox, oy, dx, dy, mirror) {
    const ex = mirror.bx - mirror.ax, ey = mirror.by - mirror.ay;
    const det = ex * dy - dx * ey;
    if (Math.abs(det) < 1e-12) return null;                         // Strahl läuft parallel zum Spiegel
    const px = mirror.ax - ox, py = mirror.ay - oy;
    const distance = (ex * py - ey * px) / det, along = (dx * py - dy * px) / det;
    return distance > NEAR && along >= 0 && along <= 1 ? distance : null;
  },

  // Richtung nach der Spiegelung an mirror: Der Anteil senkrecht zum Spiegel kehrt sich um.
  reflect(dx, dy, mirror) {
    const ex = mirror.bx - mirror.ax, ey = mirror.by - mirror.ay, length = Math.hypot(ex, ey);
    const nx = -ey / length, ny = ex / length, across = dx * nx + dy * ny;
    return [dx - 2 * across * nx, dy - 2 * across * ny];
  },

  // Verfolgt einen Strahl über höchstens maxBounces Spiegelungen. Liefert { points, dx, dy, bounces }:
  // points sind Startpunkt und Auftreffpunkte, (dx, dy) ist die Richtung nach der letzten Spiegelung.
  // Trifft der Strahl genau die Kante, an der zwei Spiegel zusammenstoßen, wird er an beiden gespiegelt
  // (wie seine Nachbarn knapp daneben), nicht nur an einem.
  trace(ox, oy, dx, dy, mirrors, maxBounces) {
    const points = [[ox, oy]];
    let bounces = 0;
    while (bounces < maxBounces) {
      let nearest = null;
      const distances = mirrors.map(mirror => {
        const distance = Optics.hit(ox, oy, dx, dy, mirror);
        if (distance !== null && (nearest === null || distance < nearest)) nearest = distance;
        return distance;
      });
      if (nearest === null) break;
      ox += nearest * dx; oy += nearest * dy;
      mirrors.forEach((mirror, i) => {
        if (distances[i] === null || distances[i] - nearest > SAME_POINT) return;
        [dx, dy] = Optics.reflect(dx, dy, mirror);
        bounces++;
      });
      points.push([ox, oy]);
    }
    return { points, dx, dy, bounces };
  },
};

RR.Optics = Optics;
})(globalThis.Retroreflector = globalThis.Retroreflector || {});
