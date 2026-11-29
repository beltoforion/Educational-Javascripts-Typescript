// Die Rechnung: Die Erde ist ein Netz aus Massepunkten (mesh.js), verbunden durch Federn mit Dämpfern; der Mond ist
// eine Punktmasse. Mond und jeder Punkt der Erde ziehen sich gegenseitig an. Flutberg, Bremsung der
// Erddrehung und Schub auf den Mond sind nicht vorgegeben, sie ergeben sich aus diesen Kräften.
//
// Einheiten: Erdradius = 1, Erdmasse = 1, Gravitationskonstante = 1. Die Rechnung kennt weder Zeichenfläche
// noch Seite.
(function (TF) {
'use strict';

class TidalModel {
  // settings: Abschnitt model aus config.js
  constructor(settings) {
    this.settings = settings;
    const mesh = TF.Mesh.disc(settings.rings, settings.sectors);
    this.mesh = mesh;
    const n = mesh.count;
    this.count = n;
    this.x = new Float64Array(n); this.y = new Float64Array(n);
    this.vx = new Float64Array(n); this.vy = new Float64Array(n);
    this._fx = new Float64Array(n); this._fy = new Float64Array(n);
    this._oldVx = new Float64Array(n); this._oldVy = new Float64Array(n);

    // Die Erde hat überall dieselbe Dichte: Die Masse jedes Punkts ist die Fläche, für die er steht.
    const total = mesh.area.reduce((sum, area) => sum + area, 0);
    this.mass = mesh.area.map(area => area / total);
    this.inverseMass = this.mass.map(m => 1 / m);

    // Ruheform: das unverformte Netz, um seinen Schwerpunkt gelegt
    let cx = 0, cy = 0;
    for (let i = 0; i < n; i++) { cx += this.mass[i] * mesh.x[i]; cy += this.mass[i] * mesh.y[i]; }
    this.restX = mesh.x.map(v => v - cx);
    this.restY = mesh.y.map(v => v - cy);

    this.moon = { x: 0, y: 0, vx: 0, vy: 0, mass: settings.moonMass };
    this.reset(settings.spin);
  }

  // Ausgangslage: Erde unverformt, Mond auf einer Kreisbahn im Abstand moonDistance, beide um den
  // gemeinsamen Schwerpunkt im Ursprung. spin: Drehungen der Erde je Mondumlauf.
  reset(spin) {
    const s = this.settings, moon = this.moon, total = 1 + moon.mass, restX = this.restX, restY = this.restY;
    const earthX = -s.moonDistance * moon.mass / total;
    moon.x = s.moonDistance / total; moon.y = 0; moon.vx = 0; moon.vy = 0;
    for (let i = 0; i < this.count; i++) { this.x[i] = earthX + restX[i]; this.y[i] = restY[i]; }
    // Umlaufrate aus der Anziehung des ausgedehnten Netzes, damit die Bahn wirklich ein Kreis ist
    const pull = -this._gravity();
    const rate = Math.sqrt(pull * total / (moon.mass * s.moonDistance));
    this.startRate = rate;
    const earthVy = -rate * s.moonDistance * moon.mass / total;
    moon.vy = rate * s.moonDistance / total;
    for (let i = 0; i < this.count; i++) {
      this.vx[i] = -spin * rate * restY[i];
      this.vy[i] = earthVy + spin * rate * restX[i];
    }
    this.time = 0;
    this.heat = 0;             // in den Dämpfern in Wärme verwandelte Energie
  }

  // Legt eine starre Drehung über die Erde, sodass sie sich mit der Rate rate um ihren Schwerpunkt dreht.
  // Verformung und Bewegung des Schwerpunkts bleiben erhalten.
  setSpinRate(rate) {
    const e = TF.Diagnostics.earth(this), change = rate - e.spin;
    for (let i = 0; i < this.count; i++) {
      const rx = this.x[i] - e.x, ry = this.y[i] - e.y;
      this.vx[i] -= change * ry;
      this.vy[i] += change * rx;
    }
  }

  // Rechnet steps Zeitschritte.
  advance(steps) {
    for (let s = 0; s < steps; s++) this._step();
  }

  // Ein Zeitschritt (Leapfrog): Die Kräfte gelten am jetzigen Ort, die Geschwindigkeiten einen halben
  // Schritt davor und danach.
  _step() {
    const dt = this.settings.dt, n = this.count, moon = this.moon;
    const x = this.x, y = this.y, vx = this.vx, vy = this.vy, fx = this._fx, fy = this._fy, inv = this.inverseMass;
    fx.fill(0); fy.fill(0);
    this._springs();
    const moonFx = this._gravity();
    const moonFy = this._moonFy;
    this._oldVx.set(vx); this._oldVy.set(vy);
    for (let i = 0; i < n; i++) { vx[i] += fx[i] * inv[i] * dt; vy[i] += fy[i] * inv[i] * dt; }
    moon.vx += moonFx / moon.mass * dt; moon.vy += moonFy / moon.mass * dt;
    this._dampers(dt);
    for (let i = 0; i < n; i++) { x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
    moon.x += moon.vx * dt; moon.y += moon.vy * dt;
    this.time += dt;
  }

  // Federkräfte auf die Punkte
  _springs() {
    const { springs, rest } = this.mesh, k = this.settings.stiffness;
    const x = this.x, y = this.y, fx = this._fx, fy = this._fy;
    for (let s = 0; s < rest.length; s++) {
      const a = springs[2 * s], b = springs[2 * s + 1];
      const dx = x[b] - x[a], dy = y[b] - y[a], length = Math.sqrt(dx * dx + dy * dy);
      const f = k * (length - rest[s]) / length;
      fx[a] += f * dx; fy[a] += f * dy; fx[b] -= f * dx; fy[b] -= f * dy;
    }
  }

  // Anziehung zwischen Mond und jedem Punkt: addiert die Kräfte auf die Punkte und liefert die
  // Gegenkraft auf den Mond (x-Anteil als Rückgabe, y-Anteil in _moonFy).
  _gravity() {
    const moon = this.moon, eps2 = this.settings.softening ** 2;
    const x = this.x, y = this.y, fx = this._fx, fy = this._fy, mass = this.mass;
    let sumX = 0, sumY = 0;
    for (let i = 0; i < this.count; i++) {
      const dx = moon.x - x[i], dy = moon.y - y[i], r2 = dx * dx + dy * dy + eps2;
      const g = moon.mass * mass[i] / (r2 * Math.sqrt(r2));
      fx[i] += g * dx; fy[i] += g * dy;
      sumX -= g * dx; sumY -= g * dy;
    }
    this._moonFy = sumY;
    return sumX;
  }

  // Dämpfer entlang der Federn: Jeder bremst nur, wie schnell sich seine beiden Punkte aufeinander zu oder
  // voneinander weg bewegen. Er wirkt mit gleichem Stoß entlang der Feder auf beide Punkte, also bleiben
  // Impuls und Drehimpuls erhalten.
  //
  // Gebremst wird die Geschwindigkeit zum Zeitpunkt der Orte, also das Mittel aus der vor und der nach
  // diesem Schritt. Nur so sieht der Dämpfer eine starre Drehung nicht: Dort heben sich die beiden Anteile
  // entlang der Feder genau auf. (Mit der Geschwindigkeit nach dem Schritt allein würde er die
  // Geschwindigkeitsänderung wegbremsen, die die Punkte auf ihrer Kreisbahn hält.)
  // Das Verfahren ist nur stabil, solange stability() klein bleibt: Bis etwa 3 lief es in Versuchen ruhig,
  // bei 6 schaukelt sich das Netz auf.
  _dampers(dt) {
    const { springs, rest } = this.mesh, c = 0.5 * this.settings.damping * dt;
    const x = this.x, y = this.y, vx = this.vx, vy = this.vy, oldVx = this._oldVx, oldVy = this._oldVy, inv = this.inverseMass;
    let heat = 0;
    for (let s = 0; s < rest.length; s++) {
      const a = springs[2 * s], b = springs[2 * s + 1];
      const dx = x[b] - x[a], dy = y[b] - y[a], length = Math.sqrt(dx * dx + dy * dy);
      const ux = dx / length, uy = dy / length, w = inv[a] + inv[b];
      const before = (oldVx[b] - oldVx[a]) * ux + (oldVy[b] - oldVy[a]) * uy;
      const kicked = (vx[b] - vx[a]) * ux + (vy[b] - vy[a]) * uy;
      const push = c * (before + kicked) / (1 + c * w);
      vx[a] += push * inv[a] * ux; vy[a] += push * inv[a] * uy;
      vx[b] -= push * inv[b] * ux; vy[b] -= push * inv[b] * uy;
      heat += push * (kicked - 0.5 * push * w);              // der Feder entzogene Bewegungsenergie
    }
    this.heat += heat;
  }

  // Kennzahl für die Stabilität der Dämpferrechnung: halbe Dämpfung mal Zeitschritt mal der größten Summe
  // der Kehrwerte zweier verbundener Massen. Soll unter 2 bleiben (siehe _dampers).
  stability() {
    const { springs, rest } = this.mesh, inv = this.inverseMass;
    let largest = 0;
    for (let s = 0; s < rest.length; s++) largest = Math.max(largest, inv[springs[2 * s]] + inv[springs[2 * s + 1]]);
    return 0.5 * this.settings.damping * this.settings.dt * largest;
  }
}

TF.TidalModel = TidalModel;
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
