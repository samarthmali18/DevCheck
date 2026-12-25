# ShipCheck

Spot imports that work on your computer but may fail in a fresh checkout. ShipCheck reads the source Git would commit, including previously committed files. It checks path spelling against the Git index, then consults your local disk and ignore rules to explain absent files. It never runs your app, changes Git settings or stages files.

## Run ShipCheck

From your Git root after staging changes, run this with Node 18+ and npm. The first run downloads a pinned GitHub snapshot. No global install.

```sh
npm exec --yes --package=https://codeload.github.com/samarthmali18/DevCheck/tar.gz/b2d7cc98d7390d3c2016eeb5200a34b29a31257e -- shipcheck
```

[Download the interactive sample](https://raw.githubusercontent.com/samarthmali18/DevCheck/main/ShipCheck.html) (save as HTML and open locally). Switch among **Case**, **Untracked** and **Ignored** to try fixes without changing your files.

![ShipCheck interactive example with a mismatched import](shipcheck.webp)

## Manual setup

Use Git and Node 18+. Download [shipcheck.cjs](shipcheck.cjs) with GitHub's Download raw file button. Keep it outside your project if you prefer. From the root of your app, stage the files you plan to commit and run:

```sh
node /path/to/shipcheck.cjs
node /path/to/shipcheck.cjs --json
```

For example, if the script is in your Windows Downloads folder, use PowerShell:

```powershell
node "$HOME\Downloads\shipcheck.cjs"
```

## A Windows reproduction

In a new local Git repository, an app required card.js, theme.js and local.js. Git contained Card.js, theme.js was untracked and local.js was ignored. Node ran successfully on the test machine. Git could not resolve any of the three requested names in the index. ShipCheck reported:

```text
app.js:1 [case] ./card.js  Match the spelling in Git: Card.js
app.js:2 [untracked] ./theme.js  Review theme.js and stage it only if intended.
app.js:3 [ignored] ./local.js  Check ignore rules for local.js. Keep secrets out of Git.
```

Fix the import spelling, review any missing files, stage the intended changes and rerun. For generated files, verify the generation step. For private configuration, supply it through the deployment environment. For a collision, rename the files so they differ by more than capitalisation.

## Automation and limits

Exit 0 means no findings, 1 means review findings, and 2 means the check failed. In CI use a complete checkout. Files left only on a developer laptop appear as missing in CI. A local run before committing can distinguish untracked and ignored files. Run `node --test shipcheck.test.cjs` in DevCheck for an isolated Git integration test.

This is a heuristic for common literal relative imports, re-exports, require and dynamic import calls. It tries common JS/TS extensions and directory indexes. It does not emulate a bundler, validate named exports or inspect package names, aliases and computed paths. Strings, unusual syntax, symlinks and generated sources can give inaccurate results. No findings does not mean that a build will pass.

## Help improve the check

If a build failed after a clean report or you saw a false alarm, [open an issue](https://github.com/samarthmali18/DevCheck/issues/new) with your OS, framework, a fictional import, tracked filename and expected result. Leave out private code and credentials.

Background: [developer deployment report](https://stackoverflow.com/questions/75861521/) and [Webpack case checking](https://www.npmjs.com/package/case-sensitive-paths-webpack-plugin). This experiment tests a technical failure mode. It does not measure user demand.
