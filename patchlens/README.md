# PatchLens

**Which lines did this change add that our tests never ran?** PatchLens compares a unified Git diff with LCOV line counts. It shows the exact missed lines even when the rest of a large codebase has high coverage. Nothing is sent to a server.

## Try the sample without installing anything

Open [PatchLens.html](PatchLens.html) on GitHub, select **Download raw file**, then open the saved file in a browser. Select **Missed**. The sample pricing function lacks coverage on lines 3 and 5. One brace has no measurement, so the score is 4 of 6 measured additions (66.7%). Use **New review** to paste or select two UTF-8 files, up to 10 MB each.

**Save Markdown** exports a table of paths and missed line numbers without source text. Check filenames before sharing. Use **Clear inputs** and **Load sample** or close the tab after a private review.

## Run against your own branch

Use Node 18+ for the CLI. Run from the root of your project with the PatchLens folder copied into it. Replace origin/main with the branch you intend to merge into. Generate LCOV using your usual test command against the exact same checkout.

```sh
git -c core.quotePath=false diff --no-color --no-ext-diff --output=changes.diff origin/main...HEAD
node patchlens/cli.cjs changes.diff coverage/lcov.info
node patchlens/cli.cjs changes.diff coverage/lcov.info --json
node patchlens/cli.cjs changes.diff coverage/lcov.info --min=85
```

No npm install or credentials needed. To try the included example from this repository:

```sh
node patchlens/cli.cjs patchlens/sample.diff patchlens/sample.info
node --test patchlens/test.cjs
```

## GitHub Actions step

Add this step to an existing Linux PR job after checking out the **PR head** with full history, installing Node and generating coverage. The base commit must be available locally. Keep the job read-only and use a trusted copy of the checker for required gates. The summary stays in the workflow run. No PR comment or token is required.

```yaml
- name: Summarise change coverage
  if: github.event_name == 'pull_request'
  env:
    BASE: ${{ github.event.pull_request.base.sha }}
  run: |
    git -c core.quotePath=false diff --no-color --no-ext-diff --output=changes.diff "$BASE"...HEAD
    node patchlens/cli.cjs changes.diff coverage/lcov.info --min=85 >> "$GITHUB_STEP_SUMMARY"
```

| Exit | Meaning |
| --- | --- |
| 0 | Report generated and requested checks passed |
| 1 | Below the requested minimum, no measured additions with a positive minimum, or unmeasured additions under --strict |
| 2 | Invalid arguments, missing files or unsupported input |

## How to interpret a result

- **Covered** means an added line has a positive DA count. Repeated LCOV records for the same source are summed.
- **Missed** means its count is explicitly zero.
- **Unmeasured** means there is no matching record. This includes comments, braces, files omitted by instrumentation and ambiguous paths. Review these manually. Use `--strict` to fail on any unknown lines, including comments.
- File paths match exactly first, then by a unique suffix with a directory boundary. Windows separators are normalised. Use repo-relative paths for best results.
- This checks line execution only. It cannot assess assertion quality, branch coverage or stale reports. Only added lines count. Use a normal Git diff with default prefixes. Binary-only patches, combined merges, quoted paths and patches without text file headers are unsupported. A positive minimum also fails a deletion-only change.

## Contributing

Share a minimal synthetic diff, LCOV snippet and expected output in [Issues](https://github.com/samarthmali18/DevCheck/issues). Avoid proprietary code and private paths. Add a regression test to test.cjs, update core.cjs and run `node patchlens/sync.cjs` to refresh the embedded engine. Test the browser sample and the CLI before submitting a change.

[MIT](../LICENSE)
