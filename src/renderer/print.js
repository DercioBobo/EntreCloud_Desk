const ui = window.desk;
const api = ui.printing;
const $ = (id) => document.getElementById(id);
const dest = $('dest');
const pages = $('pages');
const ranges = $('ranges');
const copies = $('copies');
const layout = $('layout');
const color = $('color');
const submit = $('submit');
const frame = $('pdf');
const status = $('status');
const errorBox = $('error');

const PDF = '__pdf__';
let blobUrl = null;
let renderSeq = 0;
let previewOk = false;
let busy = false;

function options() {
  return {
    destination: dest.value,
    pages: pages.value,
    ranges: ranges.value,
    copies: copies.value,
    landscape: layout.value === 'landscape',
    color: color.value,
  };
}

function showError(msg) {
  errorBox.textContent = msg || '';
  errorBox.hidden = !msg;
}

function updateControls() {
  const isPdf = dest.value === PDF;
  submit.textContent = ui.t(busy ? (isPdf ? 'print.saving' : 'print.printing') : (isPdf ? 'print.save' : 'print.print'));
  submit.disabled = busy || !previewOk;
  for (const field of document.querySelectorAll('.printer-only')) {
    field.classList.toggle('disabled', isPdf);
    field.querySelector('input, select').disabled = isPdf;
  }
  $('system').disabled = busy;
}

async function render() {
  const seq = ++renderSeq;
  previewOk = false;
  updateControls();
  status.textContent = ui.t('print.preparing');
  status.hidden = false;
  showError('');

  const res = await api.render(options());
  if (seq !== renderSeq) return; // a newer render started

  if (!res || res.error) {
    frame.hidden = true;
    status.textContent = ui.t('print.noPreview');
    showError(res ? res.error : ui.t('print.couldNotPrepare'));
    $('sheets').textContent = ' ';
    return;
  }

  const old = blobUrl;
  blobUrl = URL.createObjectURL(new Blob([res.pdf], { type: 'application/pdf' }));
  frame.src = blobUrl + '#toolbar=0&navpanes=0&view=Fit';
  frame.hidden = false;
  status.hidden = true;
  if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);

  $('sheets').textContent = res.pages === 1 ? ui.t('print.onePage') : ui.t('print.nPages', { n: res.pages });
  previewOk = true;
  updateControls();
}

let rangeTimer = null;
function renderSoon() {
  clearTimeout(rangeTimer);
  rangeTimer = setTimeout(render, 500);
}

async function doSubmit() {
  if (submit.disabled) return;
  busy = true;
  showError('');
  updateControls();
  const res = await api.submit(options());
  busy = false;
  if (res && res.error) showError(res.error);
  updateControls(); // on success the window closes
}

// ---------- events ----------

dest.addEventListener('change', updateControls);
layout.addEventListener('change', render);
pages.addEventListener('change', () => {
  ranges.hidden = pages.value !== 'custom';
  if (!ranges.hidden) ranges.focus();
  if (pages.value === 'all' || ranges.value.trim()) render();
});
ranges.addEventListener('input', renderSoon);
submit.addEventListener('click', doSubmit);
$('cancel').addEventListener('click', () => api.cancel());
$('system').addEventListener('click', () => api.system());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') api.cancel();
  else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') doSubmit();
});

// ---------- start ----------

(async () => {
  const info = await api.init();
  if (!info) {
    showError(ui.t('err.docClosed'));
    return;
  }
  document.title = `${ui.t('print.title')} – ${info.title}`;
  for (const p of info.printers) dest.add(new Option(p.label, p.name));
  dest.add(new Option(ui.t('print.savePdf'), PDF));
  dest.value = info.selected;
  if (!dest.value) dest.value = PDF;
  updateControls();
  render();
})();
