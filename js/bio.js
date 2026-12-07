/* Biodiversidad-Chimo · lectura del Banco de Datos y análisis por ámbito o por especie. */
(function (root) {
  "use strict";
  const { UTM, Geo } = root;

  /* ---------- datos ---------- */
  let INDICE = null, ESP = null;
  const FICH = {};
  const V = "?v=2026.12b";
  async function cargarBase() {
    if (INDICE) return;
    const [i, e] = await Promise.all([fetch("data/bdb/indice.json" + V).then((r) => r.json()), fetch("data/bdb/especies.json" + V).then((r) => r.json())]);
    INDICE = i;
    ESP = e.map(([c, a, g, f, k, cl, o, fa, intro, n, p, cat, otr], id) => ({ id, c, a, g, f: !!f, k, cl, o, fa, intro: !!intro, n, p, cat, otr }));
    await aplicarListados();
  }

  /* ---------- listados legales: hoja de Google Drive (si está compartida) o los incluidos en la app ---------- */
  const HOJA = "1uC_9o5mIYmJftWByZLIaREHCm47W6_FulXcwuNNnYk4";
  const URL_HOJA = `https://docs.google.com/spreadsheets/d/${HOJA}/gviz/tq?tqx=out:csv`;
  let LEGAL = { fuente: "incluidos", detalle: "Listados incluidos en la aplicación (RD 139/2011 consolidado a 19-10-2026 y Orden 2/2022)" };
  function csv(txt) {
    const filas = []; let f = [], c = "", q = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { f.push(c); c = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; f.push(c); filas.push(f); f = []; c = ""; }
      else c += ch;
    }
    if (c || f.length) { f.push(c); filas.push(f); }
    return filas;
  }
  function validar(txt) {
    const F = csv(txt).filter((r) => r.some((x) => x.trim()));
    const cab = (F[0] || []).map((x) => x.trim().toLowerCase());
    const iE = cab.indexOf("especie"), iF = cab.indexOf("figuras"), iO = cab.indexOf("otras_notas");
    if (iE < 0 || iF < 0) throw new Error("la hoja no tiene las columnas «especie» y «figuras»");
    const filas = F.slice(1).filter((r) => (r[iE] || "").trim());
    if (filas.length < 100) throw new Error(`la hoja solo tiene ${filas.length} filas`); // protección contra una hoja vaciada por error
    return filas.map((r) => ({ e: r[iE].trim().toLowerCase(), f: (r[iF] || "").trim(), o: iO >= 0 ? (r[iO] || "").trim() : "" }));
  }
  async function aplicarListados() {
    let filas = null, origen = null;
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000);
      const r = await fetch(URL_HOJA, { signal: ctl.signal, cache: "no-store" }); clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const txt = await r.text();
      filas = validar(txt); origen = "hoja";
      try { localStorage.setItem("bio:legal", JSON.stringify({ t: Date.now(), txt })); } catch (e) { /* sin almacenamiento */ }
    } catch (e) {
      try { const c = JSON.parse(localStorage.getItem("bio:legal") || "null"); if (c) { filas = validar(c.txt); origen = "copia"; LEGAL.copia = new Date(c.t).toLocaleDateString("es-ES"); } } catch (e2) { /* nada */ }
      LEGAL.error = e.name === "AbortError" ? "sin respuesta" : e.message;
    }
    if (!filas) return;
    const M = new Map(filas.map((x) => [x.e, x]));
    const limpio = (otr) => (otr || "").split(";").map((x) => x.trim()).filter((x) => x && !/vigilada|\(CV\)|witherbyi|Catálogo|LESRPE/.test(x));
    ESP.forEach((sp) => {
      const x = M.get(sp.c.toLowerCase());
      sp.cat = x ? x.f : "";
      sp.otr = [...limpio(sp.otr), ...(x && x.o ? [x.o] : [])].join("; ");
      sp.p = [sp.cat, sp.otr].filter(Boolean).join("; ");
    });
    LEGAL = { ...LEGAL, fuente: origen, filas: filas.length,
      detalle: origen === "hoja" ? `Hoja «Listados legales Biodiversidad-Chimo» de Google Drive (${filas.length} especies)` : `Última copia guardada de la hoja de Drive (${LEGAL.copia}); no se ha podido leer ahora` };
  }
  const legal = () => LEGAL;
  async function cuadrado(sq) {
    if (!INDICE.cuadrados[sq]) return null;
    if (!FICH[sq]) FICH[sq] = fetch(`data/bdb/${sq}.json${V}`).then((r) => r.json());
    return FICH[sq];
  }
  const especies = () => ESP;
  const indice = () => INDICE;

  /* Especies cazables habituales en la Comunitat Valenciana (revisar con la orden de vedas vigente). */
  const CAZA = {
    mayor: ["Sus scrofa", "Cervus elaphus", "Capreolus capreolus", "Dama dama", "Capra pyrenaica", "Ovis aries", "Ovis orientalis", "Ammotragus lervia"],
    menor: ["Oryctolagus cuniculus", "Lepus granatensis", "Lepus europaeus", "Vulpes vulpes", "Alectoris rufa", "Coturnix coturnix", "Streptopelia turtur",
      "Columba palumbus", "Columba livia", "Turdus philomelos", "Turdus iliacus", "Turdus viscivorus", "Turdus pilaris",
      "Sturnus vulgaris", "Scolopax rusticola", "Phasianus colchicus", "Pica pica", "Corvus corone",
      "Anas platyrhynchos", "Anas crecca", "Anas acuta", "Mareca strepera", "Mareca penelope", "Anas strepera", "Anas penelope", "Spatula clypeata",
      "Anas clypeata", "Aythya ferina", "Aythya fuligula", "Netta rufina", "Fulica atra", "Gallinago gallinago", "Vanellus vanellus", "Larus michahellis"],
  };
  const esCaza = (c) => { const b = c.split(" ").slice(0, 2).join(" "); return CAZA.mayor.includes(b) ? "mayor" : CAZA.menor.includes(b) ? "menor" : null; };

  /* Orden de presentación de grupos. */
  const GRUPOS = ["Flora vascular", "Briófitos", "Líquenes", "Hongos", "Algas", "Aves", "Mamíferos", "Reptiles", "Anfibios", "Peces continentales",
    "Insectos", "Arácnidos", "Moluscos", "Crustáceos", "Miriápodos", "Colémbolos", "Anélidos", "Otros invertebrados"];

  /* ---------- solapamiento cuadrícula / ámbito ---------- */
  function bboxCel(pol) { return Geo.bbox(pol); }
  const cortan = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
  function fraccion(cod, geom, gb) {
    const c = UTM.celda(cod);
    const pol = UTM.poligono(cod, 2);
    if (!cortan(bboxCel(pol), gb)) return 0;
    const N = c.lado === 1000 ? 6 : 10;
    let dentro = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const p = UTM.aGeo(c.zona, c.e + ((i + 0.5) * c.lado) / N, c.n + ((j + 0.5) * c.lado) / N);
      if (Geo.dentro(p, geom)) dentro++;
    }
    if (dentro) return dentro / (N * N);
    // ámbito pequeño o estrecho: basta con que algún vértice caiga en la cuadrícula
    const pc = pol.coordinates[0];
    const toca = Geo.anillos(geom).some((pg) => pg[0].some((v) => Geo.dentro(v, pol)));
    return toca ? 0.005 : 0;
  }

  /* Cuadrículas de 10 y 1 km que tocan el ámbito, con su fracción de superficie. */
  async function cuadriculas(geom) {
    const gb = Geo.bbox(geom);
    const c10 = [];
    for (const sq of Object.keys(INDICE.cuadrados)) {
      const p100 = UTM.poligono(sq, 2);
      if (!p100 || !cortan(bboxCel(p100), gb)) continue;
      for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
        const cod = `${sq}${i}${j}`, fr = fraccion(cod, geom, gb);
        if (fr > 0) c10.push({ cod, fr });
      }
    }
    const c1 = [];
    for (const { cod } of c10) for (const h of UTM.hijas(cod)) { const fr = fraccion(h, geom, gb); if (fr > 0) c1.push({ cod: h, fr }); }
    return { c10, c1 };
  }

  /* Registros de una cuadrícula: [[especie, año, nº], …] */
  async function registros(cod) {
    const sq = cod.slice(0, 5), dig = cod.slice(5);
    const F = await cuadrado(sq);
    if (!F) return [];
    return (dig.length === 4 ? F.c[dig] : F.d[dig]) || [];
  }

  /* ---------- análisis de un ámbito ---------- */
  async function analizar(geom, progreso = () => {}) {
    await cargarBase();
    progreso("Calculando las cuadrículas que tocan el ámbito…");
    const { c10, c1 } = await cuadriculas(geom);
    progreso(`Leyendo registros de ${c1.length} cuadrículas de 1 km y ${c10.length} de 10 km…`);
    const S = new Map(); // id -> resumen
    const celdas = [], dec = {}, porAno = {};
    const ficha = (id) => {
      let o = S.get(id);
      if (!o) { o = { ...ESP[id], nreg: 0, nreg10: 0, celdas: new Set(), c10: new Set(), y0: 9999, y1: 0, d1: false, d10: false }; S.set(id, o); }
      return o;
    };
    for (const { cod, fr } of c1) {
      const R = await registros(cod);
      const sp = new Set();
      let n = 0, ult = 0;
      R.forEach(([id, y, k = 1]) => {
        const o = ficha(id); o.nreg += k; o.celdas.add(cod); o.d1 = true; sp.add(id); n += k;
        if (y) { o.y0 = Math.min(o.y0, y); o.y1 = Math.max(o.y1, y); ult = Math.max(ult, y); dec[Math.floor(y / 10) * 10] = (dec[Math.floor(y / 10) * 10] || 0) + k; porAno[y] = (porAno[y] || 0) + k; }
      });
      celdas.push({ cod, fr: Math.round(fr * 1000) / 10, especies: sp.size, registros: n, ultima: ult || null, protegidas: [...sp].filter((i) => ESP[i].cat).length });
    }
    const celdas10 = [];
    for (const { cod, fr } of c10) {
      const R = await registros(cod);
      let n = 0;
      R.forEach(([id, y, k = 1]) => {
        const o = ficha(id); o.nreg10 += k; o.c10.add(cod); o.d10 = true; n += k;
        if (y) { o.y0 = Math.min(o.y0, y); o.y1 = Math.max(o.y1, y); }
      });
      celdas10.push({ cod, fr: Math.round(fr * 1000) / 10, registros_10km: n, especies_10km: new Set(R.map((r) => r[0])).size });
    }
    const lista = [...S.values()].map((o) => ({ ...o, solo10: !o.d1, caza: esCaza(o.c), celdas: [...o.celdas], c10: [...o.c10], y0: o.y0 === 9999 ? null : o.y0, y1: o.y1 || null }));
    lista.sort((a, b) => GRUPOS.indexOf(a.g) - GRUPOS.indexOf(b.g) || a.c.localeCompare(b.c));
    return { c1: celdas.sort((a, b) => a.cod.localeCompare(b.cod)), c10: celdas10, especies: lista, dec, porAno, resumen: resumir(lista, celdas, celdas10) };
  }

  function resumir(L, c1, c10) {
    const en1 = L.filter((o) => !o.solo10);
    const cuenta = (arr) => { const g = {}; arr.forEach((o) => { g[o.g] = (g[o.g] || 0) + 1; }); return GRUPOS.filter((k) => g[k]).map((k) => ({ grupo: k, especies: g[k] })); };
    const fam = {}; en1.filter((o) => o.g === "Flora vascular").forEach((o) => { fam[o.fa] = (fam[o.fa] || 0) + 1; });
    const ultimas = en1.map((o) => o.y1).filter(Boolean);
    return {
      cuadriculas_1km: c1.length, cuadriculas_1km_con_citas: c1.filter((c) => c.registros).length, cuadriculas_10km: c10.length,
      especies_1km: en1.length, especies_solo_10km: L.length - en1.length,
      flora: en1.filter((o) => o.f).length, fauna: en1.filter((o) => !o.f).length,
      registros_1km: en1.reduce((s, o) => s + o.nreg, 0), registros_10km: L.reduce((s, o) => s + o.nreg10, 0),
      protegidas: L.filter((o) => o.cat).length, introducidas: en1.filter((o) => o.intro).length, cinegeticas: L.filter((o) => o.caza).length,
      primera_cita: ultimas.length ? Math.min(...en1.map((o) => o.y0).filter(Boolean)) : null, ultima_cita: ultimas.length ? Math.max(...ultimas) : null,
      por_grupo_1km: cuenta(en1), por_grupo_solo_10km: cuenta(L.filter((o) => o.solo10)),
      familias_flora: Object.entries(fam).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([familia, especies]) => ({ familia, especies })),
    };
  }

  /* ---------- búsqueda de especie ---------- */
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  function buscarEspecie(txt) {
    const q = norm(txt);
    if (!q) return [];
    const ex = ESP.filter((e) => norm(e.c) === q || norm(e.n) === q);
    if (ex.length) return ex;
    return ESP.filter((e) => norm(e.c).includes(q) || (e.n && norm(e.n).includes(q))).slice(0, 25);
  }
  /* Todas las citas de un conjunto de especies dentro de un ámbito (y en cualquier cuadrícula que lo toque). */
  async function localizar(ids, geom, progreso = () => {}) {
    await cargarBase();
    progreso("Calculando las cuadrículas del ámbito…");
    const { c10, c1 } = await cuadriculas(geom);
    const set = new Set(ids), celdas = [], celdas10 = [];
    for (const { cod, fr } of c1) {
      const R = (await registros(cod)).filter((r) => set.has(r[0]));
      if (!R.length) continue;
      const anos = R.map((r) => r[1]).filter(Boolean);
      celdas.push({ cod, fr: Math.round(fr * 1000) / 10, registros: R.reduce((s, r) => s + (r[2] || 1), 0), primera: anos.length ? Math.min(...anos) : null, ultima: anos.length ? Math.max(...anos) : null,
        anos: [...new Set(anos)].sort((a, b) => a - b) });
    }
    for (const { cod, fr } of c10) {
      const R = (await registros(cod)).filter((r) => set.has(r[0]));
      if (!R.length) continue;
      const anos = R.map((r) => r[1]).filter(Boolean);
      celdas10.push({ cod, fr: Math.round(fr * 1000) / 10, registros: R.reduce((s, r) => s + (r[2] || 1), 0), ultima: anos.length ? Math.max(...anos) : null });
    }
    return { celdas: celdas.sort((a, b) => (b.ultima || 0) - (a.ultima || 0)), celdas10, total_1km: c1.length };
  }

  const API = { cargarBase, especies, indice, legal, analizar, buscarEspecie, localizar, registros, cuadriculas, GRUPOS, CAZA, esCaza };
  root.Bio = API;
})(typeof self !== "undefined" ? self : this);
