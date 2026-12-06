/* Biodiversidad-Chimo · gráficos SVG autocontenidos (Arial, fondo blanco) para pantalla y Word. */
(function (root) {
  "use strict";
  const C = { g1: "#103b55", g2: "#1e7180", g3: "#9fd3d6", gris: "#6b6b6b", eje: "#333", flora: "#3f8f4f", fauna: "#b8683a", prot: "#c0392b" };
  const PAL = ["#1e7180", "#3f8f4f", "#b8683a", "#7d3c98", "#c0392b", "#2e6da4", "#d4a017", "#5b6770", "#16a085", "#8e5a2b", "#a93263", "#4a6fa5"];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const f0 = (x) => (x == null ? "–" : Math.round(x).toLocaleString("es-ES"));
  const svg = (w, h, cuerpo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Arial, Helvetica, sans-serif"><rect width="${w}" height="${h}" fill="#fff"/>${cuerpo}</svg>`;
  const txt = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 13}" fill="${o.c || C.eje}" text-anchor="${o.a || "start"}"${o.b ? ' font-weight="bold"' : ""}${o.i ? ' font-style="italic"' : ""}>${esc(s)}</text>`;
  const cab = (t, s, W) => txt(24, 32, t, { fs: 18, b: 1, c: C.g1 }) + (s ? txt(24, 54, s, { fs: 12, c: C.gris }) : "");

  /* Barras horizontales: items [{label, value, color?, italic?}] */
  function barrasH({ titulo, sub, items, unidad = "", color = C.g2, ancho = 820, nota }) {
    const fila = 26, top = 76, H = top + items.length * fila + (nota ? 46 : 26);
    const lx = 250, rx = ancho - 70, vmax = Math.max(...items.map((i) => i.value), 1);
    let o = cab(titulo, sub, ancho);
    items.forEach((it, k) => {
      const y = top + k * fila, w = ((rx - lx) * it.value) / vmax;
      o += txt(lx - 10, y + 17, it.label.length > 34 ? it.label.slice(0, 33) + "…" : it.label, { a: "end", fs: 12.5, i: it.italic });
      o += `<rect x="${lx}" y="${y + 5}" width="${Math.max(1, w)}" height="${fila - 9}" fill="${it.color || color}" rx="2"/>`;
      o += txt(lx + w + 6, y + 17, `${f0(it.value)}${unidad}`, { fs: 12 });
    });
    if (nota) o += txt(24, H - 16, nota, { fs: 11, c: C.gris });
    return svg(ancho, H, o);
  }

  /* Columnas: items [{label, value}] */
  function columnas({ titulo, sub, items, color = C.g2, ancho = 820, alto = 420, ejeY = "", nota }) {
    const x0 = 70, x1 = ancho - 24, yTop = 80, yBot = alto - 70;
    const vmax = Math.max(...items.map((i) => i.value), 1), paso = Math.pow(10, Math.floor(Math.log10(vmax)));
    const top = Math.ceil(vmax / paso) * paso, y = (v) => yBot - (v / top) * (yBot - yTop);
    const cw = (x1 - x0) / items.length;
    let o = cab(titulo, sub, ancho);
    for (let v = 0; v <= top; v += top / 4) o += `<line x1="${x0}" x2="${x1}" y1="${y(v)}" y2="${y(v)}" stroke="#e6e6e6"/>` + txt(x0 - 8, y(v) + 4, f0(v), { a: "end", fs: 11 });
    if (ejeY) o += txt(x0 - 8, yTop - 12, ejeY, { a: "end", fs: 11, b: 1 });
    items.forEach((it, k) => {
      const xm = x0 + (k + 0.5) * cw;
      o += `<rect x="${xm - cw * 0.36}" y="${y(it.value)}" width="${cw * 0.72}" height="${yBot - y(it.value)}" fill="${it.color || color}"/>`;
      if (items.length <= 16 || k % 2 === 0) o += txt(xm, yBot + 16, it.label, { a: "middle", fs: 11 });
    });
    o += `<line x1="${x0}" x2="${x1}" y1="${yBot}" y2="${yBot}" stroke="${C.eje}"/>`;
    if (nota) o += txt(24, alto - 18, nota, { fs: 11, c: C.gris });
    return svg(ancho, alto, o);
  }

  /* Línea (curva acumulada de especies) */
  function linea({ titulo, sub, puntos, ancho = 820, alto = 400, ejeY = "", nota }) {
    const x0 = 70, x1 = ancho - 30, yTop = 80, yBot = alto - 64;
    const xs = puntos.map((p) => p[0]), xmin = Math.min(...xs), xmax = Math.max(...xs);
    const vmax = Math.max(...puntos.map((p) => p[1]), 1);
    const X = (v) => x0 + ((v - xmin) / Math.max(1, xmax - xmin)) * (x1 - x0), Y = (v) => yBot - (v / vmax) * (yBot - yTop);
    let o = cab(titulo, sub, ancho);
    for (let k = 0; k <= 4; k++) { const v = (vmax * k) / 4; o += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e6e6"/>` + txt(x0 - 8, Y(v) + 4, f0(v), { a: "end", fs: 11 }); }
    const paso = (xmax - xmin) > 120 ? 50 : (xmax - xmin) > 40 ? 20 : 10;
    for (let a = Math.ceil(xmin / paso) * paso; a <= xmax; a += paso) o += txt(X(a), yBot + 16, a, { a: "middle", fs: 11 });
    o += `<path d="M${X(xmin)},${yBot} ${puntos.map((p) => `L${X(p[0])},${Y(p[1])}`).join(" ")} L${X(xmax)},${yBot}Z" fill="${C.g3}" fill-opacity=".45"/>`;
    o += `<polyline points="${puntos.map((p) => `${X(p[0])},${Y(p[1])}`).join(" ")}" fill="none" stroke="${C.g2}" stroke-width="2.4"/>`;
    o += `<line x1="${x0}" x2="${x1}" y1="${yBot}" y2="${yBot}" stroke="${C.eje}"/>`;
    if (ejeY) o += txt(x0 - 8, yTop - 12, ejeY, { a: "end", fs: 11, b: 1 });
    if (nota) o += txt(24, alto - 18, nota, { fs: 11, c: C.gris });
    return svg(ancho, alto, o);
  }

  /* Mapa: ámbito + cuadrículas coloreadas por un valor (riqueza, última cita…). */
  function mapa({ titulo, sub, geom, celdas, celdas10 = [], valor, clases, leyendaTitulo, etiquetas = true, ancho = 820, alto = 640 }) {
    const { Geo, UTM } = root;
    const pols = celdas.map((c) => ({ ...c, pol: UTM.poligono(c.cod, 2) }));
    const p10 = celdas10.map((c) => ({ ...c, pol: UTM.poligono(c.cod, 4) }));
    const b = Geo.bbox(geom);
    const todos = [...pols, ...(pols.length ? [] : p10)].map((c) => Geo.bbox(c.pol));
    todos.push(b);
    const bb = [Math.min(...todos.map((x) => x[0])), Math.min(...todos.map((x) => x[1])), Math.max(...todos.map((x) => x[2])), Math.max(...todos.map((x) => x[3]))];
    const pr = Geo.proyector((bb[1] + bb[3]) / 2);
    const [ax, ay] = pr.a([bb[0], bb[1]]), [bx, by] = pr.a([bb[2], bb[3]]);
    const m = 30, top = 70, legW = 190;
    const s = Math.min((ancho - 2 * m - legW) / (bx - ax || 1), (alto - top - m - 30) / (by - ay || 1));
    const ox = m + ((ancho - 2 * m - legW) - (bx - ax) * s) / 2, oy = top + ((alto - top - m - 30) - (by - ay) * s) / 2;
    const T = (p) => { const q = pr.a(p); return [ox + (q[0] - ax) * s, oy + (by - q[1]) * s]; };
    const path = (g) => Geo.anillos(g).map((pg) => pg.map((r) => "M" + r.map((c) => T(c).map((v) => v.toFixed(1)).join(",")).join("L") + "Z").join("")).join("");
    let o = cab(titulo, sub, ancho);
    o += `<defs><clipPath id="cm"><rect x="${m}" y="${top}" width="${ancho - 2 * m - legW}" height="${alto - top - m - 30}"/></clipPath></defs><g clip-path="url(#cm)">`;
    p10.forEach((c) => { o += `<path d="${path(c.pol)}" fill="none" stroke="#8a8a8a" stroke-width="1.6" stroke-dasharray="6 4"/>`; });
    pols.forEach((c) => {
      const v = valor(c), cl = clases.find((k) => v >= k.min) || clases[clases.length - 1];
      o += `<path d="${path(c.pol)}" fill="${cl.color}" fill-opacity=".85" stroke="#fff" stroke-width=".8"/>`;
    });
    o += `<path d="${path(geom)}" fill="none" stroke="#111" stroke-width="2.2" fill-rule="evenodd"/>`;
    if (etiquetas && pols.length <= 90) pols.forEach((c) => {
      const [cx, cy] = T(UTM.centro(c.cod)); const v = valor(c);
      if (s * 1000 > 26) o += `<text x="${cx}" y="${cy + 4}" font-size="${s * 1000 > 44 ? 11 : 9}" text-anchor="middle" fill="#111" stroke="#fff" stroke-width="2.5" paint-order="stroke">${esc(v == null ? "" : v)}</text>`;
    });
    o += "</g>";
    // leyenda
    const lx = ancho - legW - 10; let ly = top + 6;
    o += txt(lx, ly + 4, leyendaTitulo, { b: 1, fs: 12 }); ly += 16;
    clases.forEach((k) => { o += `<rect x="${lx}" y="${ly}" width="16" height="12" fill="${k.color}"/>` + txt(lx + 22, ly + 10, k.label, { fs: 11.5 }); ly += 18; });
    ly += 8;
    o += `<rect x="${lx}" y="${ly}" width="16" height="12" fill="none" stroke="#111" stroke-width="2"/>` + txt(lx + 22, ly + 10, "Límite del ámbito", { fs: 11.5 }); ly += 18;
    if (p10.length) { o += `<line x1="${lx}" x2="${lx + 16}" y1="${ly + 6}" y2="${ly + 6}" stroke="#8a8a8a" stroke-width="1.6" stroke-dasharray="5 3"/>` + txt(lx + 22, ly + 10, "Cuadrícula 10 × 10 km", { fs: 11.5 }); ly += 18; }
    const km = [1, 2, 5, 10, 20].find((k) => k * 1000 * s > 70) || 20;
    o += `<rect x="${m}" y="${alto - 34}" width="${km * 1000 * s}" height="5" fill="#000"/>` + txt(m, alto - 40, `${km} km`, { fs: 11 });
    o += `<path d="M ${ancho - legW - 40} ${alto - 60} l 9 24 l -9 -6 l -9 6 Z" fill="#000"/>` + txt(ancho - legW - 40, alto - 66, "N", { a: "middle", b: 1 });
    return svg(ancho, alto, o);
  }

  function aPng(svgTxt, escala = 2) {
    return new Promise((ok, mal) => {
      const img = new Image();
      const w = +/width="(\d+)"/.exec(svgTxt)[1], h = +/height="(\d+)"/.exec(svgTxt)[1];
      img.onload = () => { const c = document.createElement("canvas"); c.width = w * escala; c.height = h * escala; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL("image/png")); };
      img.onerror = () => mal(new Error("No se ha podido convertir el gráfico a PNG."));
      img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgTxt)));
    });
  }

  root.Graficos = { barrasH, columnas, linea, mapa, aPng, C, PAL };
})(typeof self !== "undefined" ? self : this);
