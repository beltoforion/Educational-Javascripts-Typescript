// Die Rechnung: Projektil, Atome, Neutronenpfade und Wertung. Ohne Zeichnung und ohne Browser.
//
//   const sim = new LittleBoy.Simulation(LittleBoy.config, random);      random(): Zufallszahl in [0, 1)
//   sim.fire();  sim.advance(dt);  sim.reset();
//
// Gerechnet wird im festen Takt (config.model.tick). Ein Takt folgt dem Ablauf eines Bildes in Unity:
//   1. Das Projektil bewegt sich; berührt sein Quader einen Initiator oder den Anschlag, hält es an, die
//      berührten Initiatoren strahlen, und eine Sekunde später wird gewertet.
//   2. Die Neutronenpfade aus dem vorigen Takt und frische Strahlen der Initiatoren treffen lebende Atome.
//   3. Jedes Atom geht einen Zustand weiter: lebend → (getroffen oder spontan) vor dem Zerfall → sendet zwei
//      Neutronen aus → zerfallen. Eine Generation der Kettenreaktion dauert also einen Takt.
//
// Lesbar: state ('ready' | 'running' | 'done'), time, total, decayed, percentage, verdict, projectileZ, stopped,
// groups (Ziel und Projektil), paths und pathCount (aktive Neutronenpfade), beams (Strahlen der Initiatoren).
(function (LB) {
'use strict';

const ALIVE = 0, ABOUT_TO_DECAY = 1, DECAYING = 2, DECAYED = 3;
const PATH_FLOATS = 8;                     // je Pfad: Anfang (3), Ende (3), Farbe (0 grün, 1 blau), gezeichneter Radius
const GRID_CELL = 2;                       // Kantenlänge eines Fachs im Suchgitter, in Atomabständen

class Simulation {
  constructor(config, random) {
    this.config = config;
    this.random = random || Math.random;
    this.initiators = true;
    this.setDecaySteps(config.model.decay.start);
    this.reset();
  }

  // Wertung nach dem Anteil zerfallener Atome in Prozent
  static verdictFor(percentage) {
    const v = LB.config.model.verdict;
    return percentage < v.failedBelow ? 'failed' : percentage < v.fizzledBelow ? 'fizzled' : 'chain';
  }

  get percentage() {
    return this.total ? 100 * this.decayed / this.total : 0;
  }

  // Stellt den Ausgangszustand her: frisches Gitter mit neu gewürfelten Neutronenrichtungen, Projektil am Start.
  reset() {
    const a = this.config.assembly;
    this.state = 'ready';
    this.time = 0;
    this.decayed = 0;
    this.verdict = null;
    this.projectileZ = a.projectile.start[2];
    this.velocity = 0;
    this.stopped = false;
    this._tick = 0;
    this._pendingFire = false;
    this._endRequestedAt = null;
    this._backlog = 0;
    this.groups = [
      this._group('target', a.target, a.target.position.slice()),
      this._group('projectile', a.projectile, a.projectile.start.slice()),
    ];
    this.total = this.groups[0].count + this.groups[1].count;
    this.paths = new Float32Array(2 * this.total * PATH_FLOATS);
    this._pathOwner = new Uint8Array(2 * this.total);       // Gruppe des Atoms, zu dem der Pfad gehört
    this._pathsEmittedAtZ = this.projectileZ;
    this.pathCount = 0;
    this._clearBeams();
  }

  // Startet den Lauf; wirkt nur im Ausgangszustand.
  fire() {
    if (this.state !== 'ready') return;
    this.state = 'running';
    this._pendingFire = true;
  }

  // Stufe des Reglers (0 … decay.steps) → Wahrscheinlichkeit einer spontanen Spaltung je Atom und Sekunde
  setDecaySteps(steps) {
    const d = this.config.model.decay;
    this.decaySteps = Math.max(0, Math.min(d.steps, Math.round(steps)));
    const lo = Math.log10(d.min), hi = Math.log10(d.max);
    this.decayProbability = this.decaySteps === 0 ? 0 : Math.pow(10, lo + this.decaySteps * (hi - lo) / d.steps);
  }

  // Ohne Initiatoren fliegt das Projektil bis zum Anschlag, und niemand strahlt.
  setInitiators(on) {
    this.initiators = Boolean(on);
    if (!this.initiators) this._clearBeams();
  }

  // Rechnet die verstrichene Zeit dt in ganzen Takten nach, aber nie mehr als maxTicksPerFrame: Ein Rückstand
  // (langsamer Rechner, verdecktes Fenster) verfällt. Liefert die Zahl der gerechneten Takte. afterTick wird
  // nach jedem Takt aufgerufen (die Zeichnung nimmt dann dessen Neutronenpfade auf).
  advance(dt, afterTick) {
    if (this.state !== 'running') { this._backlog = 0; return 0; }
    const tick = this.config.model.tick, most = this.config.view.maxTicksPerFrame;
    this._backlog += dt;
    let ticks = Math.floor(this._backlog / tick + 1e-9);
    if (ticks > most) { ticks = most; this._backlog = 0; } else { this._backlog -= ticks * tick; }
    for (let i = 0; i < ticks; i++) {
      this.step();
      if (afterTick) afterTick();
    }
    return ticks;
  }

  // Ein Takt
  step() {
    if (this.state !== 'running') return;
    const m = this.config.model;
    this._tick++;
    this.time = this._tick * m.tick;

    if (!this.stopped) {
      if (this._pendingFire) { this.velocity += m.impulse; this._pendingFire = false; }     // Masse 1
      this.projectileZ += this.velocity * m.tick;
      this.groups[1].offset[2] = this.projectileZ;
      this._checkStop();
    }
    this._collide();
    this._update();

    if (this.beams.length && this.time >= this._beamsUntil - 1e-9) this._clearBeams();
    if (this._endRequestedAt !== null && this.time - this._endRequestedAt > m.scoreDelay + 1e-9) this._finish();
  }

  _group(name, part, offset) {
    const m = this.config.model;
    const local = LB.atomLattice(part.outer, part.inner, part.length, m.atomDist), count = local.length / 3;
    const directions = new Float32Array(6 * count);                  // zwei Neutronenrichtungen je Atom
    for (let i = 0; i < 2 * count; i++) directions.set(LB.neutronDirection(this.random), 3 * i);
    const width = m.pathWidth * part.atomScale;
    return {
      name, count, local, offset, directions,
      grid: new LB.AtomGrid(local, GRID_CELL * m.atomDist),          // findet die Atome am Weg eines Pfads
      state: new Uint8Array(count),                                  // alle lebend
      visible: new Uint8Array(count).fill(1),                        // die Kugel verschwindet, sobald das Atom Neutronen aussendet
      colliderRadius: m.pathColliderRadius * width,
      drawnRadius: m.pathDrawnRadius * width,
    };
  }

  _clearBeams() {
    this.beams = [];
    this._beamsFiredTick = -1;
    this._beamsTested = true;
    this._beamsUntil = 0;
  }

  // Berührt der Quader des Projektils einen Initiator oder den Anschlag?
  _checkStop() {
    const G = LB.geometry, m = this.config.model, a = this.config.assembly;
    const box = [a.projectile.start[0], a.projectile.start[1], this.projectileZ], half = a.projectile.triggerHalf;
    const beams = [];
    let hit = G.boxHitsBox(box, half, a.plug.position, a.plug.boxHalf);
    if (this.initiators) {
      for (const position of a.initiators.positions) {
        if (!G.boxHitsSphere(box, half, position, a.initiators.colliderRadius)) continue;
        hit = true;
        beams.push(...LB.initiatorBeams(position, a.initiators, m.neutronPathLength));
      }
    }
    if (!hit) return;
    this.velocity = 0;
    this.stopped = true;
    this._endRequestedAt = this.time;
    if (beams.length) {
      this.beams = beams;
      this._beamsFiredTick = this._tick;
      this._beamsTested = false;
      this._beamsUntil = this.time + m.beamSeconds;
    }
  }

  // Pfade des vorigen Takts und frische Strahlen gegen alle lebenden Atome
  _collide() {
    const m = this.config.model, atomRadius = m.atomSize / 2, paths = this.paths;
    const moved = this.projectileZ - this._pathsEmittedAtZ;          // Pfade von Projektilatomen fliegen mit
    for (let p = 0; p < this.pathCount; p++) {
      const o = p * PATH_FLOATS, group = this.groups[this._pathOwner[p]];
      const shift = this._pathOwner[p] === 1 ? moved : 0;
      this._mark(paths[o], paths[o + 1], paths[o + 2] + shift, paths[o + 3], paths[o + 4], paths[o + 5] + shift,
        group.colliderRadius, atomRadius + group.colliderRadius + m.hitMargin);
    }
    if (!this._beamsTested && this._beamsFiredTick < this._tick) {
      const radius = this.config.assembly.initiators.beamRadius;
      for (const b of this.beams) {
        this._mark(b.from[0], b.from[1], b.from[2], b.to[0], b.to[1], b.to[2], radius, atomRadius + radius);
      }
      this._beamsTested = true;
    }
  }

  // Markiert alle lebenden Atome, die die Kapsel von a nach b mit dem Radius radius berührt. Die Kapsel reicht
  // mit ihren Kuppen genau von a bis b; ihre Mittelstrecke ist an beiden Enden um den Radius kürzer. Geprüft
  // werden nur die Atome, die das Suchgitter ihrer Gruppe in der Nähe der Strecke nennt.
  _mark(ax, ay, az, bx, by, bz, radius, reach) {
    const hits = LB.geometry.capsuleHitsSphere;
    const length = Math.hypot(bx - ax, by - ay, bz - az), k = length > 0 ? radius / length : 0;
    const sx = (bx - ax) * k, sy = (by - ay) * k, sz = (bz - az) * k;
    ax += sx; ay += sy; az += sz; bx -= sx; by -= sy; bz -= sz;
    for (const group of this.groups) {
      const state = group.state, local = group.local, grid = group.grid, [ox, oy, oz] = group.offset;
      const count = grid.near(ax - ox, ay - oy, az - oz, bx - ox, by - oy, bz - oz, reach), found = grid.found;
      for (let f = 0; f < count; f++) {
        const i = found[f];
        if (state[i] !== ALIVE) continue;
        if (hits(ax, ay, az, bx, by, bz, ox + local[3 * i], oy + local[3 * i + 1], oz + local[3 * i + 2], reach)) {
          state[i] = ABOUT_TO_DECAY;
        }
      }
    }
  }

  // Jedes Atom einen Zustand weiter
  _update() {
    const m = this.config.model, p = this.decayProbability, paths = this.paths;
    const survive = p > 0 ? Math.pow(1 - p, m.tick) : 1;             // Wahrscheinlichkeit, einen Takt zu überstehen
    const reach = 2 * m.neutronPathLength;
    let count = 0;
    for (let g = 0; g < this.groups.length; g++) {
      const group = this.groups[g], state = group.state, local = group.local, dirs = group.directions;
      const [ox, oy, oz] = group.offset;
      for (let i = 0, n = group.count; i < n; i++) {
        switch (state[i]) {
          case ALIVE:
            if (p > 0 && this.random() > survive) state[i] = ABOUT_TO_DECAY;
            break;
          case ABOUT_TO_DECAY: {
            const x = ox + local[3 * i], y = oy + local[3 * i + 1], z = oz + local[3 * i + 2];
            for (let k = 0; k < 2; k++, count++) {
              const o = count * PATH_FLOATS, d = 6 * i + 3 * k;
              paths[o] = x; paths[o + 1] = y; paths[o + 2] = z;
              paths[o + 3] = x + reach * dirs[d]; paths[o + 4] = y + reach * dirs[d + 1]; paths[o + 5] = z + reach * dirs[d + 2];
              paths[o + 6] = k;
              paths[o + 7] = group.drawnRadius;
              this._pathOwner[count] = g;
            }
            group.visible[i] = 0;
            state[i] = DECAYING;
            break;
          }
          case DECAYING:
            state[i] = DECAYED;
            this.decayed++;
            break;
        }
      }
    }
    this.pathCount = count;
    this._pathsEmittedAtZ = this.projectileZ;
  }

  _finish() {
    this.verdict = Simulation.verdictFor(this.percentage);
    this.state = 'done';
    this.pathCount = 0;
    this._clearBeams();
    this._endRequestedAt = null;
  }
}

LB.Simulation = Simulation;
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
