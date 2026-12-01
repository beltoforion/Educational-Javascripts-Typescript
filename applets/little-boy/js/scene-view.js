// Übersetzt den Stand der Rechnung in die Liste dessen, was der Renderer zeichnet.
//
//   const view = new LittleBoy.SceneView(LittleBoy.config, casing);       casing: Netz der Hülle oder null
//   const frame = view.frame(simulation, { casing: true, initiators: true }, { data, count });
//
// Das dritte Argument sind die Neutronenspuren aus PathTrails (trails.data und ihre Zahl).
//
// frame = {
//   opaque:      [{ mesh, model, normal, color }]                  Anschlag und Initiatoren
//   transparent: [{ mesh, model, normal, color, alpha, center }]   Rohr, Stab, die beiden Zylinder, die Hülle
//   spheres, sphereCount, sphereRadius, sphereColor                je Atom x, y, z und 1 (sichtbar) oder 0
//   trails, trailCount                                             je Spur Anfang, Ende, Radius, Farbe, Stärke
// }
// mesh ist 'cylinder' (Radius 1 um y, von −1 bis 1) oder 'casing'.
(function (LB) {
'use strict';

const SPHERE_FLOATS = 4;

class SceneView {
  constructor(config, casing) {
    const M = LB.math3d, a = config.assembly, mat = config.materials;
    this.config = config;
    // Alle Zylinder der Szene liegen mit ihrer Achse entlang z (Drehung der Szene: x → y, y → z, z → x)
    this.axisAlongZ = LB.geometry.quatToMatrix(0.5, 0.5, 0.5, 0.5);
    this.plug = this._cylinder(a.plug.position, a.plug.radius, a.plug.half, mat.plug);
    this.initiators = a.initiators.positions.map(p => this._cylinder(p, a.initiators.radius, a.initiators.half, mat.initiator));
    this.gunTube = this._cylinder(a.gunTube.position, a.gunTube.radius, a.gunTube.half, mat.gunTube);
    this.rod = this._cylinder(a.rod.position, a.rod.radius, a.rod.half, mat.gunTube);
    this.targetShell = this._cylinder(a.target.position, a.target.shellRadius, a.target.shellHalf, mat.shell);
    this.casing = casing ? {
      mesh: 'casing', model: M.model(M.IDENTITY3, [1, 1, 1], [0, 0, 0]), normal: M.normalMatrix(M.IDENTITY3, [1, 1, 1]),
      color: mat.casing.color, alpha: mat.casing.alpha, center: SceneView.centerOf(casing.positions),
    } : null;
    this.spheres = new Float32Array(0);
  }

  // Mitte des Hüllquaders eines Netzes; danach ordnet der Renderer die durchsichtigen Körper wie Unity
  static centerOf(positions) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i++) { lo[i % 3] = Math.min(lo[i % 3], positions[i]); hi[i % 3] = Math.max(hi[i % 3], positions[i]); }
    return lo.map((v, i) => (v + hi[i]) / 2);
  }

  frame(sim, options, glow) {
    const a = this.config.assembly, mat = this.config.materials;
    const projectileAt = [a.projectile.start[0], a.projectile.start[1], sim.projectileZ];
    const transparent = [
      this.gunTube, this.rod, this.targetShell,
      this._cylinder(projectileAt, a.projectile.shellRadius, a.projectile.shellHalf, mat.shell),
    ];
    if (this.casing && options.casing) transparent.push(this.casing);
    this._fillSpheres(sim);
    return {
      opaque: options.initiators ? [this.plug, ...this.initiators] : [this.plug],
      transparent,
      spheres: this.spheres, sphereCount: sim.total, sphereRadius: this.config.model.atomSize / 2, sphereColor: mat.atom.color,
      trails: glow ? glow.data : null, trailCount: glow ? glow.count : 0,
    };
  }

  _cylinder(center, radius, half, material) {
    const M = LB.math3d, scale = [radius, half, radius];
    return {
      mesh: 'cylinder', model: M.model(this.axisAlongZ, scale, center), normal: M.normalMatrix(this.axisAlongZ, scale),
      color: material.color, alpha: material.alpha === undefined ? 1 : material.alpha, center: center.slice(),
    };
  }

  _fillSpheres(sim) {
    if (this.spheres.length !== SPHERE_FLOATS * sim.total) this.spheres = new Float32Array(SPHERE_FLOATS * sim.total);
    const out = this.spheres;
    let o = 0;
    for (const group of sim.groups) {
      const local = group.local, visible = group.visible, [x, y, z] = group.offset;
      for (let i = 0; i < group.count; i++, o += SPHERE_FLOATS) {
        out[o] = x + local[3 * i]; out[o + 1] = y + local[3 * i + 1]; out[o + 2] = z + local[3 * i + 2];
        out[o + 3] = visible[i];
      }
    }
  }

}

LB.SceneView = SceneView;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
