# DevCheck

**Works locally but fails after a push?** [ShipCheck](SHIPCHECK.md) compares relative imports with what Git has actually staged. Download [shipcheck.cjs](shipcheck.cjs) and run `node shipcheck.cjs` from your repository root. No install or upload required.

**Review a pull request?** [Try PatchLens](patchlens/) to see which added lines your tests missed. Open the offline browser demo or run the CLI with a Git diff and an LCOV report.

## Run ShipCheck

From your Git root after staging changes, run this with Node 18+ and npm. The first run downloads a pinned GitHub snapshot. No global install.

```sh
npm exec --yes --package=https://codeload.github.com/samarthmali18/DevCheck/tar.gz/b2d7cc98d7390d3c2016eeb5200a34b29a31257e -- shipcheck
```

[Download the interactive sample](https://raw.githubusercontent.com/samarthmali18/DevCheck/main/ShipCheck.html) (save as HTML and open locally). Switch among **Case**, **Untracked** and **Ignored** to try fixes without changing your files.

![ShipCheck interactive example with a mismatched import](shipcheck.webp)

## Static website checks

Catch broken links and missing images in a static website before deployment. DevCheck reads a local build folder and points to the HTML file and line to fix. It runs offline with Python 3.10+ and needs no packages or API keys.

## Try it without Python

[Open devcheck.html on GitHub](./devcheck.html), click **Download raw file**, then open the saved file in a recent Chrome or Edge browser. Click **Try sample site** to see three intentional mistakes. No install or account required.

Choose **Choose site folder** to check a local static build. Select only your site's output directory. The browser may call this an upload, but this standalone file processes the selection locally and blocks network connections. It never displays the source as live HTML. Use **Save JSON** for all findings or **Print / PDF** for the filtered view. Check paths and URLs for private information before sharing.

The browser edition groups findings by filename. The Python edition below also reports line numbers and supports automation.

[Report a problem or suggest a check](https://github.com/samarthmali18/DevCheck/issues/new). Include a small fictional example and what you expected to happen.

## Try the Python edition

Download and extract the source ZIP or clone this repository. Open a terminal in the project folder and run:

```sh
python devcheck.py example --report report.html
```

Open **report.html** in your browser. The football club demo contains three intentional findings:

| Location | What happened | Try this fix |
| --- | --- | --- |
| index.html line 8 | The link points to a missing section | Change `games/#venue` to `games/#schedule` |
| index.html line 9 | The team photo has no alternative text | Describe the image using `alt` |
| index.html line 9 | The photo is missing | Supply `example/team.jpg` or remove the image element |

After fixing the demo, run `python devcheck.py example` again. Expect zero findings. Use `py` on Windows or `python3` on macOS/Linux if needed.

## Check your own site

Pass the folder you would deploy, such as **dist**. Use a fresh report filename outside the folder. Existing files are never overwritten.

```sh
python devcheck.py dist
python devcheck.py dist --json
python devcheck.py dist --report build-review.html
```

For CI, put the first command after your build. Exit codes are **0** for clean, **1** for findings and **2** for input or output errors. JSON includes a page count and an issues array with file, line and message. Document-wide suggestions use line 1.

## Coverage

- Local links, section IDs, duplicate IDs, image sources, scripts and linked stylesheets
- Page language, title, description, main heading and mobile viewport declaration
- Missing image alt attributes and linked raster images above 500 KiB

Use UTF-8 HTML. Paths start at the supplied folder and directory links resolve to index.html. Hidden paths and node_modules are excluded. Pages using a base URL get a manual review reminder. Check server rewrites, external links, CSS assets, srcset variants and JavaScript-rendered content separately. Image size and viewport checks are hints only. Measure speed and test real screen sizes in a browser.

## Contribute

Run `python -m unittest` before proposing a change. For a false positive, share a minimal HTML example with the expected and actual output. Remove private paths and query parameters before sharing reports. Include a regression test with fixes.

Maintained at [samarthmali18/DevCheck](https://github.com/samarthmali18/DevCheck). [MIT licence](LICENSE).
