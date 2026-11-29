// Setzt das Applet zusammen: Rechnung, Szene und Bedienung.
//
//   LunarLaserRanging.mount(element, { lang: 'de' | 'en', assetPath: '…/assets/sprites/' })
//
// hängt das Applet in das Element ein und gibt { setPaused, destroy } zurück.
(function (LR) {
'use strict';

LR.mount = function (root, options) {
  const opts = Object.assign({ lang: 'de' }, options);
  const cfg = LR.config, view = cfg.view, kit = ExoKit;
  const texts = LR.texts(opts.lang);
  const shell = new kit.Shell(root, { width: view.width, height: view.height, texts, pauseButton: false,
    version: LR.VERSION, labelSize: view.labelSize });
  const sprites = new kit.Sprites(['earth', 'moon'], opts.assetPath, () => shell.invalidate());
  const train = new LR.PulseTrain(cfg.model);
  const histogram = new LR.EchoHistogram(cfg.histogram);
  const whole = new Intl.NumberFormat(opts.lang, { maximumFractionDigits: 0 });
  const scene = new LR.SceneView(view, train, texts, sprites, {
    pulses: count => texts.echoes.replace('{n}', whole.format(count)).replace('{s}', count === 1 ? texts.pulseOne : texts.pulseMany),
    kilometres: value => whole.format(value) + ' ' + texts.kilometres,
    seconds: (value, digits) => new Intl.NumberFormat(opts.lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value) + ' ' + texts.seconds,
  });

  // Beginnt mit dem Start des ersten Pulses. Die Zeit der Rechnung ist die Zeit auf der Uhr: Echtzeit.
  let time = 0;

  shell.onResize = () => { scene.font = shell.font; };

  function update(dt) {
    if (shell.paused) return false;
    time += dt;
    return true;
  }

  shell.start(update, ctx => {
    histogram.catchUp(train.received(time));                    // jeder zurückgekehrte Puls zählt mit
    scene.draw(ctx, train.pulse(time), time, histogram);
  });

  return {
    setPaused(on) { shell.setPaused(on); },
    destroy() { shell.destroy(); },
  };
};
})(globalThis.LunarLaserRanging = globalThis.LunarLaserRanging || {});
