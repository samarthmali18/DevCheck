"""DevCheck: inspect a local static build without making network requests."""
import argparse
import json
import posixpath
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.refs = []
        self.issues = []
        self.meta = {}
        self.lang = self.title = ''
        self.in_title = self.h1 = self.base = False

    def issue(self, message):
        self.issues.append((self.getpos()[0], message))

    def handle_starttag(self, tag, attrs):
        a = {k: v or '' for k, v in attrs}
        if a.get('id'):
            if a['id'] in self.ids:
                self.issue('Use a unique id instead of ' + a['id'])
            self.ids.add(a['id'])
        if tag == 'html':
            self.lang = a.get('lang', '').strip()
        elif tag == 'title':
            self.in_title = True
        elif tag == 'h1':
            self.h1 = True
        elif tag == 'meta':
            self.meta[a.get('name', '').lower()] = a.get('content', '').strip()
        elif tag == 'base' and 'href' in a:
            self.base = True
            self.issue('Review links manually because this page uses <base>')
        elif tag == 'img':
            if 'alt' not in a:
                self.issue('Add image alt text or alt="" for a decorative image')
            if not (a.get('src', '').strip() or a.get('srcset')):
                self.issue('Supply an image source')
        key = {'a': 'href', 'link': 'href', 'img': 'src', 'script': 'src'}.get(tag)
        if key and a.get(key, '').strip():
            self.refs.append((self.getpos()[0], a[key].strip()))

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data

    def check(self):
        for value, message in [
            (self.lang, 'Set the page language on <html>'),
            (self.title.strip(), 'Add a descriptive title'),
            (self.h1, 'Add a main heading (h1)'),
            (self.meta.get('description'), 'Write a meta description'),
            ('width=device-width' in ''.join(self.meta.get('viewport', '').lower().split()),
             'Set viewport width=device-width for mobile layouts'),
        ]:
            if not value:
                self.issues.append((1, message))


def audit(root):
    # Resolve references against a file inventory, never against arbitrary URLs.
    files = {p.relative_to(root).as_posix(): p for p in root.rglob('*')
             if not p.is_symlink() and p.is_file()
             and not any(x.startswith('.') or x == 'node_modules'
                         for x in p.relative_to(root).parts)}
    pages = {}
    for name, path in sorted(files.items()):
        if name.lower().endswith(('.html', '.htm')):
            page = pages[name] = Page()
            page.feed(path.read_text(encoding='utf-8-sig'))
            page.close()
            page.check()
    if not pages:
        raise ValueError('No HTML pages found in the selected folder')
    rows = []
    for name, page in pages.items():
        for line, raw in ([] if page.base else page.refs):
            try:
                url = urlsplit(raw)
            except ValueError:
                page.issues.append((line, 'Invalid URL ' + raw))
                continue
            if url.scheme or url.netloc:
                continue
            path = unquote(url.path)
            target = posixpath.normpath(posixpath.join('/', posixpath.dirname(name), path)).lstrip('/') if path else name
            if target not in files:
                target = posixpath.join(target, 'index.html')
            if target not in files:
                page.issues.append((line, 'Missing local file ' + raw))
            elif target in pages and url.fragment:
                anchor = unquote(url.fragment)
                if anchor not in pages[target].ids and anchor.lower() != 'top':
                    page.issues.append((line, 'Missing anchor ' + raw))
            elif target.lower().endswith(('.png', '.jpg', '.jpeg', '.webp', '.gif')) and files[target].stat().st_size > 512000:
                page.issues.append((line, 'Consider compressing image over 500 KiB ' + path))
        rows.extend(dict(file=name, line=n, message=m) for n, m in sorted(page.issues))
    return dict(pages=len(pages), issues=rows)


def report(data):
    cards = ''.join(f'<article><code>{escape(r["file"])} · L{r["line"]}</code>'
                    f'<div>{escape(r["message"])}</div></article>' for r in data['issues'])
    return f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>DevCheck | Site report</title><meta name="description" content="Local static checks">
<style>
body{{background:#eff4f1;color:#122e2a;font:17px/1.55 system-ui;margin:6vh auto;max-width:820px;padding:0 5%}}
header{{background:#123932;color:#fff;padding:32px;border-radius:20px;margin-bottom:22px}}
b{{letter-spacing:.16em;color:#aaf2c9;font-size:14px}}h1{{font-size:clamp(32px,6vw,54px);margin:16px 0 0}}
article{{background:white;padding:18px 24px;border-radius:12px;margin:8px 0;overflow-wrap:anywhere}}
code{{color:#176653;font-weight:bold}}@media print{{article{{break-inside:avoid}}}}
</style><header><b>DEVCHECK / LOCAL REPORT</b><h1>{len(data['issues'])} findings</h1>
Pages checked: {data['pages']}</header>{cards or 'All configured checks passed.'}
<p>Static HTML only. Test layouts and keyboard navigation in a browser.</p></html>"""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('folder', type=Path)
    cli.add_argument('--report', type=Path, help='New HTML file outside the site folder')
    cli.add_argument('--json', action='store_true')
    args = cli.parse_args()
    try:
        root = args.folder.resolve()
        data = audit(root)
        if args.report:
            if args.report.resolve().is_relative_to(root):
                cli.error('Save the report outside the scanned folder')
            with args.report.open('x', encoding='utf-8') as out:
                out.write(report(data))
    except (OSError, ValueError) as exc:
        cli.error(str(exc))
    if args.json:
        print(json.dumps(data))
    else:
        for row in data['issues']:
            print('{file}:{line}  {message}'.format(**row))
        print(f"{data['pages']} pages checked, {len(data['issues'])} findings")
    return int(bool(data['issues']))


if __name__ == '__main__':
    raise SystemExit(main())
