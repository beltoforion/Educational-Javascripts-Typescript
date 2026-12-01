// Prüft die Anordnung der Atome.  Aufruf:  node --test applets/little-boy/test/lattice.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/config.js');
require('../js/atom-lattice.js');
const LB = globalThis.LittleBoy, m = LB.config.model, a = LB.config.assembly, d = m.atomDist;
const PARTS = [a.projectile, a.target];

const lattice = part => LB.atomLattice(part.outer, part.inner, part.length, d);
const atoms = points => { const out = []; for (let i = 0; i < points.length; i += 3) out.push({ x: points[i], y: points[i + 1], z: points[i + 2], r: Math.hypot(points[i], points[i + 1]), phi: Math.atan2(points[i + 1], points[i]) }); return out; };
// Die Atome einer Schale: alle mit demselben Abstand von der Achse
const shellsOf = part => {
  const map = new Map();
  for (const p of atoms(lattice(part))) { const k = p.r.toFixed(4); if (!map.has(k)) map.set(k, []); map.get(k).push(p); }
  return [...map.entries()].map(([r, list]) => ({ r: Number(r), atoms: list })).sort((p, q) => p.r - q.r);
};
const spread = counts => Math.max(...counts) / Math.min(...counts);

test('Projektil und Ziel stehen im Massenverhältnis 60 : 40 wie bei Little Boy (38,5 kg : 25,6 kg)', () => {
  const projectile = lattice(a.projectile).length / 3, target = lattice(a.target).length / 3;
  assert.equal(projectile, 4813);
  assert.equal(target, 3216);
  assert.ok(Math.abs(projectile / (projectile + target) - 38.5 / 64.1) < 0.005);
});

test('Die Atome sitzen auf Zylinderschalen im Atomabstand; jede Schale trägt so viele, wie ihrem Volumen entsprechen', () => {
  for (const part of PARTS) {
    const shells = shellsOf(part), width = (part.outer - part.inner) / shells.length;
    assert.ok(Math.abs(width - d) < 0.2 * d, `Schalen etwa im Atomabstand: ${width}`);
    shells.forEach((shell, j) => {
      assert.ok(Math.abs(shell.r - (part.inner + (j + 0.5) * width)) < 1e-4, 'Schale in der Mitte ihres Bandes');
      const volume = Math.PI * ((shell.r + width / 2) ** 2 - (shell.r - width / 2) ** 2) * part.length;
      assert.ok(Math.abs(shell.atoms.length - volume / d ** 3) <= 0.5 + 1e-9, `Schale bei ${shell.r}: ${shell.atoms.length} Atome`);
    });
  }
});

test('Keine Scheiben: Entlang der Achse liegt jedes Atom einer Schale auf seiner eigenen Höhe', () => {
  for (const part of PARTS) {
    for (const shell of shellsOf(part)) {
      const zs = shell.atoms.map(p => p.z).sort((p, q) => p - q), step = part.length / zs.length;
      for (let i = 1; i < zs.length; i++) assert.ok(Math.abs(zs[i] - zs[i - 1] - step) < 1e-5, 'gleichmäßig über die Länge');
      assert.ok(Math.abs(zs[0] + zs[zs.length - 1]) < 1e-5, 'mittig');
    }
  }
});

test('Keine Scheiben: In jedem Viertel-Atomabstand entlang der Achse liegen etwa gleich viele Atome', () => {
  for (const part of PARTS) {
    const bins = new Array(Math.round(part.length / (d / 4))).fill(0);
    for (const p of atoms(lattice(part))) bins[Math.min(bins.length - 1, Math.floor((p.z + part.length / 2) / part.length * bins.length))]++;
    assert.ok(spread(bins) < 1.4, `zwischen ${Math.min(...bins)} und ${Math.max(...bins)}`);
  }
});

test('Um die Achse herum sind die Atome jeder Schale gleichmäßig verteilt', () => {
  for (const part of PARTS) {
    for (const shell of shellsOf(part)) {
      const sectors = new Array(6).fill(0);
      for (const p of shell.atoms) sectors[Math.min(5, Math.floor((p.phi + Math.PI) / (2 * Math.PI) * 6))]++;
      assert.ok(spread(sectors) < 1.5, `Schale bei ${shell.r}: ${sectors}`);
    }
  }
});

test('Gleichmäßig im Raum: Jedes Atom hat seinen nächsten Nachbarn in knapp einem Atomabstand', () => {
  for (const part of PARTS) {
    const list = atoms(lattice(part));
    for (const p of list) {
      let nearest = Infinity;
      for (const q of list) if (q !== p) nearest = Math.min(nearest, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z));
      assert.ok(nearest > 0.8 * d && nearest < 1.1 * d, `nächster Nachbar in ${(nearest / d).toFixed(2)} Atomabständen`);
    }
  }
});

test('Kein Atom liegt außerhalb des Zylinders oder in der Bohrung', () => {
  for (const part of PARTS) {
    for (const p of atoms(lattice(part))) {
      assert.ok(p.r < part.outer && p.r > part.inner && Math.abs(p.z) < part.length / 2, `r = ${p.r}, z = ${p.z}`);
    }
  }
});

test('Die Anordnung ist jedes Mal dieselbe', () => {
  assert.deepEqual(lattice(a.target), lattice(a.target));
});

test('Der Abstand der Atome ist 0,1575: rund 8000 Atome', () => {
  assert.equal(d, 0.1575);
});

test('Der Anschlag ist so dick wie das Projektil und passt ins Rohr', () => {
  assert.equal(a.plug.radius, a.projectile.outer);
  assert.deepEqual(a.plug.boxHalf, [a.projectile.outer, a.projectile.outer, a.plug.half]);
  assert.ok(a.plug.radius < a.gunTube.radius);
});

test('Die Initiatoren sitzen auf der Stirnfläche des Anschlags, vor der Wand des Projektils', () => {
  for (const p of a.initiators.positions) {
    const off = Math.hypot(p[0] - a.plug.position[0], p[1] - a.plug.position[1]);
    assert.ok(off - a.initiators.radius > a.projectile.inner && off + a.initiators.radius < a.projectile.outer, `Abstand von der Achse ${off.toFixed(3)}`);
    assert.ok(Math.abs(p[2] - (a.plug.position[2] + a.plug.half)) < 0.03, `z = ${p[2]}`);
  }
  // je zwei liegen sich gegenüber, auf zwei Achsen quer zur Kanone
  const sides = a.initiators.positions.map(p => [Math.sign(Math.round(4 * (p[0] - a.plug.position[0]))), Math.sign(Math.round(4 * (p[1] - a.plug.position[1])))]);
  assert.deepEqual(sides.map(s => s.join()).sort(), ['-1,0', '0,-1', '0,1', '1,0']);
});

test('Das Projektil passt ins Rohr, und sein Quader erfasst die Initiatoren auf dem Anschlag', () => {
  assert.ok(a.gunTube.radius > a.projectile.outer && a.gunTube.radius < a.projectile.outer + 0.05);
  assert.equal(a.projectile.shellRadius, a.projectile.outer);
  assert.deepEqual(a.projectile.triggerHalf.slice(0, 2), [a.projectile.outer, a.projectile.outer]);
  for (const p of a.initiators.positions) {
    assert.ok(Math.abs(p[0] - a.projectile.start[0]) < a.projectile.outer && Math.abs(p[1] - a.projectile.start[1]) < a.projectile.outer);
  }
});
