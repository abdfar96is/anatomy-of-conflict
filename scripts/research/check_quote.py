#!/usr/bin/env python3
"""Research helper (not part of the build). Check that evidence quotes appear verbatim on the page text saved by fetch.py.
Usage: check_quote.py FILE.json   (any JSON; every object with "url" and "quote" is checked)
A quote passes when, after normalising case, whitespace, curly quotes and dashes, it is found in the saved text of its
URL (parts joined by ... must each be found, in order). Exits non-zero if any quote fails."""
import json, hashlib, os, re, sys, unicodedata
from urllib.parse import urlparse
PAGES = os.environ.get('RESEARCH_PAGES', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.research', 'pages'))


def norm(s):
    s = unicodedata.normalize('NFKC', s).lower()
    s = s.translate(str.maketrans({'’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', ' ': ' ', '­': ''}))
    return re.sub(r'\s+', ' ', s).strip()


def page(url):
    p = os.path.join(PAGES, hashlib.sha1(url.encode()).hexdigest()[:16] + '.txt')
    return norm(open(p, encoding='utf8').read()) if os.path.exists(p) else None


def check(src):
    """None when the quote is on the page, else the reason it is not."""
    url = src.get('url', ''); u = urlparse(url)
    if u.scheme != 'https' or not u.hostname: return 'not https'
    if 'wikipedia.org' in u.hostname or 'wikimedia.org' in u.hostname: return 'wikipedia'
    text = page(url)
    if text is None: return 'page never fetched'
    if len(text) < 600: return 'page has almost no text'
    q = norm(src.get('quote') or '')
    if len(q) < 20: return 'quote too short'
    if len(q.split()) > 30: return 'quote over 30 words'
    if q in text: return None
    parts = [p.strip() for p in re.split(r'\.\.\.|…|\[\.\.\.\]', q) if len(p.strip()) >= 12]
    if len(parts) > 1:
        at = 0
        for p in parts:
            at = text.find(p, at)
            if at < 0: return 'quote not on the page'
            at += len(p)
        return None
    return 'quote not on the page'


def walk(x):
    if isinstance(x, dict):
        if 'url' in x and 'quote' in x: yield x
        for v in x.values(): yield from walk(v)
    elif isinstance(x, list):
        for v in x: yield from walk(v)


if __name__ == '__main__':
    bad = 0; n = 0
    for src in walk(json.load(open(sys.argv[1], encoding='utf8'))):
        n += 1; why = check(src)
        if why: bad += 1; print(f'FAIL {why}: {src["url"]}  "{src.get("quote", "")[:80]}"')
    print(f'{n - bad}/{n} quotes found'); sys.exit(1 if bad else 0)
