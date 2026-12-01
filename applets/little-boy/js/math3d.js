// 4 × 4-Matrizen für die Zeichnung, spaltenweise als Float32Array (so erwartet sie WebGL).
// Linkshändig wie Unity: Im Sichtraum zeigt x nach rechts, y nach oben und z in Blickrichtung.
// Drehungen kommen als 3 × 3-Matrizen aus geometry.js (zeilenweise, neun Zahlen).
(function (LB) {
'use strict';

// Zentralprojektion: senkrechter Bildwinkel in Grad, Seitenverhältnis, nahe und ferne Schnittebene
function perspectiveLH(fovYDeg, aspect, near, far) {
  const f = 1 / Math.tan(fovYDeg * Math.PI / 360), m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (far - near);
  m[11] = 1;
  m[14] = -2 * far * near / (far - near);
  return m;
}

// Sichtmatrix einer Kamera am Ort position mit der Drehung rotation
function viewFromPose(position, rotation) {
  const m = new Float32Array(16);
  for (let axis = 0; axis < 3; axis++) {                     // Zeile axis: die Kameraachse in Weltkoordinaten
    const x = rotation[axis], y = rotation[3 + axis], z = rotation[6 + axis];
    m[axis] = x; m[4 + axis] = y; m[8 + axis] = z;
    m[12 + axis] = -(x * position[0] + y * position[1] + z * position[2]);
  }
  m[15] = 1;
  return m;
}

// Modellmatrix: erst skalieren, dann drehen, dann verschieben
function model(rotation, scale, translation) {
  const m = new Float32Array(16);
  for (let column = 0; column < 3; column++) for (let row = 0; row < 3; row++) {
    m[4 * column + row] = rotation[3 * row + column] * scale[column];
  }
  m[12] = translation[0]; m[13] = translation[1]; m[14] = translation[2]; m[15] = 1;
  return m;
}

// Matrix für die Normalen zu model (3 × 3, spaltenweise): drehen, Maßstäbe umgekehrt
function normalMatrix(rotation, scale) {
  const m = new Float32Array(9);
  for (let column = 0; column < 3; column++) for (let row = 0; row < 3; row++) {
    m[3 * column + row] = rotation[3 * row + column] / scale[column];
  }
  return m;
}

// a · b: erst b anwenden, dann a
function multiply(a, b) {
  const m = new Float32Array(16);
  for (let column = 0; column < 4; column++) for (let row = 0; row < 4; row++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += a[4 * k + row] * b[4 * column + k];
    m[4 * column + row] = sum;
  }
  return m;
}

function apply(m, p) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
    m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15],
  ];
}

// Punkt durch eine Matrix ohne Perspektive (Modell, Sicht)
function transform(m, p) {
  return apply(m, p).slice(0, 3);
}

// Punkt durch eine Matrix mit Perspektive: normierte Bildkoordinaten, je −1 … 1
function project(m, p) {
  const [x, y, z, w] = apply(m, p);
  return [x / w, y / w, z / w];
}

const IDENTITY3 = Object.freeze([1, 0, 0, 0, 1, 0, 0, 0, 1]);

LB.math3d = Object.freeze({ perspectiveLH, viewFromPose, model, normalMatrix, multiply, transform, project, IDENTITY3 });
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
