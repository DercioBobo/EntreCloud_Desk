// Startup screen. The main process tells it when the first page is ready; it then fades out.
const ui = window.desk;
const status = document.getElementById('status');

// Slow connection: say so instead of leaving the user wondering.
const slowTimer = setTimeout(() => { status.textContent = ui.t('splash.slow'); }, 6000);

ui.splash.onHide(() => {
  clearTimeout(slowTimer);
  document.body.classList.add('hiding');
});
