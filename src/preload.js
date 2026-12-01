const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'file:') {
  // ---------- translations for the app's own pages ----------
  const { lang, strings } = ipcRenderer.sendSync('i18n:bundle');
  const t = (key, vars) => {
    let s = strings[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
    return s;
  };
  // <el data-i18n="key">, data-i18n-placeholder="key", data-i18n-title="key" (also sets aria-label)
  const applyI18n = () => {
    document.documentElement.lang = lang;
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
    for (const el of document.querySelectorAll('[data-i18n-title]')) {
      el.title = t(el.dataset.i18nTitle);
      el.setAttribute('aria-label', el.title);
    }
  };
  window.addEventListener('DOMContentLoaded', applyI18n);

  // ---------- bridge for the app's own pages (tab bar / setup / offline / print / find) ----------
  contextBridge.exposeInMainWorld('desk', {
    t,
    lang,

    // setup / offline pages
    getConfig: () => ipcRenderer.invoke('desk:get-config'),
    connect: (url) => ipcRenderer.invoke('desk:connect', url),
    cancelSetup: () => ipcRenderer.send('desk:cancel-setup'),
    retry: () => ipcRenderer.send('desk:retry'),
    changeInstance: () => ipcRenderer.send('desk:change-instance'),

    // tab bar
    onTabs: (cb) => ipcRenderer.on('tabs:update', (_e, state) => cb(state)),
    shellReady: () => ipcRenderer.send('tabs:ready'),
    newTab: () => ipcRenderer.send('tabs:new'),
    activateTab: (id) => ipcRenderer.send('tabs:activate', id),
    closeTab: (id) => ipcRenderer.send('tabs:close', id),
    moveTab: (id, index) => ipcRenderer.send('tabs:move', id, index),
    navigate: (action) => ipcRenderer.send('tabs:nav', action),
    tabContext: (id) => ipcRenderer.send('tabs:context', id),

    // startup screen
    splash: {
      onHide: (cb) => ipcRenderer.on('splash:hide', () => cb()),
    },

    // find bar
    find: {
      query: (text) => ipcRenderer.send('find:query', text),
      step: (forward) => ipcRenderer.send('find:step', forward),
      close: () => ipcRenderer.send('find:close'),
      onShow: (cb) => ipcRenderer.on('find:show', () => cb()),
      onResult: (cb) => ipcRenderer.on('find:result', (_e, r) => cb(r)),
    },

    // print preview
    printing: {
      init: () => ipcRenderer.invoke('print:init'),
      render: (opts) => ipcRenderer.invoke('print:render', opts),
      submit: (opts) => ipcRenderer.invoke('print:submit', opts),
      cancel: () => ipcRenderer.send('print:cancel'),
      system: () => ipcRenderer.send('print:system'),
    },
  });
} else {
  // ERPNext pages get nothing exposed. We only replace window.print() so it opens our preview.
  // Like Chrome's print(), the page waits: if it calls window.close() while the preview is open
  // (ERPNext's print view does this), the close happens after the preview is done.
  try {
    contextBridge.executeInMainWorld({
      func: (requestPrint) => {
        const nativeClose = window.close.bind(window);
        let printing = false;
        let closeRequested = false;
        window.print = () => {
          if (printing) return;
          printing = true;
          Promise.resolve(requestPrint()).catch(() => {}).finally(() => {
            printing = false;
            if (closeRequested) nativeClose();
          });
        };
        window.close = () => {
          if (printing) closeRequested = true;
          else nativeClose();
        };
      },
      args: [() => ipcRenderer.invoke('desk:print')],
    });
  } catch {
    /* fall back to the native print dialog */
  }
}
