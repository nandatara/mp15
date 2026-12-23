"""Renders the handbook's figures (figures.json, written by build.mjs) to figures/*.png for the PDF,
with the same drawing code as the MATLAB tab (js/ui/mlfigure.js). Needs Python with Playwright:
    pip install playwright && playwright install chromium
    python docs/handbooks/matlab/render-figures.py          (from the repository root)"""
import json, os, threading, http.server, functools, base64, hashlib
from playwright.sync_api import sync_playwright

here = os.path.dirname(os.path.abspath(__file__)); root = os.path.abspath(os.path.join(here, '..', '..', '..'))
figs = json.load(open(os.path.join(here, 'figures.json')))
os.makedirs(os.path.join(here, 'figures'), exist_ok=True)
# Figures are numbered in book order, so a new section renumbers the ones after it: redraw a figure when its
# data changed, not only when its PNG is missing. figures/hashes.json records what each PNG was drawn from.
hfile = os.path.join(here, 'figures', 'hashes.json')
try: drawn = json.load(open(hfile))
except Exception: drawn = {}
digest = lambda f: hashlib.sha1(json.dumps(f, sort_keys=True).encode()).hexdigest()
want = {k: digest(f) for k, f in figs.items()}
todo = [k for k in figs if os.environ.get('ALL') or drawn.get(k) != want[k] or not os.path.exists(os.path.join(here, 'figures', k + '.png'))]
for k in list(drawn):                          # PNGs of figures that no longer exist
    if k not in figs:
        try: os.remove(os.path.join(here, 'figures', k + '.png'))
        except OSError: pass
        del drawn[k]
if not todo: json.dump(drawn, open(hfile, 'w'), indent=0, sort_keys=True); print('all figures are up to date'); raise SystemExit
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
handler = functools.partial(Quiet, directory=root)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(device_scale_factor=2)
    pg.goto(f'http://127.0.0.1:{srv.server_port}/docs/handbooks/matlab/render.html')
    for k in todo:
        data = pg.evaluate("""async ([f]) => {
            const { drawFigure } = await import('/js/ui/mlfigure.js');
            const fig = { ...f, axes: new Map(f.axes) }, cv = document.getElementById('cv');
            drawFigure(cv, fig, 900); return cv.toDataURL('image/png'); }""", [figs[k]])
        open(os.path.join(here, 'figures', k + '.png'), 'wb').write(base64.b64decode(data.split(',')[1]))
        drawn[k] = want[k]; print('rendered', k)
    b.close()
srv.shutdown()
json.dump(drawn, open(hfile, 'w'), indent=0, sort_keys=True)
