// Gemeinsame Artikelansicht der drei eigenständigen Canvas-Applets.
(() => {
  const page = document.documentElement;
  if (!page.classList.contains('mond-applet') && new URLSearchParams(location.search).get('stil') !== 'artikel') return;

  page.classList.add('mond-applet');
  const style = getComputedStyle(page);
  ExoKit.fontFamily = style.fontFamily;
  const colors = { ...ExoKit.colors };
  for (const name of ['background', 'text', 'axis', 'divider', 'primary', 'secondary', 'light', 'mirror', 'textHalo']) {
    const color = style.getPropertyValue('--plot-' + name).trim();
    if (color) colors[name] = color;
  }
  ExoKit.colors = Object.freeze(colors);

  document.addEventListener('DOMContentLoaded', () => {
    const applet = document.getElementById('applet');
    const controls = applet.querySelector('.xk-controls');
    const heading = document.createElement('h2');
    heading.textContent = document.title;
    const header = document.createElement('header');
    header.className = 'mond-applet-kopf';
    header.append(heading, applet.querySelector('.xk-version'));
    applet.prepend(header);

    // Dieselben Bedienelemente auch auf schmalen Bildschirmen unter der Zeichnung anbieten.
    const pause = applet.querySelector('.xk-pause');
    const fullscreen = applet.querySelector('.xk-fullscreen');
    const slider = applet.querySelector('.xk-slider-drawing');
    if (pause) controls.prepend(pause);
    if (fullscreen) controls.append(fullscreen);
    if (slider) controls.append(slider);

    // Die Höhe folgt der tatsächlichen Bedienleiste, auch nach einem Zeilenumbruch.
    const frame = window.frameElement;
    if (frame && frame.parentElement.classList.contains('mond-applet-rahmen')) {
      const wrapper = frame.parentElement;
      const observer = new ResizeObserver(() => {
        if (document.fullscreenElement || !applet.clientWidth) return;
        wrapper.style.height = Math.ceil(applet.getBoundingClientRect().height) + 'px';
        wrapper.style.paddingBottom = '0';
      });
      observer.observe(applet);
    }
  });
})();
