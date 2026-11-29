// Setzt das Applet zusammen: Ablauf, Szene, Diagramm und Bedienung.
//
//   TidalFriction.mount(element, { lang: 'de' | 'en', assetPath: '…/assets/sprites/' })
//
// hängt das Applet in das Element ein und gibt { setPaused, setSpin, restart, destroy } zurück.
(function (TF) {
'use strict';

TF.mount = function (root, options) {
  const opts = Object.assign({ lang: 'de' }, options);
  const cfg = TF.config, view = cfg.view, kit = ExoKit;
  const texts = TF.texts(opts.lang);
  const shell = new kit.Shell(root, { width: view.width, height: view.height, texts, pauseInDrawing: true, fullscreen: true, version: TF.VERSION, labelSize: view.labelSize });
  const sprites = new kit.Sprites(['moon', 'earth', 'center_of_mass'], opts.assetPath, () => shell.invalidate());
  const session = new TF.Session(cfg);
  const scene = new TF.SceneView(cfg, texts, sprites);
  const chart = new TF.ChartView(view, texts);
  scene.globe = new TF.Globe(view.globe, () => shell.invalidate());       // neu zeichnen, sobald die Weltkarte geladen ist
  const number = new Intl.NumberFormat(opts.lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  let showEnergy = false;
  let smooth = null;           // geglättete Werte für Winkel und Pfeile: { lead, force, torque }
  let sliderDelay = 0;

  shell.onResize = () => { scene.font = shell.font; chart.font = shell.font; };
  // Oben am rechten Rand, neben dem Diagramm: Umschalten zwischen Tageslänge und Abstand und den Energien
  shell.addIconToggle({ off: texts.showEnergy, on: texts.showMotion }, TF.icons.energy,
    view.toggleY / view.height, on => { showEnergy = on; });
  // Standort der Kamera: quadratische Knöpfe mit Bild unten rechts in der Szene, als Zeile; darunter die Zeile
  // für ihre Drehung. Eine kurze Meldung oben in der Szene sagt den neuen Standort an, und die Drehung dazu,
  // falls sie sich mit ihm ändern musste.
  shell.iconPlace = { right: 1 - view.scene.right / view.width, bottom: 1 - view.scene.bottom / view.height, rows: true };
  shell.toastLeft = view.centreX / view.width;
  shell.toastTop = view.scene.top / view.height;
  const cameraTexts = { centre: texts.cameraCentre, earth: texts.cameraEarth, moon: texts.cameraMoon };
  const rotationTexts = { none: texts.rotationNone, orbit: texts.rotationOrbit, earth: texts.rotationEarth };
  shell.addIconChoice({ label: texts.camera, value: scene.camera, choices: [
    { value: 'earth', text: cameraTexts.earth, icon: sprites.url('earth') },
    { value: 'centre', text: cameraTexts.centre, icon: sprites.url('center_of_mass') },
    { value: 'moon', text: cameraTexts.moon, icon: sprites.url('moon') },
  ] }, camera => {
    scene.camera = camera;
    const changed = offerRotations();
    shell.toast(cameraTexts[camera] + (changed ? ' · ' + rotationTexts[scene.rotation] : ''));
  });
  // Drehung der Kamera: Knöpfe mit Zeichen in der Zeile unter denen für den Standort, ebenfalls mit Meldung. Nicht jede
  // Drehung gibt es an jedem Standort (siehe config.js): Passt die gewählte nicht zum neuen Standort, gilt
  // dessen erste. offerRotations meldet, ob die Drehung dadurch geändert wurde.
  const rotationChoice = shell.addIconChoice({ label: texts.rotation, value: scene.rotation, choices: [
    { value: 'none', text: rotationTexts.none, svg: TF.icons.rotationNone },
    { value: 'orbit', text: rotationTexts.orbit, svg: TF.icons.rotationOrbit },
    { value: 'earth', text: rotationTexts.earth, svg: TF.icons.rotationEarth },
  ] }, rotation => { scene.rotation = rotation; shell.toast(rotationTexts[rotation]); });
  function offerRotations() {
    const possible = view.cameras[scene.camera].rotations, changed = !possible.includes(scene.rotation);
    if (changed) scene.rotation = possible[0];
    rotationChoice.enable(possible);
    rotationChoice.set(scene.rotation);
    return changed;
  }
  offerRotations();
  // Unten rechts im Bild, unter dem Diagramm: Regler für die Tageslänge. Gerechnet wird mit Erddrehungen je Mondumlauf; der
  // Regler läuft gespiegelt dazu (nach rechts dreht die Erde langsamer, der Tag wird länger) und zeigt die
  // Tageslänge in Mondumläufen, also den Kehrwert.
  const range = cfg.spinRange, mirrored = ratio => range.min + range.max - ratio;
  const slider = shell.addSlider({
    label: texts.dayLength, min: range.min, max: range.max, step: range.step, value: mirrored(cfg.model.spin), inDrawing: true,
    format: position => number.format(1 / mirrored(position)) + ' ' + texts.dayUnit,
  }, position => { session.setSpin(mirrored(position)); sliderDelay = 1.5; });
  session.onRestart = () => { scene.reset(); smooth = null; };

  function update(dt) {
    if (shell.paused) return scene.cameraMoving;        // die Kamera fährt auch bei angehaltener Rechnung
    session.advance(dt);
    // Der Regler folgt der Drehung, die die Rechnung ergibt (nicht, während jemand daran zieht).
    sliderDelay -= dt;
    if (sliderDelay <= 0) {
      slider.set(mirrored(Math.max(range.min, Math.min(range.max, session.spinRatio()))));
      sliderDelay = 0.3;
    }
    return true;
  }

  function draw(ctx) {
    const state = session.state(), now = { lead: state.bulge.lead, force: state.coupling.alongOrbit, torque: state.coupling.torque };
    if (!smooth) smooth = now;
    for (const key of Object.keys(now)) smooth[key] += view.smoothing[key] * (now[key] - smooth[key]);
    chart.draw(ctx, session.curves(), showEnergy);
    scene.draw(ctx, Object.assign({ model: session.model }, state, smooth));
  }

  shell.start(update, draw);

  return {
    setPaused(on) { shell.setPaused(on); },
    setSpin(ratio) { session.setSpin(ratio); slider.set(mirrored(ratio)); shell.invalidate(); },
    restart() { session.restart(); shell.invalidate(); },
    destroy() { shell.destroy(); },
  };
};
})(globalThis.TidalFriction = globalThis.TidalFriction || {});
