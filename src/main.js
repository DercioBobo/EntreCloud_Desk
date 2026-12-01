const {
  app, BrowserWindow, WebContentsView, Menu, ipcMain, shell, dialog, session, clipboard, screen,
} = require('electron');
const path = require('path');
const config = require('./config');
const { resolveInstance, InstanceError } = require('./instance');
const printing = require('./print');
const i18n = require('./i18n');
const updater = require('./updater');
const { provisionedAddress } = require('./provision');

const { t } = i18n;

const PARTITION = 'persist:erp'; // persistent cookies => users stay logged in, shared by all tabs
const TAB_BAR_HEIGHT = 38;
const PRELOAD = path.join(__dirname, 'preload.js');
const SHELL_PAGE = path.join(__dirname, 'renderer', 'shell.html');
const SETUP_PAGE = path.join(__dirname, 'renderer', 'setup.html');
const OFFLINE_PAGE = path.join(__dirname, 'renderer', 'offline.html');
const FIND_PAGE = path.join(__dirname, 'renderer', 'find.html');
const SPLASH_PAGE = path.join(__dirname, 'renderer', 'splash.html');
const SPLASH_MIN_MS = 500;    // avoid a flash when the page loads very fast
const SPLASH_MAX_MS = 15000;  // never block: after this the tab shows its own loading state
const SPLASH_FADE_MS = 230;   // matches the fade in splash.css
const APP_ICON = path.join(__dirname, 'assets', 'icon.png');

// Start with Windows. The app is registered with --hidden so it opens minimized at login.
// The uninstaller removes this entry (build/installer.nsh) using the same name.
const LOGIN_ITEM = { path: process.execPath, args: ['--hidden'] };
const LOGIN_ITEM_NAME = 'EntreCloud Desk';
const startedAtLogin = process.argv.includes('--hidden');
const FIND_WIDTH = 420;
const FIND_HEIGHT = 56;

let win = null;          // window; its own webContents renders the tab bar (shell.html)
let tabs = [];           // [{ id, view, title, favicon, loading, lastFailedUrl }]
let activeTab = null;
let setupView = null;    // full-window overlay with the "connect to instance" screen
let nextTabId = 1;
let windowClosing = false;
const closedTabs = [];   // URLs for Ctrl+Shift+T
const finder = { view: null, tab: null, text: '', visible: false }; // find-in-page bar
let splash = null;       // startup screen: { view, shownAt, timer, hiding }

const viewPreferences = () => ({
  preload: PRELOAD,
  partition: PARTITION,
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  spellcheck: true,
});

// ---------- helpers ----------

function instanceOrigin() {
  const url = config.get('instanceUrl');
  return url ? new URL(url).origin : null;
}

function isInstanceUrl(url) {
  const origin = instanceOrigin();
  if (!origin) return false;
  try {
    return new URL(url).origin === origin;
  } catch {
    return false;
  }
}

function openExternal(url) {
  try {
    const { protocol } = new URL(url);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(protocol)) shell.openExternal(url);
  } catch {
    /* ignore malformed */
  }
}

function fromLocalPage(event) {
  return event.senderFrame && event.senderFrame.url.startsWith('file:');
}

function fromShell(event) {
  return win && !win.isDestroyed() && event.sender === win.webContents;
}

function restoreBounds() {
  const saved = config.get('bounds');
  const fallback = { width: 1366, height: 860 };
  if (!saved) return fallback;
  // Drop the position if it is no longer on any connected display.
  const visible = screen.getAllDisplays().some(({ workArea: a }) =>
    saved.x >= a.x - 50 && saved.y >= a.y - 50 && saved.x < a.x + a.width && saved.y < a.y + a.height);
  return visible ? saved : { width: saved.width, height: saved.height };
}

// ---------- layout ----------

function layout() {
  if (!win || win.isDestroyed()) return;
  const [width, height] = win.getContentSize();
  const tabBounds = { x: 0, y: TAB_BAR_HEIGHT, width, height: Math.max(0, height - TAB_BAR_HEIGHT) };
  for (const t of tabs) t.view.setBounds(tabBounds);
  if (setupView) setupView.setBounds({ x: 0, y: 0, width, height });
  if (splash) splash.view.setBounds({ x: 0, y: 0, width, height });
  if (finder.view) {
    const w = Math.min(FIND_WIDTH, width);
    finder.view.setBounds({ x: Math.max(0, width - w - 24), y: TAB_BAR_HEIGHT, width: w, height: FIND_HEIGHT });
  }
}

// ---------- tabs ----------

function tabUrl(tab) {
  const url = tab.view.webContents.getURL();
  return isInstanceUrl(url) ? url : tab.lastFailedUrl;
}

