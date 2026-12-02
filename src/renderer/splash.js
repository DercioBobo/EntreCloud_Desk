// Startup screen. The main process tells it when the first page is ready; it then fades out.
const ui = window.desk;
const status = document.getElementById('status');

// Slow connection: say so instead of leaving the user wondering.
const slowTimer = setTimeout(() => { status.textContent = ui.t('splash.slow'); }, 6000);

// Version in the corner, so it's clear which build is running (e.g. after an update).
ui.getConfig().then((cfg) => { document.getElementById('version').textContent = 'v' + cfg.version; }).catch(() => {});

ui.splash.onHide(() => {
  clearTimeout(slowTimer);
  document.body.classList.add('hiding');
});
