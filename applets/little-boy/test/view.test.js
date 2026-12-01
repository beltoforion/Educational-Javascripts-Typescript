// Prüft die Rechnung hinter der Zeichnung: Matrizen, Grundkörper, Kamera und die Liste der gezeichneten Teile.
// Aufruf:  node --test applets/little-boy/test/view.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const name of ['config', 'geometry', 'atom-lattice', 'neutron-paths', 'initiators', 'atom-grid', 'simulation', 'math3d', 'meshes', 'orbit-camera', 'lighting', 'scene-view']) {
  require(`../js/${name}.js`);
}
const LB = globalThis.LittleBoy, M = LB.math3d, G = LB.geometry, cfg = LB.config;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what || ''} ${a} statt ${b} ± ${tol}`);
const nearAll = (v, expected, tol) => expected.forEach((e, i) => near(v[i], e, tol, `Stelle ${i}:`));
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];

// Alle Dreiecke eines Netzes zeigen mit ihrer Flächennormalen (b − a) × (c − a) zu den Punktnormalen
function facesOutward(mesh) {
  const P = mesh.positions, N = mesh.normals, I = mesh.indices;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]];
    const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    assert.ok(Math.hypot(...n) > 1e-9, `Dreieck ${t / 3} ist entartet`);
    assert.ok(n[0] * (N[a] + N[b] + N[c]) + n[1] * (N[a + 1] + N[b + 1] + N[c + 1]) + n[2] * (N[a + 2] + N[b + 2] + N[c + 2]) > 0, `Dreieck ${t / 3} zeigt nach innen`);
  }
}

test('Die Projektion bildet nah auf −1 und fern auf +1 ab, den Bildrand auf ±1', () => {
  const p = M.perspectiveLH(56, 16 / 9, 0.3, 1000), tan = Math.tan(28 * Math.PI / 180);
  near(M.project(p, [0, 0, 0.3])[2], -1, 1e-6);
  near(M.project(p, [0, 0, 1000])[2], 1, 1e-6);
  nearAll(M.project(p, [10 * tan * 16 / 9, 10 * tan, 10]), [1, 1], 1e-6);
  nearAll(M.project(p, [-10 * tan * 16 / 9, -10 * tan, 10]), [-1, -1], 1e-6);
});

test('Die Sichtmatrix legt die Kamera in den Ursprung und ihre Blickrichtung auf +z', () => {
  const rotation = G.unityEuler(0, 90, 0);                              // blickt nach +x
  const view = M.viewFromPose([1, 2, 3], rotation);
  nearAll(M.transform(view, [6, 2, 3]), [0, 0, 5], 1e-6);              // 5 voraus
  nearAll(M.transform(view, [1, 3, 3]), [0, 1, 0], 1e-6);              // 1 darüber
  nearAll(M.transform(view, [1, 2, 2]), [1, 0, 0], 1e-6);              // rechts der Kamera liegt −z
});

test('Matrizen werden von rechts nach links angewandt', () => {
  const view = M.viewFromPose([0, 0, -4], IDENTITY), p = M.perspectiveLH(90, 1, 1, 100);
  nearAll(M.project(M.multiply(p, view), [2, 0, 0]), [0.5, 0], 1e-6);
});

test('Die Modellmatrix eines Zylinders der Szene legt seine Achse entlang z', () => {
  const model = M.model(G.quatToMatrix(0.5, 0.5, 0.5, 0.5), [2, 8, 2], [1, 1, 1]);
  nearAll(M.transform(model, [0, 1, 0]), [1, 1, 9], 1e-6);             // Deckel: Achse y → z, halbe Länge 8
  nearAll(M.transform(model, [1, 0, 0]), [1, 3, 1], 1e-6);             // Mantel: x → y, Radius 2
  // Normalen brauchen die Umkehrung der Maßstäbe
  const normal = M.normalMatrix(G.quatToMatrix(0.5, 0.5, 0.5, 0.5), [2, 8, 2]);
  nearAll([normal[0] * 0 + normal[3] * 1 + normal[6] * 0, normal[1] * 0 + normal[4] * 1 + normal[7] * 0, normal[2] * 0 + normal[5] * 1 + normal[8] * 0], [0, 0, 1 / 8], 1e-6);
});

test('Der Zylinder hat Radius 1, reicht von −1 bis 1 und ist nach außen gerichtet', () => {
  const mesh = LB.meshes.cylinder(16);
  for (let i = 0; i < mesh.positions.length; i += 3) {
    assert.ok(Math.hypot(mesh.positions[i], mesh.positions[i + 2]) <= 1 + 1e-6);
    assert.ok(Math.abs(mesh.positions[i + 1]) <= 1 + 1e-6);
    near(Math.hypot(mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]), 1, 1e-6);
  }
  assert.equal(mesh.indices.length / 3, 4 * 16);                        // Mantel und zwei Deckel
  facesOutward(mesh);
});

test('Die Kugel hat Radius 1 und ist nach außen gerichtet', () => {
  const mesh = LB.meshes.sphere(8, 12);
  for (let i = 0; i < mesh.positions.length; i += 3) {
    near(Math.hypot(mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]), 1, 1e-6);
    nearAll([mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]], [mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]], 1e-6);
  }
  facesOutward(mesh);
});

test('Die Kamera startet in der Lage der Unity-Szene', () => {
  const camera = new LB.OrbitCamera(cfg.camera), pose = camera.pose();
  nearAll(pose.position, cfg.camera.position, 1e-9);
  nearAll(pose.rotation, G.quatToMatrix(...cfg.camera.rotation), 1e-9);
});

test('In der Startansicht liegt die Mitte des Kanonenrohrs nahe der Bildmitte', () => {
  const camera = new LB.OrbitCamera(cfg.camera), pose = camera.pose();
  const vp = M.multiply(M.perspectiveLH(cfg.camera.fov, 16 / 9, cfg.camera.near, cfg.camera.far), M.viewFromPose(pose.position, pose.rotation));
  const ndc = M.project(vp, cfg.camera.pivot);
  assert.ok(Math.abs(ndc[0]) < 0.35 && Math.abs(ndc[1]) < 0.35, String(ndc));
});

test('Drehen schwenkt die Kamera starr um die Rohrmitte: Abstand und Bildlage der Mitte bleiben', () => {
  const camera = new LB.OrbitCamera(cfg.camera), pivot = cfg.camera.pivot;
  const where = () => { const p = camera.pose(); return M.transform(M.viewFromPose(p.position, p.rotation), pivot); };
  const before = where();
  camera.turn(40, -15);
  nearAll(where(), before, 1e-5);                                       // die Matrizen rechnen in einfacher Genauigkeit
  const p = camera.pose();
  assert.ok(Math.hypot(p.position[0] - cfg.camera.position[0], p.position[2] - cfg.camera.position[2]) > 1, 'die Kamera hat sich bewegt');
  camera.reset();
  nearAll(camera.pose().position, cfg.camera.position, 1e-9);
});

test('Drehen ohne Weg ändert nichts', () => {
  const camera = new LB.OrbitCamera(cfg.camera);
  camera.turn(0, 0);
  nearAll(camera.pose().position, cfg.camera.position, 1e-12);
});

test('Die Kamera kippt nicht über die Senkrechte', () => {
  const camera = new LB.OrbitCamera(cfg.camera);
  const elevation = () => Math.asin(-camera.pose().rotation[5]) * 180 / Math.PI;     // Blick nach unten: positiv
  // Das Quaternion der Szene hat acht Stellen; die Kamera ist dadurch um ein Zehntausendstel Grad gerollt.
  camera.turn(0, 500);
  near(elevation(), cfg.camera.pitchLimit, 1e-3);
  camera.turn(0, -500);
  near(elevation(), -cfg.camera.pitchLimit, 1e-3);
});

test('Zoomen ändert nur den Abstand zur Rohrmitte, in Grenzen', () => {
  const camera = new LB.OrbitCamera(cfg.camera), pivot = cfg.camera.pivot;
  const distance = () => { const p = camera.pose().position; return Math.hypot(p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]); };
  const start = distance(), rotation = camera.pose().rotation;
  camera.zoom(0.5);
  near(distance(), 0.5 * start, 1e-9);
  nearAll(camera.pose().rotation, rotation, 1e-12);
  camera.zoom(0.001);
  near(distance(), cfg.camera.zoom.nearest * start, 1e-9);
  camera.zoom(1e6);
  near(distance(), cfg.camera.zoom.farthest * start, 1e-9);
});

test('In der Startansicht leuchten die Lichter wie in der Unity-Szene: von schräg oben und von vorn rechts', () => {
  const [first, second] = LB.lightDirections(cfg.lights, IDENTITY);        // Richtung zum Licht hin
  nearAll(first, [0.3214, 0.7660, -0.5567], 1e-3);                         // Euler (50°, −30°, 0°)
  nearAll(second, [0.5316, 0.2990, 0.7924], 1e-3);                         // Euler (17,4°, −146,1°, −143,1°)
});

test('Die Lichter schwenken mit der Kamera: Das Modell ist aus jeder Richtung gleich beleuchtet', () => {
  const camera = new LB.OrbitCamera(cfg.camera);
  const seen = () => {                                                     // Lichtrichtungen im Sichtraum der Kamera
    const pose = camera.pose(), view = M.viewFromPose([0, 0, 0], pose.rotation);
    return LB.lightDirections(cfg.lights, pose.swing).map(d => M.transform(view, d));
  };
  const before = seen();
  camera.turn(70, 20);
  seen().forEach((d, i) => nearAll(d, before[i], 1e-5));
});

test('Die Szene nennt alle Teile: Anschlag und Initiatoren, vier durchsichtige Körper, alle Atome', () => {
  const sim = new LB.Simulation(cfg, () => 0.5), view = new LB.SceneView(cfg, null);
  const frame = view.frame(sim, { casing: true, initiators: true });
  assert.equal(frame.opaque.length, 1 + 4);                             // Anschlag und vier Initiatoren
  assert.equal(frame.transparent.length, 4);                            // Rohr, Stab, zwei Zylinder; ohne Hüllendaten keine Hülle
  assert.equal(frame.sphereCount, sim.total);
  assert.ok(sim.total > 1000);
  assert.equal(view.frame(sim, { casing: true, initiators: false }).opaque.length, 1);
});

test('Die Atome des Projektils werden an ihrem Ort im Flug gezeichnet, zerfallene gar nicht', () => {
  let building = true, calls = 0;
  const sim = new LB.Simulation(cfg, () => (building ? 0.3 : (calls++ === 0 ? 1 : 0))), view = new LB.SceneView(cfg, null);
  building = false;
  sim.setDecaySteps(cfg.model.decay.steps); sim.setInitiators(false); sim.fire();
  sim.step(); sim.step();                                               // das erste Atom des Ziels sendet zwei Neutronen aus
  const frame = view.frame(sim, { casing: false, initiators: false });
  assert.equal(frame.spheres[3], 0, 'das zerfallende Atom ist unsichtbar');
  assert.equal(frame.spheres[7], 1);
  const first = 4 * sim.groups[0].count;                                // erstes Atom des Projektils
  near(frame.spheres[first + 2], sim.projectileZ + sim.groups[1].local[2], 1e-5);
});

test('Die Neutronenspuren reicht die Szene so weiter, wie sie kommen', () => {
  const sim = new LB.Simulation(cfg, () => 0.5), view = new LB.SceneView(cfg, null), data = new Float32Array(33);
  const frame = view.frame(sim, { casing: false, initiators: true }, { data, count: 3 });
  assert.equal(frame.trails, data);
  assert.equal(frame.trailCount, 3);
  assert.equal(view.frame(sim, { casing: false, initiators: true }).trailCount, 0);
});

test('Mit Hüllendaten kommt die Hülle dazu und lässt sich abschalten', () => {
  const casing = { positions: new Float32Array(9), normals: new Float32Array(9), indices: new Uint16Array(3) };
  const sim = new LB.Simulation(cfg, () => 0.5), view = new LB.SceneView(cfg, casing);
  assert.equal(view.frame(sim, { casing: true, initiators: true }).transparent.length, 5);
  assert.equal(view.frame(sim, { casing: false, initiators: true }).transparent.length, 4);
});

