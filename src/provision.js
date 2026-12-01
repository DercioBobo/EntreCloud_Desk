// Pre-configured installers: the installer writes the address from its file name
// ("EntreCloud-Desk-Setup [erp.acme.co.mz].exe") to provision.txt in the install folder
// (see build/installer.nsh). The setup screen uses it to connect automatically, but only
// while the app has no instance yet — an existing setup is never overridden.
//
// The file stays in the install folder, so every Windows user on a shared PC gets it on
// their own first launch. For testing with `npm start`, put provision.txt in the project root.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

function provisionFile() {
  return app.isPackaged
    ? path.join(path.dirname(process.execPath), 'provision.txt')
    : path.join(app.getAppPath(), 'provision.txt');
}

/** The pre-configured address, or null. */
function provisionedAddress() {
  try {
    const text = fs.readFileSync(provisionFile(), 'utf8').replace(/^﻿/, '').trim();
    // Host names only (that is all a file name can hold); the setup check validates the rest.
    return /^[A-Za-z0-9.-]{1,200}$/.test(text) ? text : null;
  } catch {
    return null;
  }
}

module.exports = { provisionedAddress };