function updateShell() {
  if (!win || win.isDestroyed()) return;
  const history = activeTab && !activeTab.view.webContents.isDestroyed()
    ? activeTab.view.webContents.navigationHistory : null;
  win.webContents.send('tabs:update', {
    activeId: activeTab ? activeTab.id : null,
    tabs: tabs.map(({ id, title, favicon, loading }) => ({ id, title, favicon, loading })),
    nav: {
      canGoBack: !!(history && history.canGoBack()),
      canGoForward: !!(history && history.canGoForward()),
      loading: !!(activeTab && activeTab.loading),
    },
  });
  win.setTitle(activeTab ? `${activeTab.title} – ${app.getName()}` : app.getName());
}

function loadInTab(tab, url) {
  const origin = instanceOrigin();
  if (!origin) return;
  tab.lastFailedUrl = null;
  const target = url && isInstanceUrl(url) ? url : origin + '/app';
  tab.view.webContents.loadURL(target).catch(() => {}); // failures handled in did-fail-load
}

/**
 * @param url        page to load (ignored when adopting `webContents`)
 * @param activate   switch to the new tab
 * @param webContents  adopt a webContents Electron created for window.open(), so the page that
 *                     opened it gets a real window handle back (ERPNext's print needs that)
 * @param opener     tab to return to if this one closes itself
 */
function createTab(url, { activate = true, webContents = null, opener = null } = {}) {
  const view = webContents
    ? new WebContentsView({ webContents, webPreferences: viewPreferences() })
    : new WebContentsView({ webPreferences: viewPreferences() });
  view.setBackgroundColor('#ffffff');
  const tab = {
    id: nextTabId++, view, title: t('tab.loading'), favicon: null, loading: true, lastFailedUrl: null, opener,
  };
  const wc = view.webContents;

  // The page closed itself (e.g. ERPNext's print view calls window.close() after printing).
  wc.on('destroyed', () => { if (!windowClosing && tabs.includes(tab)) removeTab(tab, { destroy: false }); });

  wc.on('page-title-updated', (_e, title) => { tab.title = title; updateShell(); });
  wc.on('page-favicon-updated', (_e, icons) => { tab.favicon = icons[0] || null; updateShell(); });
  wc.on('did-start-navigation', (details) => {
    if (!details.isMainFrame || details.isSameDocument) return;
    tab.favicon = null;
    if (finder.tab === tab) hideFind({ refocus: false });
  });
  wc.on('found-in-page', (_e, r) => {
    if (finder.visible && finder.tab === tab) sendFindResult(r.activeMatchOrdinal, r.matches);
  });

  // The page's renderer crashed (or we killed it after a hang): show the error page, or reload.
  wc.on('render-process-gone', (_e, details) => {
    if (windowClosing || details.reason === 'clean-exit') return;
    const url = wc.getURL();
    if (isInstanceUrl(url)) tab.lastFailedUrl = url;
    tab.loading = false;
    if (finder.tab === tab) hideFind({ refocus: false });
    if (tab.reloadAfterCrash) {
      tab.reloadAfterCrash = false;
      loadInTab(tab, tab.lastFailedUrl);
    } else {
      wc.loadFile(OFFLINE_PAGE, { query: { kind: 'crashed', url: instanceOrigin() || '' } }).catch(() => {});
    }
    updateShell();
  });

  // The page is frozen (e.g. a runaway script): offer Wait / Reload, like Chrome.
  wc.on('unresponsive', async () => {
    if (tab.hangPrompt || windowClosing || !win) return;
    const ctrl = new AbortController();
    tab.hangPrompt = ctrl;
    const onResponsive = () => ctrl.abort(); // closes the dialog if the page recovers
    wc.once('responsive', onResponsive);
    try {
      const { response } = await dialog.showMessageBox(win, {
        type: 'warning',
        buttons: [t('dlg.hang.wait'), t('dlg.hang.reload')],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
        message: t('dlg.hang.message'),
        detail: t('dlg.hang.detail', { title: tab.title }),
        signal: ctrl.signal,
      });
      if (response === 1 && !wc.isDestroyed()) {
        const url = wc.getURL();
        if (isInstanceUrl(url)) tab.lastFailedUrl = url;
        tab.reloadAfterCrash = true;
        wc.forcefullyCrashRenderer();
      }
    } catch {
      /* dialog aborted because the page became responsive */
    } finally {
      tab.hangPrompt = null;
      if (!wc.isDestroyed()) wc.removeListener('responsive', onResponsive);
    }
  });
  wc.on('did-start-loading', () => { tab.loading = true; updateShell(); });
  wc.on('did-navigate', () => updateShell());
  wc.on('did-navigate-in-page', () => updateShell()); // ERPNext routes via pushState
  wc.on('did-stop-loading', () => {
    tab.loading = false;
    updateShell();
    if (splash && tab === activeTab) hideSplash();
  });
  wc.on('did-fail-load', (_e, code, description, failedUrl, isMainFrame) => {
    if (!isMainFrame || code === -3 /* ABORTED, e.g. redirects */ || !isInstanceUrl(failedUrl)) return;
    tab.lastFailedUrl = failedUrl;
    wc.loadFile(OFFLINE_PAGE, { query: { url: instanceOrigin(), error: description } });
  });
  wc.on('before-input-event', handleShortcut);

  win.contentView.addChildView(view);
  if (setupView) win.contentView.addChildView(setupView); // keep overlays on top
  if (splash) win.contentView.addChildView(splash.view);
  view.setVisible(false);
  tabs.push(tab);
  layout();
  if (!webContents) loadInTab(tab, url); // adopted contents are navigated by Electron

  if (activate || !activeTab) activateTab(tab);
  else updateShell();
  return tab;
}

