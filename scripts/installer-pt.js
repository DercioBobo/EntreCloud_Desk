// Adds the European Portuguese (pt_PT) texts that electron-builder's installer is missing,
// e.g. "Installing, please wait..." — otherwise Portuguese Windows shows them in English.
// Runs automatically before every build (predist / prepack / prerelease in package.json).
// Safe to run repeatedly; only fills in what is missing.
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const file = path.join(__dirname, '..', 'node_modules', 'app-builder-lib', 'templates', 'nsis', 'messages.yml');

const PT_PT = {
  win7Required: 'É necessário o Windows 7 ou superior',
  x64WinRequired: 'É necessário o Windows de 64 bits',
  installing: 'A instalar, por favor aguarde...',
  areYouSureToUninstall: 'Tem a certeza de que pretende desinstalar o ${PRODUCT_NAME}?',
  appClosing: 'A fechar o ${PRODUCT_NAME}...',
};

const messages = yaml.load(fs.readFileSync(file, 'utf8'));
const added = [];
for (const [id, text] of Object.entries(PT_PT)) {
  if (messages[id] && !messages[id].pt_PT) {
    messages[id].pt_PT = text;
    added.push(id);
  }
}
const stillMissing = Object.keys(messages).filter((id) => !messages[id].pt_PT);

if (added.length) fs.writeFileSync(file, yaml.dump(messages, { lineWidth: -1 }));
console.log(`installer pt_PT texts: ${added.length ? 'added ' + added.join(', ') : 'already complete'}`
  + (stillMissing.length ? ` (still missing: ${stillMissing.join(', ')})` : ''));
