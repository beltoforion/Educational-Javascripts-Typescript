// Der Ablauf: rechnet das Modell im Takt der Bildschleife weiter und misst für das Diagramm. Die Rechnung
// läuft ohne Unterbrechung; ist das Diagramm voll, beginnt nur das Diagramm neu. Von vorn beginnt alles
// erst, wenn der Mond die Erde erreicht oder aus dem Bild wandert. Kennt weder Zeichenfläche noch Seite.
(function (TF) {
'use strict';

const D = TF.Diagnostics;

class Session {
  // config: TF.config
  constructor(config) {
    this.config = config;
    this.model = new TF.TidalModel(config.model);
    this.period = 2 * Math.PI / this.model.startRate;                 // Dauer des ersten Mondumlaufs (Rechenzeit)
    this.energyUnit = D.energy(this.model, D.earth(this.model)).rotation;   // Rotationsenergie bei der Ausgangsdrehung
    this.chosenSpin = config.model.spin;
    this.onRestart = null;
    this._settle();
  }

  // Rechnet seconds Sekunden Bildschirmzeit weiter. Meldet, ob sich etwas geändert hat.
  advance(seconds) {
    const t = this.config.timing, dt = this.config.model.dt;
    this._owed += seconds * this.period / t.orbitSeconds / dt;
    let steps = Math.min(Math.floor(this._owed), t.maxStepsPerFrame);
    this._owed = Math.min(this._owed - steps, 1);                     // was ein schwaches Gerät nicht schafft, verfällt
    while (steps > 0) {
      const chunk = Math.min(steps, this._settling > 0 ? this._settling : this._untilSample);
      this.model.advance(chunk);
      steps -= chunk;
      if (this._settling > 0) {
        this._settling -= chunk;
        if (this._settling === 0) {
          // Die gewählte Drehung gilt ab jetzt genau (das Einschwingen hat sie etwas verändert).
          this.model.setSpinRate(this.chosenSpin * D.orbit(this.model, D.earth(this.model)).rate);
          this._begin();
        }
      } else {
        this._untilSample -= chunk;
        if (this._untilSample === 0) this._sample();
      }
    }
    const distance = this.state().orbit.distance;
    if (distance < t.crashDistance || distance > t.farthestDistance) this.restart();
    else if (!this.settling && (this.model.time - this._startTime) / this.period >= t.orbitsShown) this._begin();
    return true;
  }

  // Alles von vorn, mit der zuletzt gewählten Drehung.
  restart() {
    this.model.reset(this.chosenSpin);
    this._settle();
    if (this.onRestart) this.onRestart();
  }

  // Stellt die Erde auf ratio Drehungen je Mondumlauf; das Diagramm beginnt neu.
  setSpin(ratio) {
    this.chosenSpin = ratio;
    this.model.setSpinRate(ratio * this.state().orbit.rate);
    this._settle();
  }

  // true, solange sich das Netz nach einem Beginn oder einer Umstellung noch einschwingt
  get settling() {
    return this._settling > 0;
  }

  // Die Messgrößen des Augenblicks: { earth, orbit, bulge, coupling, pose }
  state() {
    const model = this.model, earth = D.earth(model), orbit = D.orbit(model, earth), pose = D.pose(model, earth);
    return { earth, orbit, pose, bulge: D.bulge(orbit, pose), coupling: D.coupling(model, earth, orbit) };
  }

  // Erddrehungen je Mondumlauf, gemittelt über den letzten Umlauf
  spinRatio() {
    return this._ratio;
  }

  // Kurven für das Diagramm, je [[Anteil der Diagrammbreite, Wert], …], gemittelt über je einen Umlauf:
  // dayLength und distance im Verhältnis zum Beginn; rotation, orbit und heat als Änderung seit Beginn in
  // Einheiten der Ausgangs-Rotationsenergie.
  curves() {
    return this._curves;
  }

  // Nach einem Beginn oder einer Umstellung der Drehung weitet sich das Netz durch die Fliehkraft und der
  // Flutberg baut sich auf. Das dauert etwa einen Umlauf und verändert die Drehrate, ohne dass Gezeiten
  // im Spiel sind. Erst danach beginnt das Diagramm.
  _settle() {
    this._settling = Math.round(this.config.timing.settleOrbits * this.period / this.config.model.dt);
    this._curves = { dayLength: [], distance: [], rotation: [], orbit: [], heat: [] };
    this._ratio = this.chosenSpin;
    this._startTime = this.model.time + this._settling * this.config.model.dt;
    this._owed = 0;
  }

  // Beginn des Diagramms: Alle Kurven zählen von hier. Die Rechnung selbst läuft unverändert weiter.
  _begin() {
    const model = this.model, earth = D.earth(model), orbit = D.orbit(model, earth), energy = D.energy(model, earth);
    this._startTime = model.time;
    this._base = { spin: earth.spin, distance: orbit.distance, rotation: energy.rotation, orbit: energy.orbit, heat: energy.heat };
    this._samples = [];
    this._curves = { dayLength: [], distance: [], rotation: [], orbit: [], heat: [] };
    this._ratio = earth.spin / orbit.rate;
    this._untilSample = this._sampleEvery();
    this._settling = 0;
  }

  _sampleEvery() {
    return Math.max(1, Math.round(this.period / this.config.model.dt / this.config.timing.samplesPerOrbit));
  }

  // Ein Messpunkt. Weil die Bahn leicht elliptisch wird und das Netz nachschwingt, zeigt das Diagramm das
  // Mittel über den jeweils letzten Umlauf.
  _sample() {
    this._untilSample = this._sampleEvery();
    const model = this.model, base = this._base, earth = D.earth(model), orbit = D.orbit(model, earth), energy = D.energy(model, earth);
    const samples = this._samples, window = this.config.timing.samplesPerOrbit;
    samples.push({
      dayLength: base.spin / earth.spin, distance: orbit.distance / base.distance, ratio: earth.spin / orbit.rate,
      rotation: (energy.rotation - base.rotation) / this.energyUnit, orbit: (energy.orbit - base.orbit) / this.energyUnit,
      heat: (energy.heat - base.heat) / this.energyUnit,
    });
    const recent = samples.slice(-window), mean = key => recent.reduce((sum, s) => sum + s[key], 0) / recent.length;
    const at = (model.time - this._startTime) / this.period / this.config.timing.orbitsShown;
    for (const key of Object.keys(this._curves)) this._curves[key].push([Math.min(1, at), mean(key)]);
    this._ratio = mean('ratio');
  }
}

TF.Session = Session;
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
