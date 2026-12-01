// Die Kamera. Sie startet genau in der Lage der Hauptkamera der Unity-Szene; von dort lässt sie sich starr um
// die Mitte des Kanonenrohrs schwenken (Ort und Blickrichtung drehen gemeinsam) und näher oder ferner rücken.
//
//   const camera = new LittleBoy.OrbitCamera(LittleBoy.config.camera);
//   camera.turn(dYaw, dPitch);  camera.zoom(factor);  camera.reset();
//   camera.pose()  →  { position: [x, y, z], rotation: 3 × 3, swing: 3 × 3 }
(function (LB) {
'use strict';

class OrbitCamera {
  constructor(cfg) {
    const G = LB.geometry;
    this.cfg = cfg;
    this.base = G.quatToMatrix(...cfg.rotation);
    this.right = [this.base[0], this.base[3], this.base[6]];                   // die Kamera der Szene ist nicht gerollt
    this.arm = cfg.position.map((v, i) => v - cfg.pivot[i]);
    this.baseElevation = Math.asin(-this.base[5]) * 180 / Math.PI;             // so weit blickt sie am Start nach unten
    this.reset();
  }

  // zurück in die Startansicht
  reset() {
    this.yaw = 0;
    this.pitch = 0;
    this.distance = 1;
  }

  // Schwenkt in Grad: dYaw um die Senkrechte, dPitch hebt die Kamera (sie blickt dann steiler nach unten).
  turn(dYaw, dPitch) {
    const limit = this.cfg.pitchLimit;
    this.yaw = (this.yaw + dYaw) % 360;
    this.pitch = Math.max(-limit - this.baseElevation, Math.min(limit - this.baseElevation, this.pitch + dPitch));
  }

  // Vervielfacht den Abstand zur Rohrmitte, in den Grenzen von cfg.zoom
  zoom(factor) {
    this.distance = Math.max(this.cfg.zoom.nearest, Math.min(this.cfg.zoom.farthest, this.distance * factor));
  }

  pose() {
    const G = LB.geometry;
    const swing = G.multiply(G.unityEuler(0, this.yaw, 0), G.axisAngle(this.right, this.pitch));
    const arm = G.rotate(swing, this.arm);
    return {
      position: this.cfg.pivot.map((v, i) => v + this.distance * arm[i]),
      rotation: G.multiply(swing, this.base),
      swing,                                                               // Drehung gegenüber der Startansicht
    };
  }
}

LB.OrbitCamera = OrbitCamera;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
