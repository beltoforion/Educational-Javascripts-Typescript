// Setzt das Applet zusammen: Rechnung, Zeichnung, Kamera und Bedienung.
//
//   LittleBoy.mount(element, { lang: 'de' | 'en' })
//
// hängt das Applet in das Element ein und gibt { fire, reset, setPaused, destroy } zurück.
(function (LB) {
'use strict';

LB.mount = function (root, options) {
  const opts = Object.assign({ lang: 'de' }, options);
  const cfg = LB.config, view = cfg.view, kit = ExoKit;
  const texts = LB.texts(opts.lang);
  const shell = new kit.Shell(root, { width: view.width, height: view.height, texts, pauseInDrawing: true, fullscreen: true, version: LB.VERSION, labelSize: view.labelSize });

  const sim = new LB.Simulation(cfg);
  const camera = new LB.OrbitCamera(cfg.camera);
  const casing = LB.decodeCasing(LB.casingMesh);
  const scene = new LB.SceneView(cfg, casing);
  const trails = new LB.PathTrails(cfg);
  const history = new LB.DecayHistory(cfg);
  const chart = new LB.DecayChart(cfg, texts, sim.total);
  const labels = new LB.PartLabels(cfg, texts);
  // Schriften passend zur dargestellten Größe des Bildes; die des Diagramms ist kleiner
  function fitFonts() {
    labels.font = shell.font;
    chart.font = kit.labelFont(shell.screenScale, view.chart.labelSize, 9);
  }
  fitFonts();
  shell.onResize = fitFonts;
  const glow = { data: trails.data, count: 0 };
  let clock = 0;                 // Uhr der Zeichnung für das Abklingen der Spuren; steht, solange angehalten ist
  const renderer = LB.Renderer.create(cfg, casing);
  if (LB.Renderer.failure) console.warn('Little Boy: Die Zeichnung lässt sich nicht aufbauen.', LB.Renderer.failure);
  const shown = { casing: Boolean(casing), initiators: true, labels: view.labels.show };

  const hud = new LB.Hud(shell, texts, {
    start: fire,
    reset,
    casing: on => { shown.casing = on; shell.invalidate(); },
    initiators: on => { shown.initiators = on; sim.setInitiators(on); shell.invalidate(); },
    labels: on => { shown.labels = on; shell.invalidate(); },
    decay: steps => sim.setDecaySteps(steps),
  });
  hud.setCasingAvailable(Boolean(casing));
  if (renderer) renderer.onContextChange = () => shell.invalidate(); else hud.hidePanel();
  const input = new LB.ViewInput(shell.canvas, camera, view, () => shell.invalidate());

  // Die Namensnennung des Hüllenmodells reist mit dem Applet: Verweis in der Leiste unter dem Bild
  if (casing) {
    const model = LB.casingMesh.credit;
    const credit = document.createElement('span');
    credit.className = 'lb-credit';
    function link(label, href) {
      const anchor = document.createElement('a');
      anchor.textContent = label;
      anchor.href = href;
      anchor.target = '_blank';
      anchor.rel = 'noopener';
      return anchor;
    }
    credit.append(texts.credit(model.author), link(model.title, model.source), ' · ', link(model.license, model.licenseUrl));
    shell.controls.querySelector('.xk-version').before(credit);
  }

  function fire() {
    if (shell.paused) shell.setPaused(false);
    sim.fire();
    shell.invalidate();
  }

  function reset() {
    sim.reset();
    trails.clear();
    history.clear();
    shell.invalidate();
  }

  function update(dt) {
    const glowing = glow.count > 0;
    let ticks = 0;
    if (!shell.paused) {
      clock += dt;
      ticks = sim.advance(dt, () => { trails.record(sim, clock); history.record(sim); });
    }
    glow.count = trails.fill(clock);
    glow.data = trails.data;
    hud.update(sim);
    return ticks > 0 || (glowing && !shell.paused);          // solange Spuren abklingen, wird weitergezeichnet
  }

  function draw(ctx) {
    const pose = camera.pose();
    if (renderer && !renderer.lost) {
      renderer.resize(shell.canvas.width, shell.canvas.height);
      renderer.render(scene.frame(sim, shown, glow), pose);
    }
    if (!renderer || renderer.lost || renderer.failed) {
      message(ctx, !renderer ? texts.noWebGL : renderer.lost ? texts.contextLost : texts.tooWeak);
      return;
    }
    ctx.drawImage(renderer.canvas, 0, 0, view.width, view.height);
    if (shown.labels && shell.screenScale >= view.labels.minScale) labels.draw(ctx, sim, shown, pose);
    if (shell.screenScale >= view.chart.minScale) chart.draw(ctx, history);
  }

  function message(ctx, text) {
    ctx.fillStyle = 'rgb(' + cfg.camera.background.map(c => Math.round(255 * c)).join(',') + ')';
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.fillStyle = kit.colors.text;
    ctx.font = shell.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, view.width / 2, view.height / 2);
  }

  shell.start(update, draw);

  return {
    fire,
    reset,
    setPaused(on) { shell.setPaused(on); },
    destroy() { input.destroy(); shell.destroy(); },
  };
};
})(globalThis.LittleBoy = globalThis.LittleBoy || {});
