const strip = document.getElementById('strip');
const tabsEl = document.getElementById('tabs');
const api = window.desk;

const DRAG_THRESHOLD = 5; // px before a press turns into a drag
let drag = null;          // { id, el, startX, pointerId, active }
let pendingState = null;  // updates that arrive mid-drag are applied on drop

function placeholder() {
  const el = document.createElement('span');
  el.className = 'icon placeholder';
  return el;
}

function iconFor(tab) {
  if (tab.loading) {
    const el = document.createElement('span');
    el.className = 'icon spinner';
    return el;
  }
  if (!tab.favicon) return placeholder();
  const img = document.createElement('img');
  img.className = 'icon';
  img.alt = '';
  img.src = tab.favicon;
  img.addEventListener('error', () => img.replaceWith(placeholder()));
  return img;
}

// ---------- drag to reorder ----------

function startPress(e, tab, el) {
  if (e.button !== 0 || e.target.closest('.close')) return;
  // Show the tab as active right away; the real state update is deferred while pressed.
  for (const other of tabsEl.children) other.classList.toggle('active', other === el);
  api.activateTab(tab.id);
  drag = { id: tab.id, el, startX: e.clientX, pointerId: e.pointerId, active: false };
  el.setPointerCapture(e.pointerId);
}

function movePress(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const { el } = drag;
  if (!drag.active) {
    if (Math.abs(e.clientX - drag.startX) < DRAG_THRESHOLD) return;
    drag.active = true;
    el.classList.add('dragging');
  }

  // Swap with a neighbour once the dragged tab's centre passes the neighbour's centre.
  const center = el.offsetLeft + el.offsetWidth / 2 + (e.clientX - drag.startX);
  const prev = el.previousElementSibling;
  const next = el.nextElementSibling;
  const before = el.offsetLeft;
  if (next && center > next.offsetLeft + next.offsetWidth / 2) tabsEl.insertBefore(next, el);
  else if (prev && center < prev.offsetLeft + prev.offsetWidth / 2) tabsEl.insertBefore(el, prev);
  drag.startX += el.offsetLeft - before; // keep the tab under the cursor after a swap

  // Follow the cursor, but stay inside the tab strip.
  const minDx = -el.offsetLeft;
  const maxDx = tabsEl.clientWidth - el.offsetLeft - el.offsetWidth;
  const dx = Math.min(Math.max(e.clientX - drag.startX, minDx), maxDx);
  el.style.transform = `translateX(${dx}px)`;
}

function endPress(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const { id, el, active } = drag;
  drag = null;
  el.classList.remove('dragging');
  el.style.transform = '';
  if (active) api.moveTab(id, [...tabsEl.children].indexOf(el));
  if (pendingState) {
    const state = pendingState;
    pendingState = null;
    render(state);
  }
}

// ---------- rendering ----------

// ---------- navigation buttons ----------

const backBtn = document.getElementById('back');
const forwardBtn = document.getElementById('forward');
const reloadBtn = document.getElementById('reload');

function renderNav(nav = {}) {
  backBtn.disabled = !nav.canGoBack;
  forwardBtn.disabled = !nav.canGoForward;
  reloadBtn.classList.toggle('loading', !!nav.loading);
  reloadBtn.title = api.t(nav.loading ? 'shell.stop' : 'shell.reload');
  reloadBtn.setAttribute('aria-label', reloadBtn.title);
}

backBtn.addEventListener('click', () => api.navigate('back'));
forwardBtn.addEventListener('click', () => api.navigate('forward'));
reloadBtn.addEventListener('click', () => api.navigate(reloadBtn.classList.contains('loading') ? 'stop' : 'reload'));
document.getElementById('home').addEventListener('click', () => api.navigate('home'));

function render(state) {
  renderNav(state.nav); // never deferred, even mid-drag
  if (drag) {
    pendingState = state;
    return;
  }
  const { tabs, activeId } = state;
  tabsEl.replaceChildren(...tabs.map((tab) => {
    const el = document.createElement('div');
    el.className = 'tab' + (tab.id === activeId ? ' active' : '');
    el.title = tab.title;
    el.setAttribute('role', 'tab');
    el.setAttribute('aria-selected', String(tab.id === activeId));

    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = tab.title;

    const close = document.createElement('button');
    close.className = 'close';
    close.type = 'button';
    close.textContent = '×';
    close.title = api.t('shell.closeTab');
    close.setAttribute('aria-label', close.title);
    close.addEventListener('click', (e) => { e.stopPropagation(); api.closeTab(tab.id); });

    el.addEventListener('pointerdown', (e) => startPress(e, tab, el));
    el.addEventListener('pointermove', movePress);
    el.addEventListener('pointerup', endPress);
    el.addEventListener('pointercancel', endPress);
    el.addEventListener('auxclick', (e) => { if (e.button === 1) api.closeTab(tab.id); });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); api.tabContext(tab.id); });

    el.append(iconFor(tab), title, close);
    return el;
  }));
}

document.getElementById('new').addEventListener('click', () => api.newTab());
strip.addEventListener('dblclick', (e) => {
  if (e.target === strip || e.target === tabsEl) api.newTab();
});

api.onTabs(render);
api.shellReady();
