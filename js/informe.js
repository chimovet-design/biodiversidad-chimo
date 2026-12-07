/* Biodiversidad-Chimo · informe de un coto o municipio: ámbito, análisis, gráficos, texto y JSON. */
(function (root) {
  "use strict";
  const { Bio, Geo, Fuentes, Graficos: G } = root;
  const VERSION = "1.1.0";
  const fmt = (x, d = 0) => (x == null ? "–" : Number(x).toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const pl = (n, uno, varios) => `${fmt(n)} ${n === 1 ? uno : varios}`;
  const lista = (a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " y " + a[a.length - 1]);
  const MENORES = new Set(["de", "del", "la", "las", "el", "los", "y", "i", "d", "l", "dels", "les"]);
  const tc = (s) => String(s || "").toLowerCase().replace(/(^|[\s\-'(/])(\p{L}+)/gu, (a, b, w) => b + (b && MENORES.has(w) ? w : w[0].toUpperCase() + w.slice(1)));

  async function ambito(tipo, consulta) {
    if (tipo === "coto") {
      const { coto, parecidos } = Geo.buscarCoto(consulta);
      if (!coto) { const e = new Error(parecidos.length ? "Hay varios cotos que encajan; elige uno." : `No encuentro el coto «${consulta}».`); e.parecidos = parecidos; throw e; }
      return { tipo: "coto", matricula: coto.m, denominacion: coto.n, tipo_coto: coto.tipo, aprovechamiento: coto.aprov, titular: coto.titular,
        terminos_municipales: coto.tm.map(tc), provincia: tc(coto.prov), comarca: coto.comarca, superficie_ha: coto.sup, superficie_forestal_ha: coto.sfor, geom: coto.g,
        titulo: `${coto.n} · ${coto.m}`, corto: "el coto" };
    }
    const mun = await Fuentes.municipio(consulta);
    const cotos = Geo.cotosDeMunicipio(mun.nombre, mun.geom);
    return { tipo: "municipio", municipio: mun.nombre, provincia: mun.provincia, superficie_ha: Math.round(Geo.area(mun.geom) / 1e4),
      cotos_en_el_termino: cotos.map((c) => ({ matricula: c.m, denominacion: c.n })), geom: mun.geom, titulo: `Término municipal de ${mun.nombre}`, corto: "el término municipal" };
  }

  async function generar({ tipo, consulta }, progreso = () => {}) {
    progreso("Localizando el ámbito…");
    const amb = await ambito(tipo, consulta);
    const A = await Bio.analizar(amb.geom, progreso);
    if (!A.c1.length && !A.c10.length) throw new Error("El ámbito no toca ninguna cuadrícula con datos del Banco de Datos de Biodiversidad.");
    progreso("Preparando gráficos y texto…");
    const inf = { amb, A, avisos: [] };
    if (A.resumen.especies_solo_10km > A.resumen.especies_1km) inf.avisos.push("La mayoría de especies solo constan a escala 10 × 10 km: su presencia en el ámbito es posible pero no está localizada con precisión.");
    if (A.resumen.cuadriculas_1km_con_citas < A.resumen.cuadriculas_1km / 2) inf.avisos.push(`Solo ${A.resumen.cuadriculas_1km_con_citas} de las ${A.resumen.cuadriculas_1km} cuadrículas de 1 km tienen citas: el esfuerzo de muestreo es desigual y la ausencia de citas no implica ausencia de especies.`);
    inf.graficos = graficos(inf);
    inf.texto = redactar(inf);
    return inf;
  }

  /* ---------- gráficos ---------- */
  function graficos({ amb, A }) {
    const R = A.resumen, out = [];
    const riq = [{ min: 200, color: "#0b3d4f", label: "200 o más especies" }, { min: 100, color: "#1e7180", label: "100 a 199" }, { min: 50, color: "#4fa3ad", label: "50 a 99" },
      { min: 10, color: "#9fd3d6", label: "10 a 49" }, { min: 1, color: "#d9eef0", label: "1 a 9" }, { min: 0, color: "#f1f1f1", label: "Sin citas" }];
    out.push({ id: "mapa_riqueza", titulo: "Riqueza de especies por cuadrícula UTM 1 × 1 km", ancho_cm: 16,
      svg: G.mapa({ titulo: `Especies citadas por cuadrícula · ${amb.titulo}`, sub: "Cuadrículas UTM 1 × 1 km que tocan el ámbito (número de especies citadas)", geom: amb.geom,
        celdas: A.c1, celdas10: A.c10, valor: (c) => c.especies, clases: riq, leyendaTitulo: "Especies por cuadrícula" }) });
    const ult = [{ min: 2015, color: "#1e7180", label: "2015 o después" }, { min: 2000, color: "#4fa3ad", label: "2000-2014" }, { min: 1980, color: "#9fd3d6", label: "1980-1999" },
      { min: 1, color: "#e7d3a6", label: "Antes de 1980" }, { min: 0, color: "#f1f1f1", label: "Sin citas" }];
    out.push({ id: "mapa_actualidad", titulo: "Año de la última cita por cuadrícula", ancho_cm: 16,
      svg: G.mapa({ titulo: `Actualidad de los datos · ${amb.titulo}`, sub: "Año de la cita más reciente en cada cuadrícula de 1 × 1 km", geom: amb.geom,
        celdas: A.c1, celdas10: A.c10, valor: (c) => c.ultima || 0, clases: ult, leyendaTitulo: "Última cita", etiquetas: false }) });
    const gr = R.por_grupo_1km.map((x) => ({ label: x.grupo, value: x.especies, color: ["Flora vascular", "Briófitos", "Líquenes", "Hongos", "Algas"].includes(x.grupo) ? G.C.flora : G.C.fauna }));
    if (gr.length) out.push({ id: "especies_por_grupo", titulo: "Especies por grupo", ancho_cm: 16,
      svg: G.barrasH({ titulo: `Especies por grupo · ${amb.titulo}`, sub: "Especies citadas en las cuadrículas de 1 × 1 km (verde: flora y hongos; ocre: fauna)", items: gr }) });
    const fam = R.familias_flora.map((x) => ({ label: x.familia, value: x.especies, color: G.C.flora }));
    if (fam.length >= 3) out.push({ id: "familias_flora", titulo: "Familias de flora vascular con más especies", ancho_cm: 15,
      svg: G.barrasH({ titulo: `Familias de flora vascular · ${amb.titulo}`, sub: "Las 15 familias con más especies citadas", items: fam }) });
    const decs = Object.entries(A.dec).map(([d, n]) => [+d, n]).filter(([d]) => d >= 1900).sort((a, b) => a[0] - b[0]);
    if (decs.length >= 2) out.push({ id: "registros_por_decada", titulo: "Registros por década", ancho_cm: 15,
      svg: G.columnas({ titulo: `Registros por década · ${amb.titulo}`, sub: "Citas en las cuadrículas de 1 × 1 km según el año de observación", items: decs.map(([d, n]) => ({ label: `${d}s`, value: n })), ejeY: "registros" }) });
    // curva de acumulación de especies (primera cita de cada especie)
    const prim = A.especies.filter((o) => !o.solo10 && o.y0).map((o) => o.y0).sort((a, b) => a - b);
    if (prim.length > 10) {
      const y0 = Math.max(1950, prim[0]), y1 = Math.max(...prim), pts = [];
      let k = prim.filter((y) => y < y0).length;
      for (let y = y0; y <= y1; y++) { k += prim.filter((x) => x === y).length; pts.push([y, k]); }
      out.push({ id: "curva_acumulacion", titulo: "Curva de acumulación de especies", ancho_cm: 15,
        svg: G.linea({ titulo: `Acumulación de especies · ${amb.titulo}`, sub: "Número de especies distintas citadas hasta cada año (indica el esfuerzo de muestreo)", puntos: pts, ejeY: "especies",
          nota: "Si la curva sigue subiendo en los últimos años, el inventario no está completo." }) });
    }
    const caz = A.especies.filter((o) => o.caza);
    if (caz.length) out.push({ id: "especies_cinegeticas", titulo: "Especies cinegéticas citadas", ancho_cm: 15,
      svg: G.barrasH({ titulo: `Especies cinegéticas citadas · ${amb.titulo}`, sub: "Número de registros en cuadrículas de 1 km (en gris, solo a 10 km)",
        items: caz.sort((a, b) => (b.nreg || b.nreg10 / 100) - (a.nreg || a.nreg10 / 100)).slice(0, 24).map((o) => ({ label: o.n ? `${o.n} (${o.c})` : o.c, value: o.nreg || o.nreg10, color: o.solo10 ? "#b9b9b9" : o.caza === "mayor" ? "#7d3c98" : "#b8683a" })),
        nota: "Morado: caza mayor; ocre: caza menor. Lista orientativa: revisar con la orden de vedas vigente." }) });
    const prot = A.especies.filter((o) => o.cat);
    if (prot.length) {
      const fig = {};
      prot.forEach((o) => o.cat.split(";").map((s) => s.trim()).filter(Boolean).forEach((c) => { fig[c] = (fig[c] || 0) + 1; }));
      out.push({ id: "especies_protegidas", titulo: "Especies protegidas por figura", ancho_cm: 15,
        svg: G.barrasH({ titulo: `Especies protegidas · ${amb.titulo}`, sub: "Número de especies citadas en cada catálogo o listado", items: Object.entries(fig).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k.replace("Catálogo Valenciano de Especies de Fauna Amenazadas", "Cat. Valenciano (fauna)").replace("Catálogo Español de Especies Amenazadas", "Cat. Español"), value: v, color: G.C.prot })) }) });
    }
    return out;
  }

  /* ---------- texto ---------- */
  function redactar({ amb, A }) {
    const R = A.resumen, p = [];
    const grupos = R.por_grupo_1km;
    const g = (n) => (grupos.find((x) => x.grupo === n) || {}).especies || 0;
    p.push(`Para inventariar la flora y la fauna ${amb.tipo === "coto" ? "del acotado" : "del término municipal"} se ha consultado el Banco de Datos de Biodiversidad de la Comunitat Valenciana (conjunto BDBCV-General), cuyas citas están referidas a cuadrículas UTM de 1 × 1 km y, en parte, de 10 × 10 km. El ámbito toca ${R.cuadriculas_1km} cuadrículas de 1 km${R.cuadriculas_1km_con_citas === R.cuadriculas_1km ? ", todas ellas con alguna cita," : `, de las que ${R.cuadriculas_1km_con_citas} tienen alguna cita,`} y ${R.cuadriculas_10km} de 10 km.`);
    p.push(`En las cuadrículas de 1 km constan ${fmt(R.especies_1km)} especies a partir de ${fmt(R.registros_1km)} registros: ${fmt(R.flora)} de flora, hongos y líquenes y ${fmt(R.fauna)} de fauna${R.primera_cita ? `, con citas que van de ${R.primera_cita} a ${R.ultima_cita}` : ""}. A ellas se suman ${fmt(R.especies_solo_10km)} especies que solo figuran a escala de 10 km, cuya presencia en el ámbito es posible pero no está localizada.`);
    const fl = g("Flora vascular");
    if (fl) {
      const fam = R.familias_flora.slice(0, 4).map((x) => `${x.familia} (${x.especies})`);
      p.push(`La flora vascular reúne ${fmt(fl)} especies, con las familias ${lista(fam)} como las mejor representadas${g("Briófitos") || g("Líquenes") || g("Hongos") ? `, además de ${lista([g("Briófitos") && pl(g("Briófitos"), "briófito", "briófitos"), g("Líquenes") && pl(g("Líquenes"), "liquen", "líquenes"), g("Hongos") && pl(g("Hongos"), "hongo", "hongos")].filter(Boolean))}` : ""}.`);
    }
    const NV = { Aves: ["especie de ave", "especies de aves"], "Mamíferos": ["de mamífero", "de mamíferos"], Reptiles: ["de reptil", "de reptiles"], Anfibios: ["de anfibio", "de anfibios"], "Peces continentales": ["de pez continental", "de peces continentales"] };
    const vert = Object.keys(NV).filter((k) => g(k)).map((k) => pl(g(k), NV[k][0], NV[k][1]));
    if (vert.length) {
      const inv = R.fauna - ["Aves", "Mamíferos", "Reptiles", "Anfibios", "Peces continentales"].reduce((s, k) => s + g(k), 0);
      p.push(`La fauna citada comprende ${lista(vert)}${inv > 0 ? `, junto a ${pl(inv, "especie de invertebrado", "especies de invertebrados")}` : ""}.`);
    }
    const nom = (o) => (o.n ? `${o.n.toLowerCase()} (${o.c})` : o.c);
    const caz1 = A.especies.filter((o) => o.caza && !o.solo10), caz10 = A.especies.filter((o) => o.caza && o.solo10);
    if (caz1.length || caz10.length) {
      let t = "";
      if (caz1.length) {
        const may = caz1.filter((o) => o.caza === "mayor"), men = caz1.filter((o) => o.caza === "menor").sort((a, b) => b.nreg - a.nreg);
        t += `En las cuadrículas de 1 km constan, de interés cinegético, ${[may.length && `${pl(may.length, "especie", "especies")} de caza mayor: ${lista(may.map(nom))}`, men.length && `${pl(men.length, "especie", "especies")} de caza menor: ${lista(men.slice(0, 8).map(nom))}${men.length > 8 ? ", entre otras" : ""}`].filter(Boolean).join("; y ")}.`;
      } else t += "En las cuadrículas de 1 km no consta ninguna especie de interés cinegético.";
      if (caz10.length) {
        const may = caz10.filter((o) => o.caza === "mayor"), men = caz10.filter((o) => o.caza === "menor");
        t += ` A escala de 10 km ${caz10.length === 1 ? "figura" : "figuran"} además ${lista([...may, ...men].slice(0, 10).map(nom))}${caz10.length > 10 ? ", entre otras" : ""}, cuya presencia en el coto es posible, aunque estas citas no permiten ubicarla con precisión.`;
      }
      if (caz1.concat(caz10).some((o) => o.c.startsWith("Ammotragus lervia"))) t += " El arruí es una especie exótica invasora, por lo que su caza se plantea como control poblacional y no como aprovechamiento.";
      p.push(t);
    }
    const amenazada = (o) => /En peligro|Vulnerable/.test(o.cat || "");
    const etiq = (o) => (o.cat || "").split(";").map((x) => x.trim()).filter((x) => /En peligro|Vulnerable/.test(x))
      .map((x) => `${/peligro/.test(x) ? "en peligro de extinción" : "vulnerable"} en el ${/Español/.test(x) ? "Catálogo Español" : "Catálogo Valenciano"}`).join(" y ");
    const nomAm = (o) => (o.n ? `${o.n.toLowerCase()} (${o.c}; ${etiq(o)})` : `${o.c} (${etiq(o)})`);
    const prot1 = A.especies.filter((o) => o.cat && !o.solo10), prot10 = A.especies.filter((o) => o.cat && o.solo10);
    const orden = (a, b) => (/peligro/.test(b.cat) - /peligro/.test(a.cat)) || ((a.k === "Plantae") - (b.k === "Plantae"));
    const am1 = prot1.filter(amenazada).sort(orden), am10 = prot10.filter(amenazada).sort(orden), resto1 = prot1.filter((o) => !amenazada(o));
    if (prot1.length) {
      let t = `En las cuadrículas de 1 km ${prot1.length === 1 ? "consta una especie" : `constan ${prot1.length} especies`} con alguna figura de protección legal.`;
      if (am1.length) t += ` ${am1.length === 1 ? "Una de ellas está catalogada como amenazada" : `${am1.length} de ellas están catalogadas como amenazadas`}: ${lista(am1.slice(0, 8).map(nomAm))}${am1.length > 8 ? ", entre otras" : ""}.`;
      if (resto1.length) t += ` ${am1.length ? (resto1.length === 1 ? "La otra figura" : "Las demás figuran") : (resto1.length === 1 ? "Figura" : "Figuran")} en el Listado de Especies Silvestres en Régimen de Protección Especial o en los listados valencianos de especies protegidas${resto1.length > 1 ? `, como ${lista(resto1.slice(0, 5).map(nom))}` : `: ${nom(resto1[0])}`}.`;
      p.push(t);
    }
    if (prot10.length) p.push(`A escala de 10 km se citan además ${prot10.length === 1 ? "una especie protegida" : `${prot10.length} especies protegidas`}${am10.length ? `, entre ellas ${am10.length === 1 ? "una amenazada" : `${am10.length} amenazadas`} (${lista(am10.slice(0, 6).map(nom))}${am10.length > 6 ? ", entre otras" : ""})` : ""}, cuya presencia en el ámbito no puede confirmarse con estas citas.`);
    if (prot1.length || prot10.length) p.push("La presencia de especies protegidas debe tenerse en cuenta al programar el aprovechamiento, los periodos de actividad y las mejoras de hábitat.");
    const intro = A.especies.filter((o) => o.intro && !o.solo10);
    if (intro.length) p.push(intro.length === 1 ? `Se ha citado una especie introducida o no nativa, ${intro[0].c}.` : `Se han citado ${intro.length} especies introducidas o no nativas, como ${lista(intro.slice(0, 5).map((o) => o.c))}.`);
    p.push("Conviene recordar que una cita asociada a una cuadrícula que toca el ámbito no acredita por sí sola que la observación se produjera dentro de su perímetro, y que la falta de citas en una cuadrícula refleja muchas veces falta de muestreo y no ausencia de especies. Además, el Banco de Datos no publica la localización de buena parte de las especies catalogadas como en peligro de extinción o vulnerables en los catálogos valencianos, de modo que su ausencia en este inventario no permite descartar su presencia.");
    return { titulo: "Flora y fauna", parrafos: p };
  }

  /* ---------- JSON (compatible con el importador del Generador PTOC: schema biodiversidad-cv.report) ---------- */
  async function json(inf, conPng = true) {
    const { amb, A } = inf;
    const ESP = Bio.especies();
    const rec = (id, cod, y) => { const e = ESP[id]; return { scientificName: e.a ? `${e.c} ${e.a}` : e.c, kingdom: e.k, class: e.cl, order: e.o, family: e.fa, year: y ? String(y) : "", verbatimCoordinates: cod }; };
    const r1 = [], r10 = [];
    for (const c of A.c1) (await Bio.registros(c.cod)).forEach(([id, y, k = 1]) => { for (let i = 0; i < k; i++) r1.push(rec(id, c.cod, y)); });
    for (const c of A.c10) (await Bio.registros(c.cod)).forEach(([id, y, k = 1]) => { for (let i = 0; i < k; i++) r10.push(rec(id, c.cod, y)); });
    const graficos = [];
    for (const g of inf.graficos) {
      const o = { id: g.id, titulo: g.titulo, ancho_cm: g.ancho_cm, svg: g.svg };
      if (conPng) o.png_base64 = (await G.aPng(g.svg)).split(",")[1];
      graficos.push(o);
    }
    const { geom, titulo, corto, ...ambito } = amb;
    const I = Bio.indice();
    return {
      schema: "biodiversidad-cv.report",
      schema_version: "2.0.0",
      generated_at_utc: new Date().toISOString(),
      application: { name: "Biodiversidad-Chimo", version: VERSION, author: "Joaquín Gómez Bau" },
      case: { coto_matricula: amb.matricula || null, municipio: amb.municipio || null, tipo: amb.tipo },
      source: { dataset: I.fuente, archivo: I.archivo, publicado: I.publicado, preparado: I.preparado },
      ambito: { ...ambito, geometria: geom },
      territorial_analysis: {
        utm_1km: { grid_ids: A.c1.map((c) => c.cod), cells: A.c1 },
        utm_10km: { grid_ids: A.c10.map((c) => c.cod), cells: A.c10 },
      },
      occurrence_records: { utm_1km: r1, utm_10km: r10 },
      resumen: A.resumen,
      especies: A.especies.map((o) => ({ nombre_cientifico: o.c, autor: o.a, nombre_comun: o.n, grupo: o.g, flora: o.f, familia: o.fa, orden: o.o, clase: o.cl,
        registros_1km: o.nreg, registros_10km: o.nreg10, cuadriculas_1km: o.celdas, cuadriculas_10km: o.c10, primera_cita: o.y0, ultima_cita: o.y1, solo_10km: o.solo10,
        introducida: o.intro, cinegetica: o.caza, proteccion: o.p || null, catalogos: o.cat || null, otras_figuras: o.otr || null })),
      registros_por_decada: A.dec,
      graficos,
      texto_ptoc: inf.texto,
      avisos: [...inf.avisos, "Los registros asociados a cuadrículas UTM que tocan el ámbito no acreditan por sí solos que la observación se produjera dentro del perímetro."],
      metodologia: {
        cuadriculas: "Cuadrículas UTM (ETRS89, husos 30 y 31) calculadas a partir del código de cada cita; se incluyen las que tocan el ámbito, con la fracción de su superficie que cae dentro.",
        especies: "Nombre científico reducido a binomio (o trinomio con subespecie o variedad). Se descartan citas marinas y peces no continentales.",
        proteccion: `Estado legal según el Real Decreto 139/2011 (Listado de Especies Silvestres en Régimen de Protección Especial y Catálogo Español de Especies Amenazadas), texto consolidado del BOE con última modificación de 19-10-2026, y la Orden 2/2022 de la Conselleria (Catálogos Valencianos de Especies de Flora y Fauna Amenazadas, flora protegida no catalogada, flora vigilada y fauna protegida). Fuente usada en este informe: ${Bio.legal().detalle}.`,
        cinegeticas: "Lista orientativa de especies cazables en la Comunitat Valenciana; revisar con la orden de vedas vigente.",
      },
    };
  }

  root.Informe = { generar, json, VERSION };
})(typeof self !== "undefined" ? self : this);