function openTab(url, opts) {
  if (!instanceOrigin()) return showSetup();
  return createTab(url, opts);
}

function activateTab(tab) {
  if (finder.visible && finder.tab !== tab) hideFind({ refocus: false });
  activeTab = tab;
  for (const t of tabs) t.view.setVisible(t === tab);
  if (!setupView) tab.view.webContents.focus();
  updateShell();
}

function destroyTab(tab) {
  if (win && !win.isDestroyed()) win.contentView.removeChildView(tab.view);
  if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close();
}

function removeTab(tab, { destroy = true } = {}) {
  const idx = tabs.indexOf(tab);
  if (idx === -1) return;
  if (destroy) {
    const url = tabUrl(tab);
    if (url) {
      closedTabs.push(url);
      if (closedTabs.length > 20) closedTabs.shift();
    }
  }
  if (finder.tab === tab) hideFind({ refocus: false });
  tabs.splice(idx, 1);
  if (destroy) destroyTab(tab);
  else if (win && !win.isDestroyed()) win.contentView.removeChildView(tab.view);
  for (const t of tabs) if (t.opener === tab) t.opener = null;

  if (!win || win.isDestroyed()) return;
  if (!tabs.length) {
    activeTab = null;
    openTab(); // never leave the window empty
  } else if (activeTab === tab) {
    activateTab(tab.opener && tabs.includes(tab.opener) ? tab.opener : tabs[Math.min(idx, tabs.length - 1)]);
  } else {
    updateShell();
  }
}

function closeTab(tab) {
  removeTab(tab);
}

function closeAllTabs() {
  hideFind({ refocus: false });
  const old = tabs;
  tabs = []; // empty first so the 'destroyed' handlers below ignore these tabs
  activeTab = null;
  for (const t of old) destroyTab(t);
}

function reopenClosedTab() {
  const url = closedTabs.pop();
  if (url) openTab(url);
}

/** Back / forward / reload / stop / home on the active tab. */
function navigate(action) {
  const tab = activeTab;
  if (!tab || tab.view.webContents.isDestroyed()) return;
  const wc = tab.view.webContents;
  const history = wc.navigationHistory;
  switch (action) {
    case 'back': if (history.canGoBack()) history.goBack(); break;
    case 'forward': if (history.canGoForward()) history.goForward(); break;
    case 'reload':
      if (tab.lastFailedUrl) loadInTab(tab, tab.lastFailedUrl); // offline page: retry the real URL
      else wc.reload();
      break;
    case 'stop': wc.stop(); break;
    case 'home': loadInTab(tab); break;
    default: break;
  }
}

function cycleTab(delta) {
  if (tabs.length < 2) return;
  const idx = tabs.indexOf(activeTab);
  activateTab(tabs[(idx + delta + tabs.length) % tabs.length]);
}

function showTabMenu(tab) {
  const idx = tabs.indexOf(tab);
  Menu.buildFromTemplate([
    { label: t('tab.new'), accelerator: 'Ctrl+T', registerAccelerator: false, click: () => openTab() },
    { type: 'separator' },
    { label: t('tab.reload'), click: () => (tab.lastFailedUrl ? loadInTab(tab, tab.lastFailedUrl) : tab.view.webContents.reload()) },
    { label: t('tab.duplicate'), click: () => openTab(tabUrl(tab)) },
    { type: 'separator' },
    { label: t('tab.close'), accelerator: 'Ctrl+W', registerAccelerator: false, click: () => closeTab(tab) },
    {
      label: t('tab.closeOthers'),
      enabled: tabs.length > 1,
      click: () => tabs.filter((t) => t !== tab).forEach(closeTab),
    },
    {
      label: t('tab.closeRight'),
      enabled: idx < tabs.length - 1,
      click: () => tabs.slice(idx + 1).forEach(closeTab),
    },
  ]).popup({ window: win });
}

