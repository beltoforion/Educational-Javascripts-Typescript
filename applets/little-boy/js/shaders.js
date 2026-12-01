// Die Programme der Grafikkarte (GLSL ES 3.00).
//
// Drei Arten, Punkte zu setzen (ein Netz mit Modellmatrix; viele Kugeln; viele Zylinder zwischen zwei Punkten),
// und eine gemeinsame Beleuchtung. Die Beleuchtung bildet den Standard-Shader von Unity nach, mit dem das
// Original gezeichnet ist: nichtmetallisch, Glätte 0,5, gerechnet im Gamma-Farbraum; durchsichtige Körper sind
// „vormultipliziert“: Ihre Eigenfarbe wird mit der Deckkraft geschwächt, der Glanz bleibt voll.
(function (LB) {
'use strict';

const HEAD = '#version 300 es\nprecision highp float;\n';

const VARYINGS = `
out vec3 vWorld;      // Ort in Weltkoordinaten
out vec3 vNormal;
out vec3 vColor;
uniform mat4 uViewProjection;
`;

// Ein Netz mit Modellmatrix
const meshVertex = HEAD + VARYINGS + `
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel;
uniform mat3 uNormal;
uniform vec3 uColor;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz;
  vNormal = uNormal * aNormal;
  vColor = uColor;
  gl_Position = uViewProjection * world;
}`;

// Viele gleich große Kugeln: je Kugel Mitte und Sichtbarkeit (1 oder 0)
const sphereVertex = HEAD + VARYINGS + `
layout(location = 0) in vec3 aPosition;
layout(location = 2) in vec4 iSphere;
uniform float uRadius;
uniform vec3 uColor;
void main() {
  vec3 world = iSphere.xyz + uRadius * aPosition;
  vWorld = world;
  vNormal = aPosition;
  vColor = uColor;
  gl_Position = iSphere.w > 0.5 ? uViewProjection * vec4(world, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);     // unsichtbare aus dem Bild
}`;

// Viele Zylinder (die Neutronenspuren): je Zylinder Anfang, Ende, Radius, Farbe und Stärke. Das Netz ist ein
// Zylinder mit Radius 1 um die y-Achse von −1 bis 1. Sehr dünne Zylinder werden auf eine Mindestbreite im Bild
// gebracht (uPixel: Radius in Welteinheiten, der in der Tiefe 1 der halben Mindestbreite entspricht); mit
// sinkender Stärke werden sie dünner, bis sie verschwinden.
const cylinderVertex = HEAD + VARYINGS + `
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 iFrom;
layout(location = 3) in vec3 iTo;
layout(location = 4) in float iRadius;
layout(location = 5) in vec3 iColor;
layout(location = 6) in float iStrength;
uniform vec3 uCamera;
uniform vec3 uForward;
uniform float uPixel;
void main() {
  vec3 axis = iTo - iFrom;
  float len = length(axis);
  vec3 u = axis / max(len, 1e-6);
  vec3 v = normalize(cross(u, abs(u.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 w = cross(v, u);
  vec3 onAxis = 0.5 * (iFrom + iTo) + u * (0.5 * len * aPosition.y);
  float radius = iStrength * max(iRadius, uPixel * max(dot(onAxis - uCamera, uForward), 0.0));
  vec3 world = onAxis + radius * (v * aPosition.x + w * aPosition.z);
  vWorld = world;
  vNormal = v * aNormal.x + u * aNormal.y + w * aNormal.z;
  vColor = iColor;
  gl_Position = uViewProjection * vec4(world, 1.0);
}`;

const fragment = HEAD + `
in vec3 vWorld;
in vec3 vNormal;
in vec3 vColor;
uniform vec3 uCamera;
uniform vec3 uLightDirection[2];      // zum Licht hin
uniform vec3 uLightColor[2];
uniform float uAlpha;                 // Deckkraft; 1 = undurchsichtig
uniform float uEmission;              // Anteil der Farbe, der unabhängig vom Licht leuchtet (Neutronenspuren)
out vec4 fragColor;

const float PI = 3.14159265;
const float SPECULAR = 0.220916301;                // Spiegelanteil nichtmetallischer Stoffe im Gamma-Farbraum
const float ONE_MINUS_REFLECTIVITY = 0.779083699;
const float SMOOTHNESS = 0.5;
const float PERCEPTUAL_ROUGHNESS = 1.0 - SMOOTHNESS;
const float ROUGHNESS = PERCEPTUAL_ROUGHNESS * PERCEPTUAL_ROUGHNESS;

float pow5(float x) { float x2 = x * x; return x2 * x2 * x; }

// Anteil eines Richtungslichts: Streuung nach Disney, Glanz nach GGX (BRDF1 des Unity-Standard-Shaders)
vec3 direct(vec3 n, vec3 v, float nv, vec3 l, vec3 lightColor, vec3 diffuse) {
  vec3 h = normalize(l + v);
  float nl = clamp(dot(n, l), 0.0, 1.0), nh = clamp(dot(n, h), 0.0, 1.0), lh = clamp(dot(l, h), 0.0, 1.0);
  float fd90 = 0.5 + 2.0 * lh * lh * PERCEPTUAL_ROUGHNESS;
  float scatter = (1.0 + (fd90 - 1.0) * pow5(1.0 - nl)) * (1.0 + (fd90 - 1.0) * pow5(1.0 - nv)) * nl;
  float visibility = 0.5 / (nl * (nv * (1.0 - ROUGHNESS) + ROUGHNESS) + nv * (nl * (1.0 - ROUGHNESS) + ROUGHNESS) + 1e-5);
  float a2 = ROUGHNESS * ROUGHNESS, d = (nh * a2 - nh) * nh + 1.0;
  float distribution = a2 / (PI * (d * d + 1e-7));
  float gloss = sqrt(max(1e-4, visibility * distribution * PI)) * nl;          // Wurzel: Gamma-Farbraum
  float fresnel = SPECULAR + (1.0 - SPECULAR) * pow5(1.0 - lh);
  return lightColor * (diffuse * scatter + gloss * fresnel);
}

void main() {
  vec3 n = normalize(vNormal), v = normalize(uCamera - vWorld);
  float nv = abs(dot(n, v));
  vec3 diffuse = vColor * ONE_MINUS_REFLECTIVITY * uAlpha;

  // Nur die beiden Richtungslichter; Himmelslicht und Spiegelung des Himmels fehlen im Original.
  vec3 color = direct(n, v, nv, uLightDirection[0], uLightColor[0], diffuse);
  color += direct(n, v, nv, uLightDirection[1], uLightColor[1], diffuse);
  color += uEmission * vColor;

  float alpha = uAlpha < 1.0 ? 1.0 - ONE_MINUS_REFLECTIVITY + uAlpha * ONE_MINUS_REFLECTIVITY : 1.0;
  fragColor = vec4(color, alpha);
}`;

// Kopiert das fertige Bild aus der Zwischenfläche auf die Zeichenfläche: ein Dreieck über das ganze Bild.
const copyVertex = HEAD + `
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

const copyFragment = HEAD + `
uniform sampler2D uImage;
out vec4 fragColor;
void main() {
  fragColor = vec4(clamp(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 0.0, 1.0), 1.0);
}`;

LB.shaders = Object.freeze({ meshVertex, sphereVertex, cylinderVertex, fragment, copyVertex, copyFragment });
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
