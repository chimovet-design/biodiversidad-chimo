/* Biodiversidad-Chimo · cuadrículas UTM (MGRS) → coordenadas geográficas.
   Códigos del Banco de Datos: 30SYJ37 (10 × 10 km) y 30SYJ3740 (1 × 1 km), ETRS89. */
(function (root) {
  "use strict";
  const COL = ["ABCDEFGH", "JKLMNPQR", "STUVWXYZ"];
  const FIL = "ABCDEFGHJKLMNPQRSTUV";

  /* Esquina suroeste (UTM) y lado de la cuadrícula. */
  function celda(cod) {
    const m = /^(\d{2})([C-X])([A-Z])([A-Z])(\d*)$/.exec(cod);
    if (!m) return null;
    const zona = +m[1], dig = m[5], h = dig.length / 2;
    const e100 = (COL[(zona - 1) % 3].indexOf(m[3]) + 1) * 100000;
    let fi = FIL.indexOf(m[4]) - (zona % 2 === 0 ? 5 : 0);
    fi = ((fi % 20) + 20) % 20;
    let n100 = fi * 100000;
    // banda S/T de la península: norte entre unos 3,5 y 5,3 millones de metros
    while (n100 < 3500000) n100 += 2000000;
    const lado = h ? 100000 / 10 ** h : 100000;
    const e = e100 + (h ? +dig.slice(0, h) * lado : 0), n = n100 + (h ? +dig.slice(h) * lado : 0);
    return { zona, e, n, lado };
  }

  /* UTM → geográficas (GRS80/WGS84), serie de Krüger: error submilimétrico en la zona. */
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996;
  const nn = f / (2 - f), A = (a / (1 + nn)) * (1 + nn * nn / 4 + nn ** 4 / 64);
  const be = [nn / 2 - (2 / 3) * nn ** 2 + (37 / 96) * nn ** 3, nn ** 2 / 48 + nn ** 3 / 15, (17 / 480) * nn ** 3];
  const de = [2 * nn - (2 / 3) * nn ** 2 - 2 * nn ** 3, (7 / 3) * nn ** 2 - (8 / 5) * nn ** 3, (56 / 15) * nn ** 3];
  function aGeo(zona, E, N) {
    const xi = N / (k0 * A), eta = (E - 500000) / (k0 * A);
    let xp = xi, ep = eta;
    for (let j = 1; j <= 3; j++) {
      xp -= be[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta);
      ep -= be[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta);
    }
    const chi = Math.asin(Math.sin(xp) / Math.cosh(ep));
    let phi = chi;
    for (let j = 1; j <= 3; j++) phi += de[j - 1] * Math.sin(2 * j * chi);
    const lam0 = ((zona * 6 - 183) * Math.PI) / 180;
    const lam = lam0 + Math.atan(Math.sinh(ep) / Math.cos(xp));
    return [(lam * 180) / Math.PI, (phi * 180) / Math.PI];
  }

  /* Polígono de la cuadrícula en [lon, lat] (con puntos intermedios para seguir la curvatura). */
  function poligono(cod, pasos = 4) {
    const c = celda(cod);
    if (!c) return null;
    const pts = [];
    const L = c.lado;
    for (let i = 0; i < pasos; i++) pts.push(aGeo(c.zona, c.e + (L * i) / pasos, c.n));
    for (let i = 0; i < pasos; i++) pts.push(aGeo(c.zona, c.e + L, c.n + (L * i) / pasos));
    for (let i = 0; i < pasos; i++) pts.push(aGeo(c.zona, c.e + L - (L * i) / pasos, c.n + L));
    for (let i = 0; i < pasos; i++) pts.push(aGeo(c.zona, c.e, c.n + L - (L * i) / pasos));
    pts.push(pts[0]);
    return { type: "Polygon", coordinates: [pts] };
  }
  const centro = (cod) => { const c = celda(cod); return c ? aGeo(c.zona, c.e + c.lado / 2, c.n + c.lado / 2) : null; };

  /* Las 100 cuadrículas de 1 km de una de 10 km. */
  const hijas = (cod10) => { const out = []; const b = cod10.slice(0, 5), d = cod10.slice(5); for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) out.push(`${b}${d[0]}${i}${d[1]}${j}`); return out; };

  const API = { celda, aGeo, poligono, centro, hijas };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.UTM = API;
})(typeof self !== "undefined" ? self : this);
