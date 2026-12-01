const finder = window.desk.find;
const q = document.getElementById('q');
const count = document.getElementById('count');
const prev = document.getElementById('prev');
const next = document.getElementById('next');

function setResult({ active = 0, total = 0 } = {}) {
  const hasText = q.value.length > 0;
  count.textContent = hasText ? `${active}/${total}` : '';
  count.classList.toggle('none', hasText && total === 0);
  prev.disabled = next.disabled = total === 0;
}

q.addEventListener('input', () => {
  finder.query(q.value);
  if (!q.value) setResult();
});

q.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    if (q.value) finder.step(!e.shiftKey);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    finder.close();
  }
});

prev.addEventListener('click', () => { finder.step(false); q.focus(); });
next.addEventListener('click', () => { finder.step(true); q.focus(); });
document.getElementById('close').addEventListener('click', () => finder.close());

finder.onShow(() => { q.focus(); q.select(); });
finder.onResult(setResult);
setResult();
