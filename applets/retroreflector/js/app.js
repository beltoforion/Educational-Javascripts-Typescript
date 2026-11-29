// Setzt das Applet zusammen: Modell, Szenen, Diagramm und Bedienung.
//
//   Retroreflector.mount(element, { lang: 'de' | 'en' })
//
// hängt das Applet in das Element ein und gibt { setPaused, setTilt, destroy } zurück.
(function (RR) {
'use strict';

RR.mount = function (root, options) {
  const opts = Object.assign({ lang: 'de' }, options);
  const cfg = RR.config, view = cfg.view, kit = ExoKit;
  const texts = RR.texts(opts.lang);
  const shell = new kit.Shell(root, { width: view.width, height: view.height, texts, pauseInDrawing: true, fullscreen: true, version: RR.VERSION, labelSize: view.labelSize });
  const model = new RR.ReflectorModel(cfg.model);
  const scene = new RR.SceneView(view, cfg.model, texts, { flat: model.pivot('flat'), corner: model.pivot('corner') });
  const kinds = [{ kind: 'flat', color: kit.colors.secondary }, { kind: 'corner', color: kit.colors.primary }];
  const chart = new RR.ChartView(view, cfg.tilt, texts,
    kinds.map(k => ({ color: k.color, name: texts[k.kind], share: tilt => model.share(k.kind, tilt) })));

  let phase = 0;               // Stand des Schwenkens: Die Neigung ist tilt.max · sin(phase)
  let tilt = 0;                // jetzige Neigung des Reflektors
  let flow = 0;                // Zeit, mit der die Pfeilspitzen auf den Strahlen wandern

  shell.onResize = () => { scene.font = shell.font; chart.font = shell.font; };

  // Unten rechts im Bild: Regler für die Neigung. Wer daran zieht, hält das Schwenken an.
  const degrees = value => Math.round(value / RR.DEGREE);
  const slider = shell.addSlider({
    label: texts.tilt, inDrawing: true, value: 0,
    min: -degrees(cfg.tilt.max), max: degrees(cfg.tilt.max), step: degrees(cfg.tilt.step),
    format: value => (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value) + '°',
  }, value => { setTilt(value * RR.DEGREE); shell.setPaused(true); });

  // Spiegel und Retroreflektor lassen sich auch mit der Maus anfassen und drehen; beide drehen gemeinsam.
  new RR.TiltInput(shell.canvas, view.width, {
    pivotAt: (x, y) => scene.pivotAt(x, y),
    tilt: () => tilt,
    grabbed: () => shell.setPaused(true),
    turned: value => { setTilt(value); slider.set(degrees(tilt)); shell.invalidate(); },
  });

  // Stellt die Neigung; das Schwenken setzt später an dieser Stelle wieder ein.
  function setTilt(value) {
    tilt = Math.max(-cfg.tilt.max, Math.min(cfg.tilt.max, value));
    phase = Math.asin(tilt / cfg.tilt.max);
  }

  function update(dt) {
    flow += dt;                                           // das Licht läuft auch bei angehaltenem Schwenken
    if (!shell.paused) {
      phase += 2 * Math.PI * dt / cfg.tilt.swingSeconds;
      tilt = cfg.tilt.max * Math.sin(phase);
      slider.set(degrees(tilt));
    }
    return true;
  }

  function draw(ctx) {
    chart.draw(ctx, tilt);
    scene.draw(ctx, kinds.map(k => ({
      kind: k.kind, color: k.color,
      mirrors: model.mirrors(k.kind, tilt),
      rays: model.rays(k.kind, tilt, view.drawnRays, scene.box),
      share: model.share(k.kind, tilt),
    })), flow);
  }

  shell.start(update, draw);

  return {
    setPaused(on) { shell.setPaused(on); },
    // Neigung im Bogenmaß; hält das Schwenken an
    setTilt(value) { setTilt(value); slider.set(degrees(tilt)); shell.setPaused(true); shell.invalidate(); },
    destroy() { shell.destroy(); },
  };
};
})(globalThis.Retroreflector = globalThis.Retroreflector || {});
