# EntreCloud Desk

Windows desktop app for EntreCloud ERP. Customers install it, it connects to their instance,
and they work in it like a native app (tabs, printing, auto-updates, starts with Windows).

## Development

Requires Node.js 22+.

```
npm install      # once
npm start        # run the app
```

To test a pre-configured install, put an address (e.g. `erp.acme.co.mz`) in `provision.txt`
in the project root.

## Build the installer for customers

```
npm run dist
```

Output: `dist\EntreCloud-Desk-Setup-<version>.exe`, the only file customers need.
It is a one-click installer: no questions, no admin rights (installs for the current Windows user),
opens the app when done. Texts are in Portuguese, or English on English Windows.

**Pre-configure it per customer** by renaming a copy with their address in square brackets:

```
EntreCloud-Desk-Setup [erp.acme.co.mz].exe
```

On first launch the app connects to that address by itself. Use the host name only (no
`https://`, `/` or ports). If the address is wrong, the user sees the setup screen with it filled in.

The app is not code-signed yet: on first install Windows shows *"Windows protected your PC"*,
so the customer clicks **More info → Run anyway**. Updates install silently.

## Release an update

```
1. Change "version" in package.json   (e.g. 0.1.0 → 0.2.0)
2. npm run release
```

This builds and uploads the new version to GitHub Releases. Installed apps download it in the
background (checked at startup and every 4 hours) and ask the user to restart.

### One-time setup before the first release

Updates are published as GitHub Releases of this (public) repo, `DercioBobo/EntreCloud_Desk`
— already set in `package.json` → `build.publish`.

1. Create a GitHub token with `repo` access (classic) or *Contents: read & write* on this repo
   (fine-grained) and set it on the release machine: `setx GH_TOKEN <token>` (then open a new terminal).

Do this **before** giving installers to customers. The update address is fixed inside each
build, so installs made before it is set won't receive updates.

## Other commands

| Command | What it does |
|---|---|
| `npm run pack` | Quick unpacked build in `dist\win-unpacked` (for testing) |
| `npm run icons` | Regenerate the app icons after changing `icon-logo.png` |

## Support

- Settings: `%APPDATA%\EntreCloud Desk\config.json`
- Update log: `%APPDATA%\EntreCloud Desk\logs\updater.log`

Planned work: see [ROADMAP.md](ROADMAP.md).
