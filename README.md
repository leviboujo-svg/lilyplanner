# Lily Planner

A 2027 planner for Mac and Windows. The current version is **1.0.2**.

## Download

- **Mac** (macOS 13 or later, Apple chip): [Lily-Planner-Mac.pkg](https://github.com/leviboujo-svg/lilyplanner/releases/latest/download/Lily-Planner-Mac.pkg). If the Mac blocks it, go to System Settings > Privacy & Security and choose **Open Anyway**.
- **Windows**: get the `.exe` file from the [latest release](https://github.com/leviboujo-svg/lilyplanner/releases/latest).
- **Beta of 1.1.0**, much smaller and lighter: [Mac and Windows](https://github.com/leviboujo-svg/lilyplanner/releases/tag/v1.1.0-beta).
- Older versions are on the [Releases](https://github.com/leviboujo-svg/lilyplanner/releases) page.

## Building

The easiest way is `gh workflow run build.yml`: GitHub builds both installers and tries the Mac one on a real Mac. To build by hand:

`planner/` is the planner itself. Windows and Mac are both built from it, so one change updates both.

1. Raise `version` in `package.json` and `package-lock.json`.
2. `npm install`, then `npm run build`. The app lands in `out/`. `npm start` opens the planner without building.
3. Windows installer: `makensis -DVER=1.0.2 installer.nsi` (NSIS 3).
4. Mac: build on Mac or Linux and sign with `rcodesign sign` or `codesign --force --deep -s -`.

Saved data lives outside the app, so installing a newer version keeps it. Do not change the `planner://lily` address in `shell/main.js` or the `Lily Planner` name: both decide where that data is found.

## Mini coach

The coach uses no AI and no internet. `planner/coach.js` holds ready-written answers, picked by the words in the question and filled in from the planner. To teach it something new, add a line to `TOPICS`.

## Mac installer

After building and signing the Mac app, this packs it into one installer file. It works on Linux or Mac and needs only Python:

```
python3 mac-installer.py "out/Lily Planner-darwin-arm64" out/Lily-Planner-Mac.pkg 1.0.2
```
