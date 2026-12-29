# Lily Planner

`planner/` is the planner itself. Windows and Mac are both built from it, so one change updates both.

1. Raise `version` in `package.json`.
2. `npm install`, then `node build.js`. Both apps land in `out/`.
3. Windows installer: `makensis -DVER=1.0.1 installer.nsi` (NSIS 3).
4. Mac: sign, then zip. On a Mac: `codesign --force --deep -s - "Lily Planner.app"`. Elsewhere: `rcodesign sign "Lily Planner.app"`. Zip with `zip -ry` so links inside the app survive.

Saved data lives outside the app, so installing a newer version keeps it. Do not change the `planner://lily` address in `shell/main.js` or the `Lily Planner` name: both decide where that data is found.
