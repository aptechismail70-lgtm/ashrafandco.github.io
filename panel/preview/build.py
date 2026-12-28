"""python3 build.py : writes one file, admin-panel-preview.html, to try the panel with a pretend website in memory.
SITE: the website's folder (default: this repository). RATES: a rates file. OUT: where to write it."""
import base64, json, os, re
H = os.path.dirname(os.path.abspath(__file__)); PANEL = os.path.dirname(H); PUB = PANEL + '/public/'
SITE = os.environ.get('SITE', os.path.dirname(PANEL)).rstrip('/') + '/'; RATES = os.environ.get('RATES', SITE + 'data/rates.json'); OUT = os.environ.get('OUT', H)
rd = lambda p: open(p, encoding='utf-8').read(); b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
where = {'worker.js': PANEL, 'fake-github.js': PANEL + '/test', 'setup-demo.js': H}
src = lambda f: rd(f"{where.get(f, PUB.rstrip('/'))}/{f}")
opts = src('webp_opts.js'); logo = PUB + 'logo.svg'; TEX = ('satin.webp', 'champ.webp', 'silver.webp')

photos = json.loads(rd(SITE + 'data/photos.json')); files = {p['file']: b64(SITE + p['file']) for p in photos}
hero = SITE + 'data/hero.json'; hero = rd(hero) if os.path.exists(hero) else ''
for f in ('hero/hero.mp4', 'hero/hero-video.webp') if hero and json.loads(hero).get('video') else (): files[f] = b64(SITE + f)
data = json.dumps(dict(rates=rd(RATES), photos=photos, files=files, hero=hero, shrink=b64(PUB + 'shrink.js'), wasm=b64(PUB + 'webp_enc.wasm')))
def plain(s):  # one shared scope instead of modules
    s = re.sub(r'^import .*\n', '', s, flags=re.M); s = re.sub(r'^export default [^\n]*\n?', '', s, flags=re.M); return re.sub(r'^export ', '', s, flags=re.M)
enc = rd(PUB + 'webp_enc.js').replace('export default Module;', '').replace('import.meta.url', 'location.href')
block = lambda s, names: f"const {{{names}}} = (() => {{\n{plain(s)}\nreturn {{{names}}};\n}})();\n"
js = 'const WEBP_ENC = (() => {' + enc + '\nreturn Module;})();\n' + plain(opts) + plain(src('check.js')) + block(src('worker.js'), 'handle') + block(src('fake-github.js'), 'fakeGitHub') + plain(src('setup-demo.js')) + plain(src('panel.js'))
css = src('panel.css').replace('archivo.woff2', 'data:font/woff2;base64,' + b64(PUB + 'archivo.woff2'))
for t in TEX: css = css.replace(f'url({t})', 'url(data:image/webp;base64,' + b64(PUB + t) + ')')
page = src('index.html').replace('<link rel="stylesheet" href="panel.css">', '<style>' + css + '</style>').replace('src="logo.svg"', 'src="data:image/svg+xml;base64,' + b64(logo) + '"')
page = page.replace('<script type="module" src="panel.js"></script>', '<script type="application/json" id="demo-data">' + data.replace('</', '<\\/') + '</script><script type="module">' + js.replace('</script', '<\\/script') + '</script>')
page = page.replace('<title>Ashraf &amp; Co website panel', '<title>Admin panel preview')
open(OUT + '/admin-panel-preview.html', 'w', encoding='utf-8').write(page); print('built', len(page) // 1024, 'KB')
