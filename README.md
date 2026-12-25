# DevCheck

Catch broken links and missing images in a static website before deployment. DevCheck reads a local build folder and points to the HTML file and line to fix. It runs offline with Python 3.10+ and needs no packages or API keys.

## Try it in a minute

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
