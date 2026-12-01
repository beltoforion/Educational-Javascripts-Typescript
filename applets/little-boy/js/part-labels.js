// Beschriftung der Baugruppen: je Teil sein Name und eine Hinweislinie, die auf das Teil zeigt. Die Spitze der
// Linie hängt am Teil, sie wandert also beim Drehen der Ansicht und mit dem fliegenden Projektil; der Name
// steht um einen festen Versatz im Bild daneben (config.view.labels.offsets).
//
//   const labels = new LittleBoy.PartLabels(LittleBoy.config, texts);
//   labels.font = shell.font;
//   labels.draw(ctx, simulation, { casing: true, initiators: true }, pose);      pose: OrbitCamera.pose()
//   labels.layout(simulation, options, pose)  →  [{ text, anchor, label, textAt, align }, …]
//
// anchor: Spitze der Linie im Bild, label: ihr anderes Ende, textAt und align: Ort und Ausrichtung des Namens
// (alles in den Einheiten der Zeichnung, config.view.width × config.view.height).
(function (LB) {
'use strict';

// Die Baugruppen: Schlüssel des Versatzes, Name in den Texten, Ort der Spitze in Weltkoordinaten und, wenn das
// Teil ausgeblendet sein kann, die Bedingung für seine Beschriftung. Ziel und Projektil sind an entgegengesetzten
// Enden gefasst, damit ihre Linien auch dann auf verschiedene Stellen zeigen, wenn das Projektil über dem Ziel sitzt.
const PARTS = [
  { key: 'casing', text: 'partCasing', shown: options => options.casing,
    at: a => [a.casing.axis[0], a.casing.axis[1] + a.casing.bodyRadius, a.casing.noseZ + 3.2] },
  { key: 'plug', text: 'partPlug', at: a => a.plug.position },
  { key: 'initiators', text: 'partInitiators', shown: options => options.initiators,
    at: a => a.initiators.positions[a.initiators.positions.length - 1] },                  // der obere
  { key: 'target', text: 'partTarget',
    at: a => [a.target.position[0], a.target.position[1], a.target.position[2] - 0.3 * a.target.length] },
  { key: 'gunTube', text: 'partGunTube',
    // oben auf dem Rohr, in der Mitte zwischen dem Ziel und dem Projektil am Start
    at: a => [a.gunTube.position[0], a.gunTube.position[1] + a.gunTube.radius,
      (a.target.position[2] + a.target.length / 2 + a.projectile.start[2] - a.projectile.length / 2) / 2] },
  { key: 'projectile', text: 'partProjectile',
    at: (a, sim) => [a.projectile.start[0], a.projectile.start[1], sim.projectileZ + 0.3 * a.projectile.length] },
];

const TEXT_GAP = 5;            // Abstand des Namens vom Ende der Linie
const DOT = 2.2;               // Radius des Punkts an der Spitze

class PartLabels {
  constructor(config, texts) {
    this.config = config;
    this.texts = texts;
  }

  set font(font) {
    this._font = font;
  }

  layout(sim, options, pose) {
    const M = LB.math3d, cam = this.config.camera, view = this.config.view, labels = view.labels;
    const toCamera = M.viewFromPose(pose.position, pose.rotation);
    const toImage = M.multiply(M.perspectiveLH(cam.fov, view.width / view.height, cam.near, cam.far), toCamera);
    const out = [];
    for (const part of PARTS) {
      if (part.shown && !part.shown(options)) continue;
      const at = part.at(this.config.assembly, sim);
      if (M.transform(toCamera, at)[2] <= cam.near) continue;              // hinter der Kamera
      const [x, y] = M.project(toImage, at), offset = labels.offsets[part.key];
      const anchor = [(0.5 + 0.5 * x) * view.width, (0.5 - 0.5 * y) * view.height];
      const label = [anchor[0] + offset[0], anchor[1] + offset[1]];
      // Der Name steht auf der Seite, zu der die Linie läuft; läuft sie fast senkrecht, steht er mittig darüber oder darunter
      const side = Math.abs(offset[0]) <= labels.upright ? 0 : Math.sign(offset[0]);
      out.push({
        text: this.texts[part.text], anchor, label,
        align: side < 0 ? 'right' : side > 0 ? 'left' : 'center',
        textAt: side ? [label[0] + side * TEXT_GAP, label[1]] : [label[0], label[1] + Math.sign(offset[1]) * (TEXT_GAP + 5)],
      });
    }
    return out;
  }

  draw(ctx, sim, options, pose) {
    const kit = ExoKit, items = this.layout(sim, options, pose);
    // Linien erst dunkel und breit, dann hell und schmal: So bleiben sie vor hellen wie vor dunklen Teilen sichtbar
    for (const [color, width, dot] of [['rgba(0, 0, 0, 0.7)', 3, DOT + 1], [kit.colors.axis, 1.2, DOT]]) {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.setLineDash([]);
      ctx.beginPath();
      for (const item of items) {
        ctx.moveTo(item.anchor[0], item.anchor[1]);
        ctx.lineTo(item.label[0], item.label[1]);
      }
      ctx.stroke();
      ctx.beginPath();
      for (const item of items) {
        ctx.moveTo(item.anchor[0] + dot, item.anchor[1]);
        ctx.arc(item.anchor[0], item.anchor[1], dot, 0, 2 * Math.PI);
      }
      ctx.fill();
    }
    ctx.lineCap = 'butt';
    for (const item of items) kit.draw.text(ctx, this._font, item.text, item.textAt[0], item.textAt[1], item.align, kit.colors.text);
  }
}

LB.PartLabels = PartLabels;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
