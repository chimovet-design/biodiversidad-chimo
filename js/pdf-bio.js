/* Informe PDF de Biodiversidad-Chimo (coto o municipio) y ficha PDF de una especie localizada. */
(function (root) {
  "use strict";
  const n0 = (v) => PDF.num(v, 0), n1 = (v) => PDF.num(v, 1);
  const sinAcento = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
  const archivo = (s) => sinAcento(s).replace(/[^A-Za-z0-9 ._-]+/g, " ").replace(/\s+/g, " ").trim();

  // figura legal abreviada para tablas
  function abrev(o) {
    const c = o.cat || "", r = [];
    if (/Español[^;]*peligro/.test(c)) r.push("CEEA: EP"); else if (/Español[^;]*Vulnerable/.test(c)) r.push("CEEA: VU");
    if (/Valenciano[^;]*peligro/.test(c)) r.push("CV: EP"); else if (/Valenciano[^;]*Vulnerable/.test(c)) r.push("CV: VU");
    if (/LESRPE/.test(c) && !r.some((x) => x.startsWith("CEEA"))) r.push("LESRPE");
    if (/protegida no catalogada/.test(c)) r.push("Flora prot. CV");
    if (/Fauna protegida \(CV\)/.test(c)) r.push("Fauna prot. CV");
    if (!c && /vigilada/.test(o.otr || "")) r.push("Vigilada CV");
    return r.join(" · ");
  }
  const amenazada = (o) => /En peligro|Vulnerable/.test(o.cat || "");
  const nomComun = (o) => o.n || "";

  async function png(svg) { return Graficos.aPng(svg, 2.5); }
  const fecha = (iso) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }) : "");
  function fuentes(amb) {
    const I = Bio.indice();
    return [
      `Citas de flora y fauna: ${I.fuente}, versión ${String(I.archivo || "").replace("dwca-bdbcv-general-", "")}${I.publicado ? ` (publicada el ${fecha(I.publicado)})` : ""}. Generalitat Valenciana.`,
      "Protección legal: Real Decreto 139/2011 (Listado de Especies Silvestres en Régimen de Protección Especial y Catálogo Español de Especies Amenazadas), texto consolidado del BOE con última modificación de 19 de octubre de 2026; y Orden 2/2022, de 16 de febrero, de la Conselleria de Agricultura, Desarrollo Rural, Emergencia Climática y Transición Ecológica (DOGV núm. 9285, de 24-02-2022).",
      amb && amb.tipo !== "coto" ? "Límite municipal: OpenStreetMap (servicio Nominatim)." : "Cotos de caza: Institut Cartogràfic Valencià, capa de espacios cinegéticos (Caza.EECC).",
      "Cuadrículas UTM: sistema ETRS89, husos 30 y 31, calculadas a partir del código de cada cita.",
    ];
  }

  async function informe(inf, VERSION) {
    const { amb, A, texto, graficos } = inf, R = A.resumen, I = Bio.indice(), L = Bio.legal();
    const nombreAmb = amb.tipo === "coto" ? `${amb.matricula} · ${amb.denominacion || ""}` : `Término municipal de ${amb.municipio || amb.titulo}`;
    const doc = await PDF.nuevo({ app: "Biodiversidad-Chimo", version: VERSION, tipo: "Informe de biodiversidad", ambito: nombreAmb });
    const datos = amb.tipo === "coto"
      ? [["Matrícula", amb.matricula], ["Denominación", amb.denominacion], ["Tipo y aprovechamiento", [amb.tipo_coto, amb.aprovechamiento && `caza ${String(amb.aprovechamiento).toLowerCase()}`].filter(Boolean).join(" · ")],
        ["Titular", amb.titular], ["Términos municipales", (amb.terminos_municipales || []).join(", ")], ["Provincia y comarca", [amb.provincia, amb.comarca].filter(Boolean).join(" · ")],
        ["Superficie", amb.superficie_ha != null ? `${n1(amb.superficie_ha)} ha${amb.superficie_forestal_ha != null ? ` (forestal ${n1(amb.superficie_forestal_ha)} ha)` : ""}` : ""]]
      : [["Término municipal", amb.municipio || amb.titulo], ["Provincia", amb.provincia], ["Superficie", amb.superficie_ha != null ? `${n0(amb.superficie_ha)} ha` : ""]];
    doc.portada({ titulo: "Informe de biodiversidad", subtitulo: "Flora y fauna citadas en el Banco de Datos de Biodiversidad de la Comunitat Valenciana", ambito: nombreAmb,
      datos: datos.filter(([, v]) => v), fuentes: fuentes(amb),
      nota: "Informe generado automáticamente a partir de las citas del Banco de Datos de Biodiversidad asociadas a cuadrículas UTM de 1 × 1 km y 10 × 10 km que tocan el ámbito. Las citas no acreditan por sí solas que la observación se hiciera dentro del perímetro." });

    /* 1. Resumen */
    doc.h1("Resumen del inventario");
    doc.kpis([[n0(R.especies_1km), "Especies en cuadrículas de 1 km", `+ ${n0(R.especies_solo_10km)} solo a 10 km`], [n0(R.registros_1km), "Registros a escala 1 km", `${n0(R.registros_10km)} a 10 km`],
      [`${R.cuadriculas_1km_con_citas} / ${R.cuadriculas_1km}`, "Cuadrículas 1 km con citas", `${R.cuadriculas_10km} de 10 km`], [`${R.primera_cita || "–"}–${R.ultima_cita || "–"}`, "Periodo de las citas", ""]]);
    const am1 = A.especies.filter((o) => amenazada(o) && !o.solo10), prot1 = A.especies.filter((o) => o.cat && !o.solo10);
    doc.kpis([[n0(R.flora), "Especies de flora, hongos y líquenes (1 km)", ""], [n0(R.fauna), "Especies de fauna (1 km)", ""],
      [n0(prot1.length), "Especies protegidas (1 km)", `${am1.length} amenazadas`], [n0(R.cinegeticas), "Especies cinegéticas", `${n0(R.introducidas)} introducidas`]]);
    const g10 = new Map((R.por_grupo_solo_10km || []).map((g) => [g.grupo, g.especies]));
    const grupos = [...new Set([...(R.por_grupo_1km || []).map((g) => g.grupo), ...g10.keys()])];
    doc.tabla({ titulo: "Especies por grupo taxonómico", cab: ["Grupo", "Especies en cuadrículas de 1 km", "Además, solo a 10 km"], der: [1, 2], anchos: [70],
      filas: grupos.map((g) => [g, n0(((R.por_grupo_1km || []).find((x) => x.grupo === g) || {}).especies || 0), n0(g10.get(g) || 0)]),
      pie: ["Total", n0(R.especies_1km), n0(R.especies_solo_10km)] });

    /* 2. Mapas */
    const fig = async (id) => { const g = graficos.find((x) => x.id === id); if (g) doc.figura(await png(g.svg), g.ancho_cm, g.titulo); };
    doc.h1("Distribución de las citas");
    doc.p("Los mapas muestran las cuadrículas UTM de 1 × 1 km que tocan el ámbito. La primera refleja el número de especies citadas en cada cuadrícula y la segunda el año de la última cita, que indica lo actualizada que está la información.");
    await fig("mapa_riqueza"); await fig("mapa_actualidad");

    /* 3. Composición */
    doc.h1("Composición del inventario");
    await fig("especies_por_grupo");
    if ((R.familias_flora || []).length) {
      await fig("familias_flora");
      const fam = {}; A.especies.filter((o) => o.f && !o.solo10 && o.fa).forEach((o) => { fam[o.fa] = (fam[o.fa] || 0) + 1; });
      doc.tabla({ titulo: "Familias de flora con especies citadas en las cuadrículas de 1 km", cab: ["Familia", "Especies"], der: [1], anchos: [90],
        filas: Object.entries(fam).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([f, n]) => [f, n0(n)]) });
    }
    await fig("registros_por_decada");
    const dec = Array.isArray(A.dec) ? A.dec : Object.entries(A.dec || {});
    if (dec.length) doc.tabla({ titulo: "Registros por década (cuadrículas de 1 km)", cab: ["Década", "Registros"], der: [1], anchos: [60],
      filas: dec.map((d) => Array.isArray(d) ? [d[0] === "0" || d[0] === 0 ? "Sin año" : `${d[0]}s`, n0(d[1])] : [d.decada || d.d, n0(d.registros || d.n)]) });
    await fig("curva_acumulacion");

    /* 4. Texto */
    doc.h1("Texto propuesto para el plan: flora y fauna");
    texto.parrafos.forEach((t) => doc.p(t));

    /* 5. Protección */
    doc.h1("Especies amenazadas y protegidas");
    doc.p(`Figuras de protección según el Real Decreto 139/2011 (Listado de Especies Silvestres en Régimen de Protección Especial, LESRPE, y Catálogo Español de Especies Amenazadas, CEEA), texto consolidado del BOE con última modificación de 19-10-2026, y la Orden 2/2022 de la Conselleria (Catálogos Valencianos de Especies de Flora y Fauna Amenazadas, CV, flora protegida no catalogada, fauna protegida y flora vigilada). Fuente usada: ${L.detalle}.`, { tam: 9.5 });
    const orden = (a, b) => (/peligro/.test(b.cat) - /peligro/.test(a.cat)) || (+(a.k === "Plantae") - +(b.k === "Plantae")) || a.c.localeCompare(b.c);
    const amen = A.especies.filter(amenazada).sort((a, b) => (+a.solo10 - +b.solo10) || orden(a, b));
    doc.h2("Especies amenazadas (en peligro de extinción o vulnerables)");
    if (amen.length) doc.tabla({ titulo: "Especies catalogadas como amenazadas citadas en el ámbito o su entorno", cab: ["Especie", "Nombre común", "Grupo", "Catálogo", "Escala", "Última cita"],
      cursiva: [0], anchos: [42, 34, 24, 34, 16], der: [5], tam: 8.2,
      filas: amen.map((o) => [o.c, nomComun(o), o.g, abrev(o), o.solo10 ? "10 km" : "1 km", o.y1 || "–"]),
      nota: "CEEA: Catálogo Español de Especies Amenazadas. CV: Catálogo Valenciano. EP: en peligro de extinción; VU: vulnerable. «10 km»: solo citada en cuadrículas de 10 × 10 km, sin localización precisa." });
    else doc.p("No se ha citado ninguna especie catalogada como amenazada en las cuadrículas del ámbito.");
    doc.aviso("El Banco de Datos no publica la localización de buena parte de las especies catalogadas como en peligro de extinción o vulnerables en los catálogos valencianos. Su ausencia en este inventario no permite descartar su presencia.");
    const resto = A.especies.filter((o) => o.cat && !amenazada(o) && !o.solo10).sort((a, b) => a.g.localeCompare(b.g) || a.c.localeCompare(b.c));
    doc.h2("Otras especies protegidas citadas en las cuadrículas de 1 km");
    if (resto.length) doc.tabla({ titulo: "Especies protegidas no catalogadas como amenazadas (1 km)", cab: ["Especie", "Nombre común", "Grupo", "Figura", "Registros", "Última cita"],
      cursiva: [0], anchos: [44, 38, 24, 30, 16], der: [4, 5], tam: 8.2, filas: resto.map((o) => [o.c, nomComun(o), o.g, abrev(o), n0(o.nreg), o.y1 || "–"]),
      nota: "LESRPE: Listado de Especies Silvestres en Régimen de Protección Especial. Flora prot. CV: flora protegida no catalogada; Fauna prot. CV: fauna protegida (Orden 2/2022)." });
    else doc.p("No constan otras especies protegidas a escala de 1 km.");
    const vig = A.especies.filter((o) => !o.cat && /vigilada/.test(o.otr || "") && !o.solo10);
    if (vig.length) doc.tabla({ titulo: "Flora vigilada citada en las cuadrículas de 1 km (Orden 2/2022, anexo III; no es una figura de protección)", cab: ["Especie", "Familia", "Registros", "Última cita"],
      cursiva: [0], anchos: [70, 50], der: [2, 3], filas: vig.map((o) => [o.c, o.fa || "", n0(o.nreg), o.y1 || "–"]) });
    await fig("especies_protegidas");

    /* 6. Cinegéticas e introducidas */
    doc.h1("Especies cinegéticas e introducidas");
    const caz = A.especies.filter((o) => o.caza).sort((a, b) => a.caza.localeCompare(b.caza) || (+a.solo10 - +b.solo10) || b.nreg - a.nreg);
    if (caz.length) doc.tabla({ titulo: "Especies de interés cinegético citadas", cab: ["Especie", "Nombre común", "Caza", "Escala", "Registros 1 km", "Última cita"],
      cursiva: [0], anchos: [44, 40, 18, 16, 24], der: [4, 5], filas: caz.map((o) => [o.c, nomComun(o), o.caza, o.solo10 ? "10 km" : "1 km", o.solo10 ? "–" : n0(o.nreg), o.y1 || "–"]),
      nota: "Lista orientativa de especies cazables en la Comunitat Valenciana; revisar con la orden de vedas vigente. El arruí es especie exótica invasora: su caza es de control poblacional." });
    else doc.p("No se han citado especies de interés cinegético.");
    await fig("especies_cinegeticas");
    const intro = A.especies.filter((o) => o.intro && !o.solo10);
    if (intro.length) doc.tabla({ titulo: "Especies introducidas o no nativas citadas en las cuadrículas de 1 km", cab: ["Especie", "Nombre común", "Grupo", "Registros", "Última cita"],
      cursiva: [0], anchos: [55, 45, 30], der: [3, 4], filas: intro.map((o) => [o.c, nomComun(o), o.g, n0(o.nreg), o.y1 || "–"]) });

    /* 7. Cuadrículas */
    doc.h1("Cuadrículas UTM analizadas");
    doc.tabla({ titulo: "Cuadrículas UTM de 1 × 1 km que tocan el ámbito", cab: ["Cuadrícula", "% dentro del ámbito", "Especies", "Registros", "Protegidas", "Última cita"], der: [1, 2, 3, 4, 5],
      filas: A.c1.map((c) => [c.cod, n1(c.fr), n0(c.especies), n0(c.registros), n0(c.protegidas), c.ultima || "–"]) });
    doc.tabla({ titulo: "Cuadrículas UTM de 10 × 10 km que tocan el ámbito", cab: ["Cuadrícula", "% dentro del ámbito", "Especies", "Registros"], der: [1, 2, 3],
      filas: A.c10.map((c) => [c.cod, n1(c.fr), n0(c.especies_10km), n0(c.registros_10km)]) });

    /* 8. Metodología y avisos */
    doc.h1("Fuentes, metodología y avisos");
    doc.h2("Origen de los datos");
    doc.vinetas(fuentes(amb), { tam: 9.5 });
    doc.h2("Metodología");
    doc.vinetas([
      `Datos: ${I.fuente}${I.archivo ? `, archivo ${I.archivo}` : ""}${I.publicado ? `, publicado ${I.publicado}` : ""}. Se han usado ${n0(I.registros_usados)} registros útiles de ${n0(I.registros_totales)} (se descartan citas marinas y sin cuadrícula válida).`,
      "Cuadrículas UTM (ETRS89, husos 30 y 31) calculadas a partir del código de cada cita. Se incluyen las que tocan el ámbito, con la fracción de su superficie que cae dentro.",
      "Nombres científicos reducidos a binomio, o trinomio con subespecie o variedad. Las especies citadas solo en cuadrículas de 10 km se tratan aparte.",
      "Protección legal: Real Decreto 139/2011 (LESRPE y CEEA, consolidado a 19-10-2026) y Orden 2/2022 de la Conselleria. Solo se aplican las poblaciones que afectan a la Comunitat Valenciana.",
      "Especies cinegéticas: lista orientativa; debe contrastarse con la orden de vedas vigente.",
    ], { tam: 9.5 });
    doc.h2("Avisos");
    [...inf.avisos, "Los registros asociados a cuadrículas UTM que tocan el ámbito no acreditan por sí solos que la observación se produjera dentro del perímetro, y la falta de citas suele reflejar falta de muestreo y no ausencia de especies."].forEach((t) => doc.aviso(t));

    /* Anexos */
    const porG = (L0) => { const m = {}; L0.forEach((o) => { (m[o.g] = m[o.g] || []).push(o); }); return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])); };
    const lista1 = A.especies.filter((o) => !o.solo10).sort((a, b) => a.c.localeCompare(b.c));
    doc.h1("Anexo I. Especies citadas en las cuadrículas de 1 km", { anexo: true, nueva: true });
    doc.p(`Relación completa de las ${n0(lista1.length)} especies citadas en las cuadrículas de 1 × 1 km que tocan el ámbito, ordenadas por grupo. Para cada especie se indican los registros a 1 km, el número de cuadrículas de 1 km en que aparece, la primera y la última cita y su figura de protección.`, { tam: 9.5 });
    for (const [g, L2] of porG(lista1)) {
      doc.h2(`${g} (${L2.length} especies)`);
      doc.tabla({ cab: ["Especie", "Nombre común", "Familia", "Reg.", "Cuadr.", "Primera", "Última", "Protección / otros"], cursiva: [0], anchos: [40, 28, 24, 10, 11, 12, 12], der: [3, 4, 5, 6], tam: 7.4,
        filas: L2.map((o) => [o.c, nomComun(o), o.fa || "", n0(o.nreg), n0((o.celdas || []).length), o.y0 || "–", o.y1 || "–", [abrev(o), o.caza ? `caza ${o.caza}` : "", o.intro ? "introducida" : ""].filter(Boolean).join(" · ")]) });
    }
    const lista10 = A.especies.filter((o) => o.solo10).sort((a, b) => a.c.localeCompare(b.c));
    if (lista10.length) {
      doc.h1("Anexo II. Especies citadas solo en las cuadrículas de 10 km", { anexo: true, nueva: true });
      doc.p(`Relación de las ${n0(lista10.length)} especies que no constan en las cuadrículas de 1 km pero sí en las de 10 × 10 km que tocan el ámbito. Su presencia en el ámbito es posible, pero estas citas no permiten localizarla con precisión.`, { tam: 9.5 });
      for (const [g, L2] of porG(lista10)) {
        doc.h2(`${g} (${L2.length} especies)`);
        doc.tabla({ cab: ["Especie", "Nombre común", "Familia", "Reg. 10 km", "Cuadrículas 10 km", "Primera", "Última", "Protección / otros"], cursiva: [0], anchos: [40, 28, 24, 13, 20, 12, 12], der: [3, 5, 6], tam: 7.4,
          filas: L2.map((o) => [o.c, nomComun(o), o.fa || "", n0(o.nreg10), (o.c10 || []).join(", "), o.y0 || "–", o.y1 || "–", [abrev(o), o.caza ? `caza ${o.caza}` : "", o.intro ? "introducida" : ""].filter(Boolean).join(" · ")]) });
      }
    }
    doc.h1("Anexo III. Especies de cada cuadrícula de 1 km", { anexo: true, nueva: true });
    doc.p("Para cada cuadrícula UTM de 1 × 1 km que toca el ámbito, especies citadas en ella. Las especies con figura de protección van marcadas con un asterisco (*).", { tam: 9.5 });
    const porCelda = {}; lista1.forEach((o) => (o.celdas || []).forEach((c) => { (porCelda[c] = porCelda[c] || []).push(o); }));
    for (const c of A.c1) {
      const L3 = (porCelda[c.cod] || []).sort((a, b) => a.g.localeCompare(b.g) || a.c.localeCompare(b.c));
      doc.h2(`${c.cod} · ${n1(c.fr)} % dentro del ámbito · ${L3.length} especies · última cita ${c.ultima || "–"}`);
      if (!L3.length) { doc.p("Sin citas.", { tam: 9 }); continue; }
      const gs = porG(L3);
      gs.forEach(([g, L4]) => doc.p(`${g}: ${L4.map((o) => o.c + (o.cat ? "*" : "")).join(", ")}.`, { tam: 8.6, despues: 1.2 }));
      doc.y += 1.5;
    }

    doc.guardar(`${archivo(amb.tipo === "coto" ? `Biodiversidad-Chimo ${amb.matricula}` : `Biodiversidad-Chimo ${amb.municipio || "municipio"}`)}.pdf`);
  }

  async function especie(b, VERSION) {
    const { e, R, nombre, svg } = b;
    const doc = await PDF.nuevo({ app: "Biodiversidad-Chimo", version: VERSION, tipo: "Localización de especie", ambito: `${e.c} · ${nombre}` });
    doc.portada({ titulo: "Localización de una especie", subtitulo: "Citas del Banco de Datos de Biodiversidad de la Comunitat Valenciana", ambito: `${e.c}${e.n ? ` (${e.n})` : ""}`,
      datos: [["Ámbito", nombre], ["Grupo y familia", [e.g, e.fa].filter(Boolean).join(" · ")], ["Protección legal", e.cat || (/vigilada/.test(e.otr || "") ? "Flora vigilada (CV)" : "Sin figura de protección")],
        ["Cuadrículas 1 km con citas", `${R.celdas.length} de ${R.total_1km}`], ["Cuadrículas 10 km con citas", String(R.celdas10.length)]], fuentes: fuentes(/^Término municipal/.test(nombre) ? { tipo: "municipio" } : { tipo: "coto" }) });
    doc.h1("Distribución en el ámbito");
    const tot = R.celdas.reduce((s, c) => s + c.registros, 0);
    if (R.celdas.length) {
      doc.kpis([[String(R.celdas.length), "Cuadrículas de 1 km con citas", `de ${R.total_1km} del ámbito`], [n0(tot), "Registros a 1 km", ""],
        [String(Math.max(0, ...R.celdas.map((c) => c.ultima || 0)) || "–"), "Última cita", ""], [String(R.celdas10.length), "Cuadrículas 10 km", "con citas a esa escala"]]);
      if (svg) doc.figura(await png(svg), 16, `Cuadrículas de 1 × 1 km con citas de ${e.c} según el año de la última cita`);
      doc.tabla({ titulo: "Cuadrículas de 1 km con citas", cab: ["Cuadrícula", "% en el ámbito", "Registros", "Primera", "Última", "Años con citas", "Cotos"], der: [1, 2, 3, 4], anchos: [24, 18, 16, 15, 15, 40], tam: 8,
        filas: R.celdas.map((c) => [c.cod, n1(c.fr), n0(c.registros), c.primera || "–", c.ultima || "–", (c.anos || []).join(", "), (c.cotos || []).join(", ")]) });
    } else doc.p(`No hay citas a escala de 1 km de esta especie en el ámbito.${R.celdas10.length ? ` Sí consta en ${R.celdas10.length} cuadrícula(s) de 10 km: ${R.celdas10.map((c) => c.cod).join(", ")}.` : ""}`);
    doc.aviso("Una cita asociada a una cuadrícula no acredita por sí sola que la observación se hiciera dentro del ámbito, y la falta de citas suele reflejar falta de muestreo. El Banco de Datos no publica la localización precisa de muchas especies amenazadas.");
    doc.guardar(`${archivo(`Biodiversidad-Chimo ${e.c} ${nombre.replace(/^Término municipal de /, "")}`)}.pdf`);
  }

  root.PdfBio = { informe, especie };
})(window);
