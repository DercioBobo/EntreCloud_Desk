// Shown inside a tab when the server can't be reached (?kind=offline, default)
// or when the page's renderer crashed (?kind=crashed).
const api = window.desk;
const params = new URLSearchParams(location.search);
const crashed = params.get('kind') === 'crashed';
const $ = (id) => document.getElementById(id);
const retry = () => api.retry();

$('url').textContent = params.get('url') || '';
$('err').textContent = crashed ? '' : params.get('error') || '';
$('retry').addEventListener('click', retry);
$('change').addEventListener('click', () => api.changeInstance());

if (crashed) {
  // Switch the translation keys; the preload fills in the text on DOMContentLoaded.
  document.querySelector('title').dataset.i18n = 'crashed.docTitle';
  $('title').dataset.i18n = 'crashed.title';
  $('body').dataset.i18n = 'crashed.body';
  $('retry').dataset.i18n = 'crashed.reload';
  $('icon').textContent = '☹';
  $('change').hidden = true;
  $('retry').focus();
} else {
  window.addEventListener('online', retry);
  setTimeout(retry, 30000); // periodic auto-retry
}
