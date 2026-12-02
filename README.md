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

Run these in PowerShell from the project folder. Example below: releasing 0.1.2.

**1. Commit your changes.** `npm version` in the next step needs a clean working tree.

```powershell
git add -A
git commit -m "What changed"
```

**2. Bump the version.** This updates `package.json` and `package-lock.json`, commits the change
and creates the tag `v0.1.2`:

```powershell
npm version patch      # 0.1.1 → 0.1.2  (use "minor" for 0.1.x → 0.2.0, "major" for 1.0.0)
```

**3. Push the commit and the tag:**

```powershell
git push origin main --follow-tags
```

**4. Create the GitHub release** (empty for now). Do this before building: if the release
doesn't exist yet, the build's two uploads both try to create it and one fails with
`422 ... Published releases must have a valid tag`.

```powershell
$v = (Get-Content package.json -Raw | ConvertFrom-Json).version
Invoke-RestMethod -Method Post -Uri https://api.github.com/repos/DercioBobo/EntreCloud_Desk/releases `
  -Headers @{ Authorization = "Bearer $env:GH_TOKEN" } `
  -Body (@{ tag_name = "v$v"; name = $v } | ConvertTo-Json) | Select-Object html_url
```

**5. Build and upload:**

```powershell
npm run release
```

It finishes after `uploading file=EntreCloud-Desk-Setup-<version>.exe`.

**6. Check it.** The release page should list 3 files: `EntreCloud-Desk-Setup-<version>.exe`,
`.exe.blockmap` and `latest.yml`. Installed apps read `latest.yml`, so without it they won't
update. Quick check:

```powershell
Invoke-RestMethod https://github.com/DercioBobo/EntreCloud_Desk/releases/latest/download/latest.yml
```

It should show the new `version:`.

Installed apps check about 10 seconds after they start and then every 4 hours. They download the
update in the background and ask the user to restart. If the user chooses Later, it installs when
they close the app. To test on your own computer, close the app fully and open it again, or use
**Check for updates** in the menu.

### If something goes wrong

| Problem | Fix |
|---|---|
| `422 ... Published releases must have a valid tag` | You skipped step 4. The release now exists, so just run `npm run release` again. |
| `Can't open output file` (NSIS) | Something (usually antivirus) locked the installer while it was being written. Delete `dist\EntreCloud-Desk-Setup-<version>*` and `dist\*.nsis.7z`, then run `npm run release` again. |
| `401` / `Bad credentials` | `GH_TOKEN` is missing or expired. See the one-time setup below. |
| Release is missing a file | Run `npm run release` again. Files that already exist get overwritten. |
| `npm version` says the working tree is not clean | Commit first (step 1). |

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
