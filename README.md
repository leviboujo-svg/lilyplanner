# Lily Planner

A 2027 planner for Mac and Windows. The current version is **1.1.0**.

## Download

- **Mac** (macOS 13.3 or later, Apple chip): [Lily-Planner-Mac.pkg](https://github.com/leviboujo-svg/lilyplanner/releases/latest/download/Lily-Planner-Mac.pkg). If the Mac blocks it, go to System Settings > Privacy & Security and choose **Open Anyway**.
- **Windows**: get the `.exe` file from the [latest release](https://github.com/leviboujo-svg/lilyplanner/releases/latest).
- Older versions are on the [Releases](https://github.com/leviboujo-svg/lilyplanner/releases) page.

## Building

`planner/` is the planner itself, in plain HTML, CSS and JavaScript. Mac and Windows show the same files in a small window of their own (`shell/mac`, `shell/win`), using the engine already built into the system. There is no Electron.

- `npm install`, then `npm start` builds the app for this computer and opens it with test data.
- `npm run build` only builds it. The Mac app needs a Mac with Xcode's command line tools. The Windows app needs nothing extra.
- Windows installer: `makensis -DVER=1.1.0 installer.nsi` (NSIS 3), after building.
- `gh workflow run build.yml` does all of it on GitHub and tries both installers on real computers.

To release a new version, raise `version` in `package.json` and `package-lock.json` first.

Saved plans live outside the app, so installing a newer version keeps them. Plans from version 1.0.2 and earlier are copied over the first time the new version opens, and the old copy is left alone. Do not change the `planner://lily` address, the `com.lilyplanner.app` id or the `Lily Planner` name: they decide where plans are found.

## Mini coach

The coach uses no AI and no internet. `planner/coach.js` holds ready-written answers, picked by the words in the question and filled in from the planner. To teach it something new, add a line to `TOPICS`.