// Restore the tabs that were open last time (only for the same instance).
function restoreSession() {
  const s = config.get('session');
  const urls = s && s.origin === instanceOrigin() ? (s.urls || []).filter(isInstanceUrl) : [];
  if (!urls.length) return openTab();
  urls.forEach((url) => createTab(url, { activate: false }));
  activateTab(tabs[Math.min(Math.max(s.active || 0, 0), tabs.length - 1)]);
}

function saveSession() {
  config.set('session', {
    origin: instanceOrigin(),
    urls: tabs.map(tabUrl).filter(Boolean),
    active: Math.max(tabs.indexOf(activeTab), 0),
  });
}

// ---------- find in page ----------

function ensureFindView() {
  if (finder.view) return finder.view;
  const view = new WebContentsView({
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  view.setBackgroundColor('#00000000'); // transparent around the rounded bar
  view.setVisible(false);
  view.webContents.on('before-input-event', handleShortcut);
  view.webContents.on('render-process-gone', () => {
    if (win && !win.isDestroyed()) win.contentView.removeChildView(view);
    finder.view = null;
    finder.visible = false;
  });
  view.webContents.loadFile(FIND_PAGE);
  finder.view = view;
  return view;
}

function sendFindResult(active, total) {
  if (finder.view && !finder.view.webContents.isDestroyed()) {
    finder.view.webContents.send('find:result', { active, total });
  }
}

function runFind(text, { forward = true, newSession = true } = {}) {
  const tab = finder.tab;
  if (!tab || tab.view.webContents.isDestroyed()) return;
  const wc = tab.view.webContents;
  if (!text) {
    wc.stopFindInPage('clearSelection');
    sendFindResult(0, 0);
    return;
  }
  wc.findInPage(text, { forward, findNext: newSession });
}

function showFind() {
  if (!win || win.isDestroyed() || !activeTab || setupView) return;
  const view = ensureFindView();
  finder.tab = activeTab;
  finder.visible = true;
  win.contentView.addChildView(view); // bring to top
  view.setVisible(true);
  layout();
  const focus = () => {
    if (finder.view !== view || !finder.visible) return;
    view.webContents.focus();
    view.webContents.send('find:show');
    if (finder.text) runFind(finder.text); // re-highlight the previous search
  };
  if (view.webContents.isLoading()) view.webContents.once('did-finish-load', focus);
  else focus();
}

/** keepSelection: leave the current match selected (when the user closes the bar). */
function hideFind({ keepSelection = false, refocus = true } = {}) {
  if (!finder.visible) return;
  const tab = finder.tab;
  finder.visible = false;
  finder.tab = null;
  if (tab && !tab.view.webContents.isDestroyed()) {
    tab.view.webContents.stopFindInPage(keepSelection ? 'keepSelection' : 'clearSelection');
  }
  if (finder.view) finder.view.setVisible(false);
  if (refocus && activeTab && !activeTab.view.webContents.isDestroyed()) activeTab.view.webContents.focus();
}

// ---------- startup screen ----------

function showSplash() {
  const view = new WebContentsView({
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  view.setBackgroundColor('#f4f5f7');
  win.setBackgroundColor('#f4f5f7'); // no grey frame before the splash paints
  win.contentView.addChildView(view);
  splash = { view, shownAt: Date.now(), timer: setTimeout(hideSplash, SPLASH_MAX_MS), hiding: false };
  layout();
  view.webContents.loadFile(SPLASH_PAGE);
}

function hideSplash() {
  if (!splash || splash.hiding) return;
  const s = splash;
  s.hiding = true;
  clearTimeout(s.timer);
  const remove = () => {
    if (win && !win.isDestroyed()) {
      win.contentView.removeChildView(s.view);
      win.setBackgroundColor('#e8eaed');
    }
    if (!s.view.webContents.isDestroyed()) s.view.webContents.close();
    if (splash === s) splash = null;
    if (activeTab && !setupView && !activeTab.view.webContents.isDestroyed()) activeTab.view.webContents.focus();
  };
  setTimeout(() => {
    if (s.view.webContents.isDestroyed()) return remove();
    s.view.webContents.send('splash:hide'); // fade out, then remove
    setTimeout(remove, SPLASH_FADE_MS);
  }, Math.max(0, SPLASH_MIN_MS - (Date.now() - s.shownAt)));
}

// ---------- setup overlay ----------

function showSetup() {
  if (setupView) return setupView.webContents.focus();
  hideFind({ refocus: false });
  hideSplash();
  setupView = new WebContentsView({ webPreferences: viewPreferences() });
  setupView.setBackgroundColor('#f4f5f7');
  win.contentView.addChildView(setupView);
  layout();
  setupView.webContents.loadFile(SETUP_PAGE);
  setupView.webContents.focus();
}

function hideSetup() {
  if (!setupView) return;
  win.contentView.removeChildView(setupView);
  setupView.webContents.close();
  setupView = null;
  if (activeTab) activeTab.view.webContents.focus();
}

// ---------- keyboard shortcuts (handled for the tab bar and every tab) ----------

function handleShortcut(event, input) {
  if (input.type !== 'keyDown' || setupView || !win) return;
  const key = input.key;
  const lower = key.toLowerCase();
  const ctrl = input.control && !input.alt && !input.meta;
  const wc = activeTab && activeTab.view.webContents;
  let action = null;

  if (key === 'F5') {
    action = () => (input.control ? wc && wc.reloadIgnoringCache() : navigate('reload'));
  } else if (key === 'F3' && !input.control && !input.alt) {
    action = () => (finder.visible
      ? runFind(finder.text, { forward: !input.shift, newSession: false })
      : showFind());
  } else if (key === 'Escape' && finder.visible && !input.control && !input.alt && !input.shift) {
    action = () => hideFind({ keepSelection: true });
  } else if (ctrl) {
    if (lower === 'f' && !input.shift) action = showFind;
    else if (lower === 't') action = input.shift ? reopenClosedTab : () => openTab();
    else if (lower === 'w' && !input.shift) action = () => activeTab && closeTab(activeTab);
    else if (key === 'Tab') action = () => cycleTab(input.shift ? -1 : 1);
    else if (key === 'PageDown' && !input.shift) action = () => cycleTab(1);
    else if (key === 'PageUp' && !input.shift) action = () => cycleTab(-1);
    else if (/^[1-9]$/.test(key) && !input.shift) {
      const n = Number(key);
      action = () => { const t = n === 9 ? tabs[tabs.length - 1] : tabs[n - 1]; if (t) activateTab(t); };
    } else if (lower === 'r') action = () => (input.shift ? wc && wc.reloadIgnoringCache() : navigate('reload'));
    else if (lower === 'i' && input.shift) action = () => wc && wc.toggleDevTools();
    else if (key === '=' || key === '+') action = () => wc && wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 5));
    else if (key === '-' || key === '_') action = () => wc && wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3));
    else if (key === '0') action = () => wc && wc.setZoomLevel(0);
  }

  if (action) {
    event.preventDefault();
    action();
  }
}

