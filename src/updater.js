// Auto-updates. The installed app checks the release feed configured under "publish" in
// package.json (written into the app as app-update.yml at build time), downloads new versions
// in the background and asks the user to restart. If they choose "Later", the update is
// installed when they quit.
const { app, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const { t } = require('./i18n');

const FIRST_CHECK_DELAY = 10 * 1000;         // let the app settle first
const CHECK_INTERVAL = 4 * 60 * 60 * 1000;   // then every 4 hours

let autoUpdater = null;
let getWindow = () => null;
let manualCheck = false;   // show "up to date" / errors only when the user asked
let promptedVersion = null;

// Small rotating-free log in %APPDATA%\EntreCloud Desk\logs\updater.log, useful for support.
function makeLogger() {
  const file = path.join(app.getPath('userData'), 'logs', 'updater.log');
  const write = (level, args) => {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (fs.existsSync(file) && fs.statSync(file).size > 1024 * 1024) fs.renameSync(file, file + '.old');
      fs.appendFileSync(file, `${new Date().toISOString()} ${level} ${args.map(String).join(' ')}\n`);
    } catch {
      /* logging must never break the app */
    }
  };
  return {
    info: (...a) => write('INFO ', a),
    warn: (...a) => write('WARN ', a),
    error: (...a) => write('ERROR', a),
    debug: () => {},
  };
}

function message(options) {
  const win = getWindow();
  return win ? dialog.showMessageBox(win, { noLink: true, ...options }) : dialog.showMessageBox({ noLink: true, ...options });
}

async function promptRestart(version) {
  if (promptedVersion === version) return;
  promptedVersion = version;
  const { response } = await message({
    type: 'info',
    buttons: [t('upd.restart'), t('upd.later')],
    defaultId: 0,
    cancelId: 1,
    message: t('upd.readyMessage'),
    detail: t('upd.readyDetail', { version }),
  });
  if (response === 0) {
    // Closes the window normally first (so open tabs are saved), then runs the installer
    // silently and relaunches the app.
    setImmediate(() => autoUpdater.quitAndInstall(true, true));
  }
}

async function check({ manual = false } = {}) {
  if (!autoUpdater) {
    if (manual) {
      await message({ type: 'info', buttons: [t('upd.ok')], message: t('menu.checkUpdates').replace('…', ''), detail: t('upd.devOnly') });
    }
    return;
  }
  manualCheck = manual;
  try {
    await autoUpdater.checkForUpdates();
  } catch {
    /* reported through the 'error' event */
  }
}

/**
 * @param opts.getWindow  returns the main window (parent for dialogs)
 */
function init(opts = {}) {
  getWindow = opts.getWindow || getWindow;

  // Updates only make sense for the installed app. For local testing, a dev-app-update.yml
  // in the project folder makes `npm start` check that feed too.
  const devConfig = path.join(app.getAppPath(), 'dev-app-update.yml');
  if (!app.isPackaged && !fs.existsSync(devConfig)) return;

  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.logger = makeLogger();
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.disableWebInstaller = true; // we ship the full installer only
  if (!app.isPackaged) autoUpdater.forceDevUpdateConfig = true;

  autoUpdater.on('update-available', (info) => {
    if (manualCheck) {
      manualCheck = false;
      message({
        type: 'info',
        buttons: [t('upd.ok')],
        message: t('upd.downloading'),
        detail: t('upd.downloadingDetail', { version: info.version }),
      });
    }
  });

  autoUpdater.on('update-not-available', () => {
    if (!manualCheck) return;
    manualCheck = false;
    message({
      type: 'info',
      buttons: [t('upd.ok')],
      message: t('upd.upToDate'),
      detail: t('upd.upToDateDetail', { name: app.getName(), version: app.getVersion() }),
    });
  });

  autoUpdater.on('update-downloaded', (info) => promptRestart(info.version));

  autoUpdater.on('error', (err) => {
    // Background checks fail quietly (offline, feed not set up yet…); manual ones explain.
    if (!manualCheck) return;
    manualCheck = false;
    message({
      type: 'warning',
      buttons: [t('upd.ok')],
      message: t('upd.error'),
      detail: String((err && err.message) || err).split('\n')[0],
    });
  });

  setTimeout(() => check(), FIRST_CHECK_DELAY);
  setInterval(() => check(), CHECK_INTERVAL).unref?.();
}

module.exports = { init, check };
