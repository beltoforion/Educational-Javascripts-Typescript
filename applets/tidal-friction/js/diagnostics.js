// Messgrößen aus dem Zustand der Rechnung: Was die Zeichnung und das Diagramm zeigen, wird hier aus Orten
// und Geschwindigkeiten der Punkte abgelesen. Winkel in Bogenmaß, gegen den Uhrzeigersinn positiv
// (mathematisch, y nach oben).
(function (TF) {
'use strict';

// Winkel in den Bereich −range/2 … +range/2
const wrap = (angle, range) => angle - range * Math.round(angle / range);

const Diagnostics = {
  // Die Erde als Ganzes: Schwerpunkt (x, y), seine Geschwindigkeit (vx, vy), Trägheitsmoment und
  // Drehrate um den Schwerpunkt (Eigendrehimpuls durch Trägheitsmoment).
  earth(model) {
    const { x, y, vx, vy, mass, count } = model;
    let cx = 0, cy = 0, cvx = 0, cvy = 0;
    for (let i = 0; i < count; i++) {
      cx += mass[i] * x[i]; cy += mass[i] * y[i]; cvx += mass[i] * vx[i]; cvy += mass[i] * vy[i];
    }
    let momentum = 0, inertia = 0;
    for (let i = 0; i < count; i++) {
      const rx = x[i] - cx, ry = y[i] - cy;
      momentum += mass[i] * (rx * (vy[i] - cvy) - ry * (vx[i] - cvx));
      inertia += mass[i] * (rx * rx + ry * ry);
    }
    return { x: cx, y: cy, vx: cvx, vy: cvy, inertia, spin: momentum / inertia };
  },

  // Der Mond von der Erde aus: Abstand, Richtung (angle), Umlaufrate.
  orbit(model, earth) {
    const m = model.moon, rx = m.x - earth.x, ry = m.y - earth.y;
    const distance = Math.hypot(rx, ry);
    return { distance, angle: Math.atan2(ry, rx),
      rate: (rx * (m.vy - earth.vy) - ry * (m.vx - earth.vx)) / (distance * distance) };
  },

  // Der Flutberg: Richtung seiner langen Achse (axis), wie weit sie der Richtung zum Mond vorauseilt
  // (lead; negativ: sie hängt nach) und wie stark die Erde gestreckt ist (stretch: lange Achse durch kurze
  // Achse minus 1). Abgelesen an der Streckung des Netzes gegenüber seiner Ruheform (pose), damit die
  // zufällige Unregelmäßigkeit des Netzes selbst nicht mitzählt.
  bulge(orbit, pose) {
    const [d11, d12] = pose.stretch;
    const lead = wrap(pose.angle + 0.5 * Math.atan2(d12, d11) - orbit.angle, Math.PI);
    return { axis: orbit.angle + lead, lead, stretch: 2 * Math.hypot(d11, d12) / pose.scale };
  },

  // Wie der Mond an der Erde dreht und die Erde am Mond zieht: Drehmoment des Mondes auf die Erde um ihren
  // Schwerpunkt (negativ: bremst eine Drehung gegen den Uhrzeigersinn) und der Anteil der Kraft auf den
  // Mond in Richtung seiner Bahnbewegung (positiv: schiebt ihn an).
  coupling(model, earth, orbit) {
    const { x, y, mass, count, moon } = model, eps2 = model.settings.softening ** 2;
    let torque = 0, fx = 0, fy = 0;
    for (let i = 0; i < count; i++) {
      const dx = moon.x - x[i], dy = moon.y - y[i], r2 = dx * dx + dy * dy + eps2;
      const g = moon.mass * mass[i] / (r2 * Math.sqrt(r2));
      torque += (x[i] - earth.x) * g * dy - (y[i] - earth.y) * g * dx;
      fx -= g * dx; fy -= g * dy;
    }
    return { torque, alongOrbit: -fx * Math.sin(orbit.angle) + fy * Math.cos(orbit.angle) };
  },

  // Energien: Drehung der Erde (als starrer Körper), Bahn von Erde und Mond umeinander (Bewegung der
  // beiden Schwerpunkte plus Lageenergie der Anziehung), Spannung der Federn samt innerer Bewegung, und
  // die bisher entstandene Wärme. Ihre Summe (total) bleibt erhalten.
  energy(model, earth) {
    const { x, y, vx, vy, mass, count, moon } = model, eps2 = model.settings.softening ** 2;
    const { springs, rest } = model.mesh;
    let kinetic = 0, potential = 0, elastic = 0;
    for (let i = 0; i < count; i++) {
      kinetic += 0.5 * mass[i] * (vx[i] * vx[i] + vy[i] * vy[i]);
      potential -= moon.mass * mass[i] / Math.sqrt((moon.x - x[i]) ** 2 + (moon.y - y[i]) ** 2 + eps2);
    }
    for (let s = 0; s < rest.length; s++) {
      const a = springs[2 * s], b = springs[2 * s + 1];
      elastic += 0.5 * model.settings.stiffness * (Math.hypot(x[b] - x[a], y[b] - y[a]) - rest[s]) ** 2;
    }
    const rotation = 0.5 * earth.inertia * earth.spin * earth.spin;
    const centre = 0.5 * (earth.vx * earth.vx + earth.vy * earth.vy);          // Erdmasse = 1
    const moonKinetic = 0.5 * moon.mass * (moon.vx * moon.vx + moon.vy * moon.vy);
    const orbit = centre + moonKinetic + potential;
    const internal = kinetic - centre - rotation + elastic;
    return { rotation, orbit, internal, heat: model.heat, total: rotation + orbit + internal + model.heat };
  },

  // Impuls (x, y) und Drehimpuls um den Ursprung von Erde und Mond zusammen.
  momentum(model) {
    const { x, y, vx, vy, mass, count, moon } = model;
    let px = moon.mass * moon.vx, py = moon.mass * moon.vy, angular = moon.mass * (moon.x * moon.vy - moon.y * moon.vx);
    for (let i = 0; i < count; i++) {
      px += mass[i] * vx[i]; py += mass[i] * vy[i];
      angular += mass[i] * (x[i] * vy[i] - y[i] * vx[i]);
    }
    return { x: px, y: py, angular };
  },

  // Lage und Form des Netzes als Ganzes: die lineare Abbildung, die die Ruheform des Netzes (model.restX,
  // restY) der jetzigen Lage am nächsten bringt, zerlegt in Drehung (angle), gleichmäßige Dehnung (scale)
  // und Streckung zur Ellipse (stretch = [d11, d12], spurfreier Anteil in der Ruheform). matrix =
  // [a11, a12, a21, a22] ist die Abbildung selbst. Die Streckung ist der Flutberg; was die Abbildung nicht
  // erfasst, sind feinere Muster.
  pose(model, earth) {
    const { x, y, mass, count, restX, restY } = model;
    // Kleinste Quadrate: Abbildung = (Σ m · Ort ⊗ Ruheort) · (Σ m · Ruheort ⊗ Ruheort)⁻¹
    let xx = 0, xy = 0, yx = 0, yy = 0, cxx = 0, cxy = 0, cyy = 0;
    for (let i = 0; i < count; i++) {
      const rx = x[i] - earth.x, ry = y[i] - earth.y, m = mass[i], px = restX[i], py = restY[i];
      xx += m * rx * px; xy += m * rx * py; yx += m * ry * px; yy += m * ry * py;
      cxx += m * px * px; cxy += m * px * py; cyy += m * py * py;
    }
    const det = cxx * cyy - cxy * cxy;
    const a11 = (xx * cyy - xy * cxy) / det, a12 = (xy * cxx - xx * cxy) / det;
    const a21 = (yx * cyy - yy * cxy) / det, a22 = (yy * cxx - yx * cxy) / det;
    const angle = Math.atan2(a21 - a12, a11 + a22), cos = Math.cos(angle), sin = Math.sin(angle);
    const s11 = cos * a11 + sin * a21, s12 = cos * a12 + sin * a22, s22 = -sin * a12 + cos * a22;
    const scale = 0.5 * (s11 + s22);
    return { angle, scale, stretch: [0.5 * (s11 - s22), s12], matrix: [a11, a12, a21, a22] };
  },
};

TF.Diagnostics = Diagnostics;
TF.wrapAngle = wrap;
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