// ---------- window ----------

function createWindow() {
  win = new BrowserWindow({
    ...restoreBounds(),
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true, // press Alt to show the menu
    backgroundColor: '#e8eaed',
    title: app.getName(),
    icon: APP_ICON,
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false },
  });

  // Started by Windows at login: open minimized to the taskbar, and only restore the saved
  // maximized state once the user brings the window up.
  let userHasSeenWindow = !startedAtLogin;
  if (config.get('maximized') && !startedAtLogin) win.maximize();
  const reveal = () => (startedAtLogin ? win.minimize() : win.show());
  win.once('ready-to-show', () => {
    // With a startup screen, show the window once it has loaded, so the first thing seen is the splash.
    const sw = splash && splash.view.webContents;
    if (sw && !sw.isDestroyed() && sw.isLoading()) sw.once('did-finish-load', reveal);
    else reveal();
  });
  if (startedAtLogin) {
    win.once('restore', () => {
      userHasSeenWindow = true;
      if (config.get('maximized')) win.maximize();
    });
  }
  win.on('page-title-updated', (e) => e.preventDefault()); // title follows the active tab
  for (const ev of ['resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) win.on(ev, layout);

  win.on('close', () => {
    windowClosing = true;
    saveSession();
    if (userHasSeenWindow) {
      config.set('maximized', win.isMaximized());
      if (!win.isMaximized() && !win.isMinimized()) config.set('bounds', win.getBounds());
    }
  });
  win.on('closed', () => {
    win = null;
    tabs = [];
    activeTab = null;
    setupView = null;
    Object.assign(finder, { view: null, tab: null, visible: false });
    if (splash) clearTimeout(splash.timer);
    splash = null;
  });

  win.on('app-command', (_e, command) => {
    if (command === 'browser-backward') navigate('back');
    else if (command === 'browser-forward') navigate('forward');
    else if (command === 'browser-refresh') navigate('reload');
    else if (command === 'browser-home') navigate('home');
  });

  win.webContents.on('before-input-event', handleShortcut);
  // If the tab bar's renderer dies, just reload it; it asks for the tab state again.
  win.webContents.on('render-process-gone', (_e, details) => {
    if (!windowClosing && details.reason !== 'clean-exit') win.webContents.reload();
  });
  win.loadFile(SHELL_PAGE);

  if (instanceOrigin()) {
    restoreSession();
    showSplash();
  } else {
    showSetup();
  }
}

// ---------- security & behaviour for every webContents ----------

function attachContextMenu(contents) {
  contents.on('context-menu', (_e, p) => {
    const items = [];
    if (p.misspelledWord) {
      for (const s of p.dictionarySuggestions.slice(0, 5)) {
        items.push({ label: s, click: () => contents.replaceMisspelling(s) });
      }
      if (items.length) items.push({ type: 'separator' });
    }
    if (p.linkURL && /^https?:/i.test(p.linkURL)) {
      if (isInstanceUrl(p.linkURL)) {
        items.push({ label: t('ctx.openLinkTab'), click: () => openTab(p.linkURL) });
      }
      items.push(
        { label: t('ctx.openLinkBrowser'), click: () => openExternal(p.linkURL) },
        { label: t('ctx.copyLink'), click: () => clipboard.writeText(p.linkURL) },
        { type: 'separator' },
      );
    }
    if (p.isEditable) {
      items.push(
        { role: 'undo', label: t('menu.undo'), enabled: p.editFlags.canUndo },
        { role: 'redo', label: t('menu.redo'), enabled: p.editFlags.canRedo },
        { type: 'separator' },
        { role: 'cut', label: t('menu.cut'), enabled: p.editFlags.canCut },
        { role: 'copy', label: t('menu.copy'), enabled: p.editFlags.canCopy },
        { role: 'paste', label: t('menu.paste'), enabled: p.editFlags.canPaste },
        { role: 'selectAll', label: t('menu.selectAll') },
      );
    } else if (p.selectionText && p.selectionText.trim()) {
      items.push({ role: 'copy', label: t('menu.copy') });
    }
    while (items.length && items[items.length - 1].type === 'separator') items.pop();
    if (!items.length) return;
    Menu.buildFromTemplate(items).popup({ window: BrowserWindow.fromWebContents(contents) || win });
  });
}

app.on('web-contents-created', (_e, contents) => {
  // Keep navigation inside the ERPNext instance; everything else goes to the browser.
  contents.on('will-navigate', (event, url) => {
    if (isInstanceUrl(url)) return;
    event.preventDefault();
    openExternal(url);
  });

  contents.setWindowOpenHandler(({ url, disposition }) => {
    // Blank popups are used by Frappe to write & print reports (window.open() + document.write).
    if (!url || url === 'about:blank') {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          webPreferences: {
            preload: PRELOAD, partition: PARTITION, contextIsolation: true, sandbox: true, nodeIntegration: false,
          },
        },
      };
    }
    // Same-instance links (print view, Ctrl+click, "open in new tab") become tabs.
    // We let Electron create the webContents and adopt it, so window.open() returns a real
    // handle; denying it makes ERPNext show "Please enable pop-ups".
    if (isInstanceUrl(url) && win && !win.isDestroyed()) {
      const opener = tabs.find((t) => t.view.webContents === contents) || null;
      return {
        action: 'allow',
        // Same preferences as normal tabs (incl. the preload that routes window.print()).
        overrideBrowserWindowOptions: { webPreferences: viewPreferences() },
        createWindow: (options) => {
          const tab = createTab(url, {
            activate: disposition !== 'background-tab',
            webContents: options.webContents,
            opener,
          });
          return tab.view.webContents;
        },
      };
    }
    openExternal(url);
    return { action: 'deny' };
  });

  contents.on('will-attach-webview', (event) => event.preventDefault());
  attachContextMenu(contents);
});

