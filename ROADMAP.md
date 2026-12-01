# EntreCloud Desk — Roadmap

Desktop app (Electron, Windows) that lets each customer install EntreCloud Desk, enter their
ERPNext address once, and work in it like a native app.

_Last updated: 2026-12-01 · current version: 0.1.0_

---

## ✅ Done

- **Setup screen**: customer enters the instance address; it is checked against `/api/method/ping`
  and remembered. *Ficheiro → Mudar de instância…* to change it.
- **Login** through ERPNext's own login page (2FA, password reset, SSO work); users stay logged in.
- **Tabs**: open in new tab (Ctrl+click, middle-click, right-click), drag to reorder, right-click
  menu, Ctrl+T / Ctrl+W / Ctrl+Shift+T / Ctrl+Tab / Ctrl+1–9, tabs restored on restart.
- **Navigation buttons**: back, forward, reload/stop, home; mouse side buttons.
- **Printing**: own print preview (printer, pages, copies, orientation, colour, Save as PDF),
  prints directly to the chosen printer. PDFs open in a tab.
- **Find in page** (Ctrl+F, F3, Enter / Shift+Enter, Esc).
- **Portuguese / English** interface, following Windows (override in *Ajuda → Idioma*).
- **Crash & freeze recovery**: "page stopped working" screen with Reload; Wait/Reload dialog for
  frozen pages; offline screen with automatic retry.
- **Branding**: icon from `icon-logo.png` (`npm run icons`), logo on setup screen, brand colours.
- **Auto-updates**: background download + "Reiniciar agora / Mais tarde" prompt,
  *Ajuda → Procurar atualizações…*, log in `%APPDATA%\EntreCloud Desk\logs\updater.log`.

---

## 🔴 Pending — before giving the app to customers

- [ ] **Connect auto-updates to GitHub**
  - [ ] Create a **public** GitHub repo for installers only (e.g. `entrecloud-desk-releases`).
        Source code can stay private elsewhere.
  - [ ] Replace `"owner": "OWNER"` in `package.json` → `build.publish` with the GitHub user/organisation.
  - [ ] Create a GitHub token (`repo` scope) and set it on the release machine: `setx GH_TOKEN <token>`.
  - [ ] Build the first installer **after** this is filled in — the update address is fixed inside
        each build, so installs from earlier builds won't update themselves.
- [ ] **Commit everything to git** (nothing is committed yet).
- [ ] **Test on the real instance**: printing to a real printer (paper size, margins), Save as PDF,
      Ctrl+click / print view tabs, find, Portuguese texts.
- [ ] **Decide on code signing** (see below). Until then, customers click
      *More info → Run anyway* once at first install; updates install silently.

### Releasing a new version

1. Bump `"version"` in `package.json` (e.g. `0.1.0` → `0.2.0`).
2. `npm run release` — builds the installer and uploads it to GitHub Releases.
3. Installed apps pick it up within ~4 hours (or via *Procurar atualizações…*).

Other commands: `npm start` (run in dev), `npm run dist` (build installer without publishing),
`npm run pack` (quick unpacked build), `npm run icons` (regenerate icons from the logo).

---

## 🟠 Next

- [ ] **Code signing** — removes the "Windows protected your PC" warning on install.
  - Check if the company qualifies for **Microsoft Trusted Signing** (cheapest, if eligible).
  - Otherwise an **OV certificate with cloud signing** (Certum, SSL.com, Sectigo, DigiCert…).
  - Company verification takes days to weeks — start early.
  - Free alternative: publish through the **Microsoft Store** (Microsoft signs it).
  - Once signing starts, every release must be signed by the same company name.
- [ ] **Pre-configured installers** — one installer per customer with their ERPNext address built in
      (or a `--instance=` option), so users skip the setup screen.

---

## 🟢 Future

### Native experience
- [ ] **Windows notifications** for ERPNext mentions, assignments and approvals, plus an unread
      badge on the taskbar icon.
- [ ] **Silent printing for POS / receipts** — straight to a thermal printer, no preview, with a
      default printer per print format.
- [ ] **Downloads panel** with recent files, "Abrir" and "Mostrar na pasta".
- [ ] **Tray icon** and **start with Windows**.

### Comfort
- [ ] **Several instances** — quick switcher for users with more than one company/instance.
- [ ] **Loading screen** at startup instead of a blank window.
- [ ] **Session expired** — detect it and return to the login page cleanly.
- [ ] **Dark mode** for the tab bar and app screens.
- [ ] **Zoom indicator** in the tab bar when not at 100%.

### Later / ideas
- [ ] macOS and Linux builds.
- [ ] Crash/error reporting for support.

---

## Notes

- Tabs that share a browser process: reloading a frozen page can also restart the other tab
  in that process (rare).
- Spell-check uses the Windows spell checker and follows the languages installed in Windows.
- Testing tip: keyboard shortcuts can't be simulated through DevTools; trigger them through the
  main-process inspector (`npx electron . --inspect=9229`).
