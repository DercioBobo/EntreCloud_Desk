// Custom print preview. Electron has no Chrome-style print preview, so window.print() from
// ERPNext pages is routed here: we render the page to PDF for the preview and print silently
// to the printer the user picks.
const { BrowserWindow, ipcMain, dialog } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs/promises');
const path = require('path');
const config = require('./config');
const { t } = require('./i18n');

const PAGE = path.join(__dirname, 'renderer', 'print.html');
const sessions = new Map(); // preview webContents id -> session
let preloadPath = null;

// ---------- helpers ----------

/** Windows default printer, from HKCU\...\Windows "Device" = "Name,winspool,Ne01:" */
function windowsDefaultPrinter() {
  return new Promise((resolve) => {
    execFile('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Windows', '/v', 'Device'],
      { windowsHide: true, timeout: 3000 }, (err, stdout) => {
        if (err) return resolve(null);
        const m = /Device\s+REG_SZ\s+([^\r\n]+)/.exec(stdout);
        resolve(m ? m[1].split(',')[0].trim() : null);
      });
  });
}

function countPages(buf) {
  const m = buf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g);
  return m ? m.length : 0;
}

/** "1-3, 5" -> [{from:0,to:2},{from:4,to:4}] (0-based, inclusive) */
function parseRanges(text) {
  const out = [];
  for (const raw of String(text || '').split(',')) {
    const part = raw.trim();
    if (!part) continue;
    const m = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(part);
    if (!m) throw new Error(t('err.badRange', { part }));
    const from = Number(m[1]);
    const to = m[2] ? Number(m[2]) : from;
    if (from < 1 || to < from) throw new Error(t('err.badRange', { part }));
    out.push({ from: from - 1, to: to - 1 });
  }
  if (!out.length) throw new Error(t('err.enterPages'));
  return out;
}

function rangesToString(ranges) {
  return ranges.map((r) => (r.from === r.to ? `${r.from + 1}` : `${r.from + 1}-${r.to + 1}`)).join(',');
}

async function renderPdf(src, opts) {
  const pdfOpts = { printBackground: true, preferCSSPageSize: true, landscape: !!opts.landscape };
  if (opts.pages === 'custom') pdfOpts.pageRanges = rangesToString(parseRanges(opts.ranges));
  return src.printToPDF(pdfOpts);
}

function friendlyError(err) {
  const msg = String((err && err.message) || err || '');
  if (/page range/i.test(msg)) return t('err.rangeMissing');
  return msg || t('err.generic');
}

function safeFileName(title) {
  return (String(title || 'document').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'document') + '.pdf';
}

// ---------- preview window ----------

/** Opens the preview for `src`. Resolves when the user is done (printed, saved or cancelled). */
function open(src, parent) {
  for (const s of sessions.values()) {
    if (s.src === src) {
      s.win.focus();
      return s.done;
    }
  }

  let resolve;
  const done = new Promise((r) => { resolve = r; });
  const win = new BrowserWindow({
    parent: parent || undefined,
    modal: !!parent,
    width: 1080,
    height: 760,
    minWidth: 780,
    minHeight: 540,
    title: t('print.title'),
    icon: path.join(__dirname, 'assets', 'icon.png'),
    show: false,
    backgroundColor: '#f4f5f7',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      plugins: true, // PDF viewer for the preview
    },
  });
  win.removeMenu();

  const id = win.webContents.id;
  const session = { src, win, done, resolve, holdResolve: false };
  sessions.set(id, session);

  const onSrcGone = () => { if (!win.isDestroyed()) win.close(); };
  src.once('destroyed', onSrcGone);

  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    sessions.delete(id);
    if (!src.isDestroyed()) src.removeListener('destroyed', onSrcGone);
    if (!session.holdResolve) resolve();
  });
  win.loadFile(PAGE);
  return done;
}

function sessionFor(event) {
  return sessions.get(event.sender.id) || null;
}

// ---------- IPC from the preview page ----------

function registerIpc() {
  ipcMain.handle('print:init', async (event) => {
    const s = sessionFor(event);
    if (!s || s.src.isDestroyed()) return null;
    const [printers, systemDefault] = await Promise.all([s.src.getPrintersAsync(), windowsDefaultPrinter()]);
    const names = printers.map((p) => p.name);
    const last = config.get('lastPrinter');
    const preferred = [last, systemDefault].find((n) => n && (n === '__pdf__' || names.includes(n)));
    return {
      title: s.src.getTitle(),
      printers: printers.map((p) => ({ name: p.name, label: p.displayName || p.name })),
      selected: preferred || names[0] || '__pdf__',
    };
  });

  ipcMain.handle('print:render', async (event, opts) => {
    const s = sessionFor(event);
    if (!s || s.src.isDestroyed()) return { error: t('err.docClosed') };
    try {
      const pdf = await renderPdf(s.src, opts || {});
      return { pdf, pages: countPages(pdf) };
    } catch (err) {
      return { error: friendlyError(err) };
    }
  });

  ipcMain.handle('print:submit', async (event, opts = {}) => {
    const s = sessionFor(event);
    if (!s || s.src.isDestroyed()) return { error: t('err.docClosed') };

    try {
      if (opts.destination === '__pdf__') {
        const pdf = await renderPdf(s.src, opts);
        const { canceled, filePath } = await dialog.showSaveDialog(s.win, {
          title: t('print.savePdf'),
          defaultPath: safeFileName(s.src.getTitle()),
          filters: [{ name: 'PDF', extensions: ['pdf'] }],
        });
        if (canceled || !filePath) return { cancelled: true };
        await fs.writeFile(filePath, pdf);
      } else {
        const printOpts = {
          silent: true,
          deviceName: opts.destination,
          printBackground: true,
          landscape: !!opts.landscape,
          color: opts.color !== 'bw',
          copies: Math.min(Math.max(parseInt(opts.copies, 10) || 1, 1), 999),
        };
        if (opts.pages === 'custom') printOpts.pageRanges = parseRanges(opts.ranges);
        await new Promise((res, rej) => {
          s.src.print(printOpts, (ok, reason) => (ok ? res() : rej(new Error(reason || t('err.printFailed')))));
        });
      }
      config.set('lastPrinter', opts.destination);
      s.win.close();
      return { ok: true };
    } catch (err) {
      return { error: friendlyError(err) };
    }
  });

  ipcMain.on('print:cancel', (event) => {
    const s = sessionFor(event);
    if (s) s.win.close();
  });

  // Fall back to the Windows dialog (printer-specific options such as trays or duplex).
  ipcMain.on('print:system', (event) => {
    const s = sessionFor(event);
    if (!s) return;
    s.holdResolve = true; // keep the page open until the system dialog is done
    s.win.close();
    if (s.src.isDestroyed()) return s.resolve();
    s.src.print({ silent: false, printBackground: true }, () => s.resolve());
  });
}

function init(preload) {
  preloadPath = preload;
  registerIpc();
}

module.exports = { init, open };