// ---------- IPC: tab bar (shell.html) ----------

const findTab = (id) => tabs.find((t) => t.id === id);

ipcMain.on('tabs:ready', (e) => { if (fromShell(e)) updateShell(); });
ipcMain.on('tabs:new', (e) => { if (fromShell(e)) openTab(); });
ipcMain.on('tabs:activate', (e, id) => { const t = fromShell(e) && findTab(id); if (t) activateTab(t); });
ipcMain.on('tabs:close', (e, id) => { const t = fromShell(e) && findTab(id); if (t) closeTab(t); });
ipcMain.on('tabs:nav', (e, action) => { if (fromShell(e)) navigate(action); });
ipcMain.on('tabs:move', (e, id, index) => {
  const t = fromShell(e) && findTab(id);
  if (!t || !Number.isInteger(index)) return;
  tabs.splice(tabs.indexOf(t), 1);
  tabs.splice(Math.min(Math.max(index, 0), tabs.length), 0, t);
  updateShell();
});
ipcMain.on('tabs:context',(e, id) => { const t = fromShell(e) && findTab(id); if (t) showTabMenu(t); });

// ---------- IPC: translations for local pages (sync, read once at page load) ----------

ipcMain.on('i18n:bundle', (event) => {
  event.returnValue = fromLocalPage(event) ? i18n.bundle() : { lang: 'en', strings: {} };
});

