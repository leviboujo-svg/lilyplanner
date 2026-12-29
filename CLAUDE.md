# Lily Planner

A 2027 planner for Mac and Windows: plain HTML, CSS and JS in `planner/`, wrapped in Electron by `shell/`. No framework, no bundler, no server, no AI. Both apps come from the same files and must always have the same version.

## Commands

- `npm start` opens the planner from source. Run it after every change.
- `npm run build` builds the Windows app into `out/` (on Mac or Linux it builds both).
- `gh workflow run build.yml` builds both installers on GitHub and tries the Mac one on a real Mac. The Mac app cannot be built on Windows.

## After every change

The user has asked for this every time, without being asked again:

1. Update `README.md` (including version numbers in its commands) and `HANDOFF.md` to match. Git ignores `HANDOFF.md`; keep it that way.
2. Commit and push to `main`.
3. If the change affects the app (`planner/`, `shell/`, `icon/`, dependencies or the build and installer files), publish a full release with the steps below. Changes to only the documentation are pushed without a release, because the installers would be identical.

## Releasing

1. Raise `version` in `package.json` and `package-lock.json` (twice in the lock file, for this package only).
2. Commit and push, run the workflow, and wait for both jobs to pass: `gh run watch`.
3. `gh run download -n installers -D out`
4. Only if both jobs passed (the user has already approved publishing): `gh release create vX.Y.Z out/Lily-Planner-Mac.pkg "out/Lily Planner Setup.exe" --title "Lily Planner X.Y.Z" --latest`

Keep the name `Lily-Planner-Mac.pkg`: the download link depends on it.

## Files in `planner/` (plain scripts sharing globals, loaded in this order)

- `images.js` pictures as data, `scene.js` lights, theme colours and fireworks
- `data.js` starting content, the saved state `S`, layouts (`HOME`, `LAYOUT`), workouts, school steps, .ics, scoring
- `bear.js` the teddy bear, `flowers.js` flower drawings, `study.js` the Study tab
- `coach.js` ready-written coach answers, `app.js` widgets (`W`), actions (`ACT`), forms (`FORM`), dragging, pickers
- `index.html` all the styling

## Never break

- Saved plans: storage key `lily-planner-2027`, the address `planner://lily`, and the app name `Lily Planner`. Changing any of them makes existing plans disappear. New fields in `S` need a default in `start()`, and `mend()` must still accept old saves.
- Every tab fits one 1204 x 650 window with no page scroll.
- Baby pink, never fuchsia or magenta. Colours come from `--h` and `--k`, read from the background picture.
- Moving and resizing widgets works like the iPhone Home Screen.
- Animations follow the planner's own switch in Look, not the Windows or Mac reduced-motion setting.
- Coach safety answers (`CARE` in `coach.js`) run before everything else. Keep them first.
- The repo is public. Do not add names, contact details or anyone's private information.
