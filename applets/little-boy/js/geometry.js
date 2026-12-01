// Drehungen in Unitys Schreibweise und die Treffertests der Rechnung.
// Drehmatrizen sind 3 × 3, zeilenweise als Feld von neun Zahlen; Punkte und Richtungen sind [x, y, z].
(function (LB) {
'use strict';

const DEGREE = Math.PI / 180;

// Drehung aus Eulerwinkeln in Grad wie Quaternion.Euler: erst um z, dann um x, dann um y.
function unityEuler(xDeg, yDeg, zDeg) {
  const cx = Math.cos(xDeg * DEGREE), sx = Math.sin(xDeg * DEGREE);
  const cy = Math.cos(yDeg * DEGREE), sy = Math.sin(yDeg * DEGREE);
  const cz = Math.cos(zDeg * DEGREE), sz = Math.sin(zDeg * DEGREE);
  return [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ];
}

// Drehung aus einem Einheitsquaternion (x, y, z, w)
function quatToMatrix(x, y, z, w) {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}

function rotate(m, v) {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

// Hintereinander: erst b, dann a
function multiply(a, b) {
  const out = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    out[3 * r + c] = a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c];
  }
  return out;
}

// Drehung um die Achse (Einheitsvektor) um den Winkel in Grad
function axisAngle(axis, degrees) {
  const [x, y, z] = axis, c = Math.cos(degrees * DEGREE), s = Math.sin(degrees * DEGREE), t = 1 - c;
  return [
    t * x * x + c, t * x * y - s * z, t * x * z + s * y,
    t * x * y + s * z, t * y * y + c, t * y * z - s * x,
    t * x * z - s * y, t * y * z + s * x, t * z * z + c,
  ];
}

// Kapsel gegen Kugel: Kommt die Strecke a–b der Kugelmitte c näher als reach (Summe der beiden Radien)?
function capsuleHitsSphere(ax, ay, az, bx, by, bz, cx, cy, cz, reach) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const wx = cx - ax, wy = cy - ay, wz = cz - az;
  const length2 = dx * dx + dy * dy + dz * dz;
  let t = length2 > 0 ? (wx * dx + wy * dy + wz * dz) / length2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = wx - t * dx, ey = wy - t * dy, ez = wz - t * dz;
  return ex * ex + ey * ey + ez * ez <= reach * reach;
}

// Achsparalleler Quader (Mitte, halbe Kantenlängen) gegen Kugel
function boxHitsSphere(center, half, sphere, radius) {
  let d2 = 0;
  for (let i = 0; i < 3; i++) {
    const d = Math.max(0, Math.abs(sphere[i] - center[i]) - half[i]);
    d2 += d * d;
  }
  return d2 <= radius * radius;
}

// Zwei achsparallele Quader
function boxHitsBox(centerA, halfA, centerB, halfB) {
  for (let i = 0; i < 3; i++) {
    if (Math.abs(centerA[i] - centerB[i]) > halfA[i] + halfB[i]) return false;
  }
  return true;
}

LB.geometry = Object.freeze({ unityEuler, quatToMatrix, rotate, multiply, axisAngle, capsuleHitsSphere, boxHitsSphere, boxHitsBox });
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