// ---------- IPC: find bar ----------

const fromFindBar = (e) => finder.view && e.sender === finder.view.webContents;
ipcMain.on('find:query', (e, text) => {
  if (!fromFindBar(e)) return;
  finder.text = String(text || '');
  runFind(finder.text);
});
ipcMain.on('find:step', (e, forward) => {
  if (fromFindBar(e)) runFind(finder.text, { forward: !!forward, newSession: false });
});
ipcMain.on('find:close', (e) => { if (fromFindBar(e)) hideFind({ keepSelection: true }); });

// ---------- IPC: print (window.print() from ERPNext pages) ----------

ipcMain.handle('desk:print', (event) => {
  if (fromLocalPage(event)) return;
  const src = event.sender;
  return printing.open(src, BrowserWindow.fromWebContents(src) || win);
});

// ---------- IPC: setup / offline pages ----------

ipcMain.handle('desk:get-config', (event) => {
  if (!fromLocalPage(event)) return null;
  const instanceUrl = instanceOrigin();
  return {
    instanceUrl,
    version: app.getVersion(),
    // From a pre-configured installer; only offered while nothing is set up yet.
    provisioned: instanceUrl ? null : provisionedAddress(),
  };
});

ipcMain.handle('desk:connect', async (event, input) => {
  if (!fromLocalPage(event)) return { ok: false, error: t('err.notAllowed') };
  try {
    const previous = instanceOrigin();
    const origin = await resolveInstance(input);
    config.set('instanceUrl', origin);
    // Defer so the reply reaches the setup page before it is closed.
    setTimeout(() => {
      hideSetup();
      if (origin !== previous || !tabs.length) {
        closeAllTabs();
        openTab();
      }
    }, 0);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof InstanceError ? err.message : t('err.generic') };
  }
});

ipcMain.on('desk:cancel-setup', (event) => {
  if (!fromLocalPage(event) || !instanceOrigin()) return;
  hideSetup();
  if (!tabs.length) openTab();
});

ipcMain.on('desk:retry', (event) => {
  if (!fromLocalPage(event)) return;
  const tab = tabs.find((t) => t.view.webContents === event.sender);
  if (tab) loadInTab(tab, tab.lastFailedUrl);
});

ipcMain.on('desk:change-instance', (event) => {
  if (fromLocalPage(event)) showSetup();
});

// ---------- menu ----------

async function signOutAndClear() {
  const { response } = await dialog.showMessageBox(win, {
    type: 'question',
    buttons: [t('dlg.signOut.button'), t('dlg.cancel')],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
    message: t('dlg.signOut.message'),
    detail: t('dlg.signOut.detail'),
  });
  if (response !== 0) return;
  await session.fromPartition(PARTITION).clearStorageData();
  await session.fromPartition(PARTITION).clearCache();
  closedTabs.length = 0;
  closeAllTabs();
  openTab();
}

function autoStartEnabled() {
  if (!app.isPackaged) return false;
  // Look our entry up by name; also reflects it being disabled in Task Manager > Startup.
  const settings = app.getLoginItemSettings(LOGIN_ITEM);
  return (settings.launchItems || []).some((item) => item.name === LOGIN_ITEM_NAME && item.enabled);
}

function setAutoStart(enabled) {
  if (!app.isPackaged) return; // never register the development Electron binary
  app.setLoginItemSettings({ ...LOGIN_ITEM, name: LOGIN_ITEM_NAME, openAtLogin: enabled });
  config.set('autoStart', enabled);
  buildMenu();
}

/** On by default after install; afterwards the user's choice is kept. */
function initAutoStart() {
  if (app.isPackaged && config.get('autoStart') === undefined) setAutoStart(true);
}

async function setLanguage(pref) {
  if (pref === i18n.preference()) return;
  config.set('language', pref);
  const { response } = await dialog.showMessageBox(win, {
    type: 'question',
    buttons: [t('dlg.language.restart'), t('dlg.language.later')],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
    message: t('dlg.language.message'),
    detail: t('dlg.language.detail'),
  });
  if (response !== 0) return;
  app.relaunch();
  if (win) win.close(); // saves the open tabs, then the app quits and relaunches
  else app.quit();
}

