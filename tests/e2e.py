"""Prueba completa en Chrome con el Banco de Datos real; Nominatim simulado. python tests/e2e.py"""
import json, re, threading, http.server, functools, os
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(RAIZ, "tests", "out"); os.makedirs(OUT, exist_ok=True)
REQUENA = {"type": "Polygon", "coordinates": [[[-1.25, 39.42], [-0.98, 39.42], [-0.98, 39.62], [-1.25, 39.62], [-1.25, 39.42]]]}
def rutas(route):
    route.fulfill(status=200, headers={"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"},
                  body=json.dumps([{"category": "boundary", "type": "administrative", "name": "Requena", "osm_type": "relation", "osm_id": 1,
                                    "address": {"town": "Requena", "province": "Valencia"}, "geojson": REQUENA}]))
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8770), functools.partial(S, directory=RAIZ)); threading.Thread(target=srv.serve_forever, daemon=True).start()
err = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
    ctx.route(re.compile(r"https://nominatim\.openstreetmap\.org/.*"), rutas)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: err.append(str(e))); pg.on("console", lambda m: m.type == "error" and err.append(m.text))
    pg.goto("http://127.0.0.1:8770/index.html"); pg.wait_for_function("window.Geo && Geo.capa()")
    pg.screenshot(path=f"{OUT}/0_inicio.png")
    pg.fill("#q", "V-10454"); pg.click("#bGen"); pg.wait_for_selector("#bJSON", timeout=120000)
    print("ESTADO:", pg.inner_text(".kpi")[:300].replace("\n", " | "))
    pg.screenshot(path=f"{OUT}/1_coto.png", full_page=True)
    with pg.expect_download(timeout=120000) as d: pg.click("#bJSON")
    p = f"{OUT}/coto.json"; d.value.save_as(p); j = json.load(open(p))
    print("JSON MB", round(os.path.getsize(p) / 1e6, 2), "r1", len(j["occurrence_records"]["utm_1km"]), "r10", len(j["occurrence_records"]["utm_10km"]), "graf", [g["id"] for g in j["graficos"]], "instr", "instrucciones_generador_ptoc" in j)
    print("\n".join(j["texto_ptoc"]["parrafos"]))
    pg.click(".seg button[data-t=municipio]"); pg.fill("#q", "Requena"); pg.click("#bGen")
    pg.wait_for_function("document.querySelector('.cab h2') && document.querySelector('.cab h2').textContent.includes('Término')", timeout=180000)
    print("MUNICIPIO:", pg.inner_text(".kpi")[:200].replace("\n", " | ")); pg.screenshot(path=f"{OUT}/2_municipio.png")
    pg.click(".seg button[data-t=especie]"); pg.fill("#qEsp", "perdiz"); pg.wait_for_selector("#lsEsp li"); print("SUG:", pg.inner_text("#lsEsp")[:200].replace("\n", " / "))
    pg.click("#lsEsp li >> nth=0"); pg.fill("#q", "Requena"); pg.click("#bGen"); pg.wait_for_selector(".cab h2 i", timeout=120000)
    print("ESPECIE:", pg.inner_text(".cab")[:150].replace("\n", " "), "|", pg.inner_text(".kpi")[:200].replace("\n", " | ")); pg.screenshot(path=f"{OUT}/3_especie.png", full_page=True)
    pg.set_viewport_size({"width": 390, "height": 840}); pg.wait_for_timeout(300); print("ancho móvil", pg.evaluate("document.documentElement.scrollWidth"))
    b.close()
srv.shutdown(); print("ERRORES:", err or "ninguno")
