#!/usr/bin/env python3
"""Research helper (not part of the build). Fetch a page and save its readable text. Usage: fetch.py URL [search words...]
Prints: status, the saved text path, its length, and (if words are given) the lines containing all of them.
The saved text is what quotes are verified against, so quote only from it."""
import sys, hashlib, subprocess, os, re, html
PAGES = os.environ.get('RESEARCH_PAGES', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.research', 'pages'))
os.makedirs(PAGES, exist_ok=True)
url = sys.argv[1]; words = [w.lower() for w in sys.argv[2:]]
key = hashlib.sha1(url.encode()).hexdigest()[:16]
raw = os.path.join(PAGES, key + '.raw'); txt = os.path.join(PAGES, key + '.txt')
if not os.path.exists(txt):
    r = subprocess.run(['curl', '-s', '-L', '-m', '40', '--compressed', '-o', raw, '-w', '%{http_code} %{content_type}', url], capture_output=True, text=True)
    status, _, ctype = r.stdout.partition(' ')
    if status != '200':
        print(f'FAILED status={status or "no-response"} (do not cite this URL; use another source)'); sys.exit(1)
    data = open(raw, 'rb').read()
    if 'pdf' in ctype or data[:4] == b'%PDF':
        subprocess.run(['pdftotext', '-layout', raw, txt])
        text = open(txt, encoding='utf8', errors='ignore').read() if os.path.exists(txt) else ''
    else:
        s = data.decode('utf8', errors='ignore')
        s = re.sub(r'(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>', ' ', s)
        s = re.sub(r'(?i)<(br|/p|/div|/li|/h[1-6]|/tr|/td)[^>]*>', '\n', s)
        text = html.unescape(re.sub(r'<[^>]+>', ' ', s))
    text = '\n'.join(re.sub(r'[ \t\r\f\v]+', ' ', l).strip() for l in text.split('\n'))
    text = re.sub(r'\n{2,}', '\n', text)
    open(txt, 'w', encoding='utf8').write(url + '\n' + text)
    os.remove(raw)
text = open(txt, encoding='utf8').read()
print(f'OK saved={txt} chars={len(text)}')
if len(text) < 600: print('WARNING: very little text (page may need JavaScript or be a block page); do not cite unless the text shows the content')
if words:
    hits = [l for l in text.split('\n') if all(w in l.lower() for w in words)]
    for l in hits[:12]: print('  >', l[:400])
    if not hits: print('  (no line contains all of: ' + ' '.join(words) + ')')