function buildMenu() {
  const wc = () => activeTab && activeTab.view.webContents;
  // Accelerators below are display-only; the keys are handled in handleShortcut().
  const shortcut = (accelerator) => ({ accelerator, registerAccelerator: false });
  const langItem = (value, label) => ({
    label,
    type: 'radio',
    checked: i18n.preference() === value,
    click: () => setLanguage(value),
  });
  const template = [
    {
      label: t('menu.file'),
      submenu: [
        { label: t('tab.new'), ...shortcut('Ctrl+T'), click: () => win && openTab() },
        { label: t('tab.reopen'), ...shortcut('Ctrl+Shift+T'), click: () => win && reopenClosedTab() },
        { label: t('tab.close'), ...shortcut('Ctrl+W'), click: () => activeTab && closeTab(activeTab) },
        { type: 'separator' },
        { label: t('menu.changeInstance'), click: () => win && showSetup() },
        { label: t('menu.signOut'), click: () => win && signOutAndClear() },
        { type: 'separator' },
        {
          label: t('menu.autoStart'),
          type: 'checkbox',
          checked: autoStartEnabled(),
          enabled: app.isPackaged,
          click: (item) => setAutoStart(item.checked),
        },
        { type: 'separator' },
        { role: 'quit', label: t('menu.quit') },
      ],
    },
    {
      label: t('menu.edit'),
      submenu: [
        { role: 'undo', label: t('menu.undo') },
        { role: 'redo', label: t('menu.redo') },
        { type: 'separator' },
        { role: 'cut', label: t('menu.cut') },
        { role: 'copy', label: t('menu.copy') },
        { role: 'paste', label: t('menu.paste') },
        { role: 'selectAll', label: t('menu.selectAll') },
        { type: 'separator' },
        { label: t('menu.find'), ...shortcut('Ctrl+F'), click: () => showFind() },
      ],
    },
    {
      label: t('menu.view'),
      submenu: [
        { label: t('menu.reload'), ...shortcut('Ctrl+R'), click: () => navigate('reload') },
        { label: t('menu.forceReload'), ...shortcut('Ctrl+Shift+R'), click: () => wc()?.reloadIgnoringCache() },
        { label: t('menu.devtools'), ...shortcut('Ctrl+Shift+I'), click: () => wc()?.toggleDevTools() },
        { type: 'separator' },
        { label: t('menu.actualSize'), ...shortcut('Ctrl+0'), click: () => wc()?.setZoomLevel(0) },
        { label: t('menu.zoomIn'), ...shortcut('Ctrl+='), click: () => wc() && wc().setZoomLevel(Math.min(wc().getZoomLevel() + 0.5, 5)) },
        { label: t('menu.zoomOut'), ...shortcut('Ctrl+-'), click: () => wc() && wc().setZoomLevel(Math.max(wc().getZoomLevel() - 0.5, -3)) },
        { type: 'separator' },
        { role: 'togglefullscreen', label: t('menu.fullscreen') },
      ],
    },
    {
      label: t('menu.go'),
      submenu: [
        { label: t('menu.back'), accelerator: 'Alt+Left', click: () => navigate('back') },
        { label: t('menu.forward'), accelerator: 'Alt+Right', click: () => navigate('forward') },
        { label: t('menu.home'), accelerator: 'Alt+Home', click: () => navigate('home') },
        { type: 'separator' },
        { label: t('tab.next'), ...shortcut('Ctrl+Tab'), click: () => cycleTab(1) },
        { label: t('tab.previous'), ...shortcut('Ctrl+Shift+Tab'), click: () => cycleTab(-1) },
      ],
    },
    {
      label: t('menu.help'),
      submenu: [
        {
          label: t('menu.language'),
          submenu: [
            langItem('auto', t('menu.languageAuto')),
            { type: 'separator' },
            langItem('pt', 'Português'),
            langItem('en', 'English'),
          ],
        },
        { label: t('menu.checkUpdates'), click: () => updater.check({ manual: true }) },
        { type: 'separator' },
        {
          label: t('menu.about', { name: app.getName() }),
          click: () => dialog.showMessageBox(win, {
            type: 'info',
            message: app.getName(),
            detail: t('dlg.about.detail', {
              version: app.getVersion(),
              electron: process.versions.electron,
              url: instanceOrigin() || t('dlg.about.notSet'),
            }),
          }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------- lifecycle ----------

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.setAppUserModelId('com.entrecloud.desk'); // needed for Windows notifications

  app.whenReady().then(() => {
    printing.init(PRELOAD);
    initAutoStart();
    buildMenu();
    createWindow();
    updater.init({ getWindow: () => win });
  });

  app.on('window-all-closed', () => app.quit());
}
