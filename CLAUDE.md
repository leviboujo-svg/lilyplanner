# Lily Planner

A 2027 planner for Mac and Windows: plain HTML, CSS and JS in `planner/`, shown by a small Swift app on Mac (`shell/mac/`, WKWebView) and a small C# app on Windows (`shell/win/`, WebView2). No Electron, no framework, no bundler, no server, no AI. Both apps come from the same files and must always have the same version.

## Commands

- `npm start` builds the app for this computer and opens it on test data in `out/data`, never on real plans. Run it after every change.
- `npm run build` builds only: `out/win/` on Windows, `out/Lily-Planner-Mac.pkg` on a Mac.
- `node test/old/app.js` checks that plans from the Electron versions still come over (Windows, after a build). `node test/planner/compare.mjs` compares the planner with an older copy, and `node test/planner/glass.mjs` checks the still glass (both need `playwright-core`; the second needs a build).
- `gh workflow run build.yml` builds both installers on GitHub and tries them on a real Mac and Windows computer. The Mac app cannot be built on Windows.

## After every change

The user has asked for this every time, without being asked again:

1. Update `README.md` (including version numbers in its commands) and `HANDOFF.md` to match. Git ignores `HANDOFF.md`; keep it that way.
2. Commit and push to `main`.
3. If the change affects the app (`planner/`, `shell/`, `icon/`, dependencies or the build and installer files), publish a full release with the steps below. Changes to only the documentation are pushed without a release, because the installers would be identical.

## Releasing

1. Raise `version` in `package.json` and `package-lock.json` (twice in the lock file, for this package only).
2. Commit and push, run the workflow, and wait for both jobs to pass: `gh run watch`.
3. `gh run download -D out` puts them in `out/installers-mac` and `out/installers-windows`
4. Only if both jobs passed (the user has already approved publishing): `gh release create vX.Y.Z out/installers-mac/Lily-Planner-Mac.pkg "out/installers-windows/Lily Planner Setup.exe" --title "Lily Planner X.Y.Z" --latest`

Keep the name `Lily-Planner-Mac.pkg`: the download link depends on it.

## Files in `planner/` (plain scripts sharing globals, loaded in this order)

- `old.js` brings plans over from the Electron versions (1.0.2 and earlier), once. It must stay first
- `images.js` pictures as data, `scene.js` lights, theme colours and fireworks
- `data.js` starting content, the saved state `S`, layouts (`HOME`, `LAYOUT`), workouts, school steps, .ics, scoring
- `bear.js` the teddy bear, `flowers.js` flower drawings, `study.js` the Study tab
- `coach.js` ready-written coach answers, `app.js` widgets (`W`), actions (`ACT`), forms (`FORM`), dragging, pickers
- `index.html` all the styling

## Never break

- Saved plans: storage key `lily-planner-2027`, the address `planner://lily`, and the app name `Lily Planner`. Changing any of them makes existing plans disappear. New fields in `S` need a default in `start()`, and `mend()` must still accept old saves.
- Where plans live: `~/Library/WebKit/com.lilyplanner.app` on Mac, `%LOCALAPPDATA%\Lily Planner` on Windows. The old Electron folder (`Application Support/Lily Planner`, `%APPDATA%\Lily Planner`) is only ever read: it is the backup.
- The Mac app runs on Safari's engine and Windows on Chromium. Anything new must work in both, from Safari 16.4 (macOS 13.3, the oldest the Mac app installs on).
- Frosted glass has two forms on Windows: the real blur while anything moves, and a small still picture of it at rest (`frost()` in `scene.js`), which saves about half of the drawing work. Anything new that moves or changes behind a widget must bring the real blur back. The Mac always uses the real blur.
- Every tab fits one 1204 x 650 window with no page scroll.
- Baby pink, never fuchsia or magenta. Colours come from `--h` and `--k`, read from the background picture.
- Moving and resizing widgets works like the iPhone Home Screen.
- Animations follow the planner's own switch in Look, not the Windows or Mac reduced-motion setting.
- Coach safety answers (`CARE` in `coach.js`) run before everything else. Keep them first.
- The repo is public. Do not add names, contact details or anyone's private information.
