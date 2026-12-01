const api = window.desk;
const form = document.getElementById('form');
const input = document.getElementById('url');
const errorBox = document.getElementById('error');
const connectBtn = document.getElementById('connect');
const cancelBtn = document.getElementById('cancel');

(async () => {
  const cfg = await api.getConfig();
  if (!cfg) return;
  document.getElementById('version').textContent = 'v' + cfg.version;
  if (cfg.instanceUrl) {
    input.value = cfg.instanceUrl;
    cancelBtn.hidden = false;
    input.select();
  } else if (cfg.provisioned) {
    // Pre-configured installer: connect straight away. If it fails, the address stays
    // filled in with the error, so the user can fix it.
    input.value = cfg.provisioned;
    form.requestSubmit();
  }
})();

function setBusy(busy) {
  connectBtn.disabled = busy;
  input.disabled = busy;
  connectBtn.textContent = api.t(busy ? 'setup.connecting' : 'setup.connect');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.hidden = true;
  setBusy(true);
  const res = await api.connect(input.value);
  if (!res || !res.ok) {
    errorBox.textContent = (res && res.error) || api.t('err.generic');
    errorBox.hidden = false;
    setBusy(false);
    input.focus();
  }
  // On success the main process closes this screen and opens the instance.
});

cancelBtn.addEventListener('click', () => api.cancelSetup());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !cancelBtn.hidden) api.cancelSetup();
});
