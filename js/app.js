/* Biodiversidad-Chimo · interfaz. */
{
  const $ = (s) => document.querySelector(s);
  const { Fuentes, Geo, Bio, Informe, Graficos: G, UTM } = self;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (x, d = 0) => (x == null ? "–" : Number(x).toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }));
  let tipo = "coto", actual = null, ocupado = false, espSel = null, busq = null;

  let tT;
  function toast(m, malo) { const t = $("#toast"); t.textContent = m; t.style.background = malo ? "#c8313c" : "#103b55"; t.style.opacity = 1; t.style.transform = "none"; clearTimeout(tT); tT = setTimeout(() => { t.style.opacity = 0; t.style.transform = "translateY(8px)"; }, 4200); }
  function estado(html, clase = "") { const e = $("#estado"); e.className = "estado" + (html ? " on " + clase : ""); e.innerHTML = html || ""; }

  /* ---------- capa de cotos (igual que METEO-Chimo) ---------- */
  const idb = {
    abrir: () => new Promise((ok, mal) => { const r = indexedDB.open("biodiversidad-chimo", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }),
    async get(k) { try { const db = await this.abrir(); return await new Promise((ok) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); } catch (e) { return null; } },
    async set(k, v) { try { const db = await this.abrir(); await new Promise((ok, mal) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = ok; t.onerror = () => mal(t.error); }); } catch (e) { /* sin almacenamiento */ } },
    async del(k) { try { const db = await this.abrir(); db.transaction("kv", "readwrite").objectStore("kv").delete(k); } catch (e) { /* nada */ } },
  };
  async function cargarCapa() {
    const propia = await idb.get("capa");
    Geo.cargarCapa(propia || (await (await fetch("data/cotos_cv.json")).json()));
    const c = Geo.capa();
    $("#dlCotos").innerHTML = c.cotos.map((x) => `<option value="${esc(x.m)}">${esc(x.n)} · ${esc(x.tm[0] || "")}</option>`).join("");
    $("#capaInfo").innerHTML = `<b>${c.cotos.length.toLocaleString("es-ES")}</b> espacios cinegéticos cargados · ${esc(c.meta.fuente || "")}`;
  }

  /* ---------- pestañas ---------- */
  function ponerTipo(t) {
    tipo = t;
    document.querySelectorAll(".seg button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    const q = $("#q");
    $("#cajaEsp").hidden = t !== "especie";
    $("#fBuscar").classList.toggle("esp", t === "especie");
    q.placeholder = t === "coto" ? "Matrícula o nombre del coto (p. ej. V-10454)" : t === "municipio" ? "Nombre del municipio (p. ej. Requena)" : "Municipio o matrícula de coto donde buscar";
    q.setAttribute("list", t === "coto" ? "dlCotos" : t === "especie" ? "dlCotos" : "");
    $("#bGen").textContent = t === "especie" ? "Buscar" : "Generar informe";
  }

  /* ---------- sugerencias de especie ---------- */
  let sugIdx = -1;
  async function sugerir() {
    await Bio.cargarBase();
    const v = $("#qEsp").value; espSel = null;
    const L = v.length < 3 ? [] : Bio.buscarEspecie(v).slice(0, 15);
    const ul = $("#lsEsp");
    ul.hidden = !L.length; sugIdx = -1;
    ul.innerHTML = L.map((e) => `<li data-id="${e.id}"><i>${esc(e.c)}</i>${e.n ? ` · ${esc(e.n)}` : ""} <small>(${esc(e.g)})</small></li>`).join("");
  }
  function elegirEsp(id) { const e = Bio.especies()[id]; espSel = e; $("#qEsp").value = e.n ? `${e.c} · ${e.n}` : e.c; $("#lsEsp").hidden = true; }

  /* ---------- recientes ---------- */
  const recientes = () => Fuentes.cache.get("recientes") || [];
  function pintarRecientes() { $("#recientes").innerHTML = recientes().map((r, i) => `<button type="button" data-rec="${i}">${esc(r.etiqueta)}</button>`).join(""); }
  function anotar(r) { const l = recientes().filter((x) => x.etiqueta !== r.etiqueta); l.unshift(r); Fuentes.cache.set("recientes", l.slice(0, 8), 3650); pintarRecientes(); }

  /* ---------- generar ---------- */
  async function generar() {
    if (ocupado) return;
    const q = $("#q").value.trim();
    if (!q) { toast(tipo === "especie" ? "Escribe el municipio o coto donde buscar." : "Escribe una matrícula o un municipio.", true); return; }
    ocupado = true; $("#bGen").disabled = true; $("#vacio").style.display = "none";
    const t0 = performance.now(), prog = (m) => estado(`${esc(m)}<div class="barra"><i></i></div>`);
    try {
      prog("Cargando el Banco de Datos de Biodiversidad…");
      await Bio.cargarBase();
      if (tipo === "especie") await buscar(q, prog);
      else {
        const inf = await Informe.generar({ tipo, consulta: q }, prog);
        actual = inf; pintarInforme(inf);
        const et = inf.amb.tipo === "coto" ? inf.amb.matricula : inf.amb.municipio;
        anotar({ tipo, q: et, etiqueta: et });
        const u = new URL(location.href); u.search = `?${tipo}=${encodeURIComponent(et)}`; history.replaceState(null, "", u);
      }
      estado(""); toast(`Listo en ${((performance.now() - t0) / 1000).toFixed(1)} s.`);
    } catch (e) {
      console.error(e);
      let h = `<b>No se ha podido completar.</b> ${esc(e.message)}`;
      if (e.parecidos && e.parecidos.length) h += `<div class="parecidos">${e.parecidos.map((c) => `<button class="btn" type="button" data-coto="${esc(c.m)}">${esc(c.m)} · ${esc(c.n)}</button>`).join("")}</div>`;
      estado(h, "err");
    } finally { ocupado = false; $("#bGen").disabled = false; }
  }

  /* ---------- informe ---------- */
  function pintarInforme(inf) {
    const { amb, A } = inf, R = A.resumen;
    const sub = amb.tipo === "coto"
      ? `${esc(amb.terminos_municipales.join(", "))} · ${esc(amb.provincia)} · ${fmt(amb.superficie_ha)} ha · caza ${esc((amb.aprovechamiento || "").toLowerCase())}`
      : `${esc(amb.provincia)} · ${fmt(amb.superficie_ha)} ha · ${amb.cotos_en_el_termino.length} cotos en el término`;
    const fila = (o) => `<tr class="${o.cat ? "prot" : ""}"><td class="it">${esc(o.c)}</td><td>${esc(o.n || "")}</td><td>${esc(o.g)}</td><td>${esc(o.fa || "")}</td><td>${o.nreg || "–"}</td><td>${o.celdas.length || "–"}</td><td>${o.y0 || "–"}</td><td>${o.y1 || "–"}</td><td>${o.solo10 ? "10 km" : "1 km"}</td><td>${esc(o.cat || (/vigilada/.test(o.otr || "") ? "Flora vigilada (CV)" : ""))}${o.caza ? ` <b>${o.caza === "mayor" ? "Caza mayor" : "Caza menor"}</b>` : ""}${o.intro ? " <i>Introducida</i>" : ""}</td></tr>`;
    const cabEsp = `<thead><tr><th>Especie</th><th>Nombre común</th><th>Grupo</th><th>Familia</th><th>Citas</th><th>Cuadr.</th><th>1.ª cita</th><th>Última</th><th>Escala</th><th>Protección / interés</th></tr></thead>`;
    const tabla = (arr, id) => `<div class="tabla-larga scroll"><table id="${id || ""}">${cabEsp}<tbody>${arr.map(fila).join("")}</tbody></table></div>`;
    const prot = A.especies.filter((o) => o.cat), caz = A.especies.filter((o) => o.caza), intro = A.especies.filter((o) => o.intro && !o.solo10);
    $("#ficha").innerHTML = `
      <div class="cab"><div><h2>${esc(amb.titulo)}</h2><p>${sub}</p></div>
        <div class="acciones"><button class="btn pri" type="button" id="bJSON">Descargar JSON para el Generador PTOC</button><button class="btn" type="button" id="bCSV">Descargar especies (CSV)</button><button class="btn" type="button" id="bTexto">Copiar texto</button><button class="btn" type="button" id="bPDF">Descargar PDF</button></div></div>
      <div class="kpi">
        <div><span>Especies (1 × 1 km)</span><b>${fmt(R.especies_1km)}</b><span>+ ${fmt(R.especies_solo_10km)} solo a 10 km</span></div>
        <div><span>Flora · fauna</span><b>${fmt(R.flora)} · ${fmt(R.fauna)}</b><span>flora y hongos · fauna</span></div>
        <div><span>Registros</span><b>${fmt(R.registros_1km)}</b><span>${R.primera_cita || "–"}–${R.ultima_cita || "–"}</span></div>
        <div><span>Cuadrículas 1 × 1 km</span><b>${R.cuadriculas_1km}</b><span>${R.cuadriculas_1km_con_citas} con citas · ${R.cuadriculas_10km} de 10 km</span></div>
        <div><span>Protegidas · cinegéticas</span><b>${R.protegidas} · ${R.cinegeticas}</b><span>introducidas: ${R.introducidas}</span></div>
      </div>
      ${inf.avisos.length ? `<ul class="avisos">${inf.avisos.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${amb.tipo === "municipio" && amb.cotos_en_el_termino.length ? `<section class="bloque"><h3>Cotos del término municipal</h3><div class="chips">${amb.cotos_en_el_termino.map((c) => `<button type="button" data-coto="${esc(c.matricula)}">${esc(c.matricula)} · ${esc(c.denominacion)}</button>`).join("")}</div></section>` : ""}
      <section class="bloque"><h3>Gráficos</h3><div class="figs">${inf.graficos.map((g, i) => `<figure>${g.svg}<figcaption><span>${esc(g.titulo)}</span><button class="btn" type="button" data-png="${i}">PNG</button></figcaption></figure>`).join("")}</div></section>
      <section class="bloque texto"><h3>Texto para el plan <button class="btn" type="button" id="bTexto2">Copiar</button></h3>${inf.texto.parrafos.map((p) => `<p>${esc(p)}</p>`).join("")}</section>
      ${prot.length ? `<section class="bloque"><h3>Especies protegidas <small class="n">${prot.length} especies · diccionario del Generador PTOC, aún incompleto</small></h3>${tabla(prot)}</section>` : ""}
      ${caz.length ? `<section class="bloque"><h3>Especies cinegéticas <small class="n">lista orientativa; revisar con la orden de vedas</small></h3>${tabla(caz)}</section>` : ""}
      ${intro.length ? `<section class="bloque"><h3>Especies introducidas <small class="n">no nativas según el Banco de Datos</small></h3>${tabla(intro)}</section>` : ""}
      <section class="bloque"><h3>Todas las especies <small class="n">${A.especies.length} en total</small></h3>
        <div class="filtros"><input id="fTxt" placeholder="Filtrar por nombre o familia"><select id="fGr"><option value="">Todos los grupos</option>${[...new Set(A.especies.map((o) => o.g))].map((g) => `<option>${esc(g)}</option>`).join("")}</select>
        <select id="fEsc"><option value="">1 y 10 km</option><option value="1">Solo citas a 1 km</option><option value="10">Solo a 10 km</option></select></div>
        <div id="tTodas">${tabla(A.especies)}</div></section>
      <section class="bloque"><h3>Cuadrículas de 1 × 1 km <small class="n">fracción dentro del ámbito y citas</small></h3><div class="tabla-larga scroll"><table>
        <thead><tr><th>Cuadrícula</th><th>% en el ámbito</th><th>Especies</th><th>Protegidas</th><th>Registros</th><th>Última cita</th></tr></thead>
        <tbody>${A.c1.map((c) => `<tr><td>${c.cod}</td><td>${fmt(c.fr, 1)}</td><td>${c.especies}</td><td>${c.protegidas}</td><td>${c.registros}</td><td>${c.ultima || "–"}</td></tr>`).join("")}</tbody></table></div>
        <p class="n" style="margin-top:8px">Cuadrículas de 10 × 10 km: ${A.c10.map((c) => `${c.cod} (${fmt(c.fr, 1)} %)`).join(", ")}</p></section>`;
    const filtrar = () => {
      const t = $("#fTxt").value.toLowerCase(), g = $("#fGr").value, e = $("#fEsc").value;
      const L = A.especies.filter((o) => (!t || o.c.toLowerCase().includes(t) || (o.n || "").toLowerCase().includes(t) || (o.fa || "").toLowerCase().includes(t)) && (!g || o.g === g) && (!e || (e === "1" ? !o.solo10 : o.solo10)));
      $("#tTodas").innerHTML = tabla(L);
    };
    ["fTxt", "fGr", "fEsc"].forEach((id) => $("#" + id).addEventListener("input", filtrar));
  }

  /* ---------- búsqueda de especie ---------- */
  async function buscar(q, prog) {
    let ids;
    if (espSel) ids = [espSel.id];
    else {
      const L = Bio.buscarEspecie($("#qEsp").value.split("·")[0]);
      if (!L.length) throw new Error("No encuentro esa especie en el Banco de Datos. Escribe al menos tres letras del nombre científico o común y elige una de la lista.");
      if (L.length > 1 && !L.every((e) => e.c.split(" ").slice(0, 2).join(" ") === L[0].c.split(" ").slice(0, 2).join(" "))) {
        $("#lsEsp").hidden = false;
        throw new Error("Hay varias especies que encajan; elige una de la lista de sugerencias.");
      }
      ids = L.map((e) => e.id);
    }
    // incluye subespecies del mismo binomio
    const E = Bio.especies(), b = E[ids[0]].c.split(" ").slice(0, 2).join(" ");
    ids = E.filter((e) => e.c.split(" ").slice(0, 2).join(" ") === b).map((e) => e.id);
    const esCoto = Geo.buscarCoto(q).coto;
    let geom, nombre;
    if (esCoto && /\d/.test(q)) { geom = esCoto.g; nombre = `${esCoto.n} · ${esCoto.m}`; }
    else { const m = await Fuentes.municipio(q); geom = m.geom; nombre = `Término municipal de ${m.nombre}`; }
    const R = await Bio.localizar(ids, geom, prog);
    const e = E[ids[0]];
    // cotos en los que caen las cuadrículas con citas
    const cotosDe = (cod) => { const p = UTM.poligono(cod, 2), bb = Geo.bbox(p); return Geo.capa().cotos.filter((c) => { const cb = Geo.bbox(c.g); return cb[0] <= bb[2] && bb[0] <= cb[2] && cb[1] <= bb[3] && bb[1] <= cb[3] && [[.25, .25], [.75, .25], [.5, .5], [.25, .75], [.75, .75]].some(([fx, fy]) => Geo.dentro([bb[0] + (bb[2] - bb[0]) * fx, bb[1] + (bb[3] - bb[1]) * fy], c.g)); }).map((c) => c.m); };
    R.celdas.forEach((c) => { c.cotos = cotosDe(c.cod); });
    const clases = [{ min: 2015, color: "#1e7180", label: "Última cita 2015 o después" }, { min: 2000, color: "#4fa3ad", label: "2000-2014" }, { min: 1980, color: "#9fd3d6", label: "1980-1999" }, { min: 1, color: "#e7d3a6", label: "Antes de 1980" }, { min: 0, color: "#cfcfcf", label: "Sin año" }];
    const svg = R.celdas.length ? G.mapa({ titulo: `${e.c}${e.n ? " · " + e.n : ""}`, sub: `Cuadrículas de 1 × 1 km con citas · ${nombre}`, geom, celdas: R.celdas, celdas10: R.celdas10, valor: (c) => c.ultima || 0, clases, leyendaTitulo: "Última cita", etiquetas: false }) : "";
    const tot = R.celdas.reduce((s, c) => s + c.registros, 0);
    actual = null; busq = { e, R, nombre, svg };
    $("#ficha").innerHTML = `
      <div class="cab"><div><h2><i>${esc(e.c)}</i>${e.n ? ` · ${esc(e.n)}` : ""}</h2><p>${esc(nombre)} · ${esc(e.g)} · ${esc(e.fa || "")}${e.cat ? ` · <b>${esc(e.cat)}</b>` : ""}</p></div>
        <div class="acciones"><button class="btn" type="button" id="bPDFEsp">Descargar PDF</button></div></div>
      <div class="kpi"><div><span>Cuadrículas 1 km con citas</span><b>${R.celdas.length}</b><span>de ${R.total_1km} del ámbito</span></div>
        <div><span>Registros</span><b>${fmt(tot)}</b><span>a escala 1 km</span></div>
        <div><span>Última cita</span><b>${Math.max(0, ...R.celdas.map((c) => c.ultima || 0)) || "–"}</b><span>primera: ${Math.min(...R.celdas.map((c) => c.primera || 9999)) === 9999 ? "–" : Math.min(...R.celdas.map((c) => c.primera || 9999))}</span></div>
        <div><span>Cuadrículas 10 km</span><b>${R.celdas10.length}</b><span>con citas a esa escala</span></div></div>
      ${R.celdas.length ? `<section class="bloque"><h3>Mapa</h3><div class="figs"><figure>${svg}<figcaption><span>Distribución en el ámbito</span><button class="btn" type="button" id="bPngEsp">PNG</button></figcaption></figure></div></section>
      <section class="bloque"><h3>Cuadrículas con citas</h3><div class="tabla-larga scroll"><table><thead><tr><th>Cuadrícula</th><th>% en el ámbito</th><th>Registros</th><th>Primera</th><th>Última</th><th>Años con citas</th><th>Cotos</th></tr></thead><tbody>
      ${R.celdas.map((c) => `<tr><td>${c.cod}</td><td>${fmt(c.fr, 1)}</td><td>${c.registros}</td><td>${c.primera || "–"}</td><td>${c.ultima || "–"}</td><td style="white-space:normal">${c.anos.join(", ")}</td><td style="white-space:normal">${c.cotos.map((m) => `<button type="button" class="btn" data-coto="${esc(m)}" style="min-height:30px;padding:2px 8px;font-size:13px">${esc(m)}</button>`).join(" ")}</td></tr>`).join("")}
      </tbody></table></div></section>` : `<section class="bloque"><p>No hay citas a escala de 1 km de esta especie en el ámbito.${R.celdas10.length ? ` Sí consta en ${R.celdas10.length} cuadrícula(s) de 10 km: ${R.celdas10.map((c) => c.cod).join(", ")}.` : ""}</p></section>`}`;
    if (svg) $("#bPngEsp").onclick = async () => descargar(`Biodiversidad-Chimo_${e.c.replace(/\s+/g, "_")}.png`, await G.aPng(svg));
    anotar({ tipo: "especie", q, esp: e.id, etiqueta: `${e.n || e.c} · ${q}` });
    const u = new URL(location.href); u.search = `?especie=${encodeURIComponent(e.c)}&${esCoto && /\d/.test(q) ? "coto" : "municipio"}=${encodeURIComponent(q)}`; history.replaceState(null, "", u);
  }

  /* ---------- descargas ---------- */
  function descargar(nombre, contenido, tipoMime) {
    const a = document.createElement("a");
    a.href = typeof contenido === "string" && contenido.startsWith("data:") ? contenido : URL.createObjectURL(new Blob([contenido], { type: tipoMime }));
    a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  }
  const base = (inf) => "Biodiversidad-Chimo_" + (inf.amb.tipo === "coto" ? inf.amb.matricula : inf.amb.municipio).replace(/[^\p{L}\p{N}._-]+/gu, "_");
  async function copiar(t, ok) { try { await navigator.clipboard.writeText(t); toast(ok); } catch (e) { toast("El navegador no deja copiar; selecciona el texto a mano.", true); } }
  function csv(inf) {
    const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
    const cab = ["Especie", "Autor", "Nombre común", "Grupo", "Clase", "Orden", "Familia", "Citas 1 km", "Citas 10 km", "Cuadrículas 1 km", "Primera cita", "Última cita", "Solo 10 km", "Introducida", "Cinegética", "Protección"];
    const filas = inf.A.especies.map((o) => [o.c, o.a, o.n, o.g, o.cl, o.o, o.fa, o.nreg, o.nreg10, o.celdas.join(" "), o.y0, o.y1, o.solo10 ? "sí" : "", o.intro ? "sí" : "", o.caza || "", o.p].map(q).join(";"));
    return "﻿" + [cab.map(q).join(";"), ...filas].join("\r\n");
  }

  const INSTR = `Quiero que el Generador PTOC aproveche más el JSON de mi aplicación Biodiversidad-Chimo. No cambies nada más del generador.

El JSON tiene "schema": "biodiversidad-cv.report" y ya lo importa la función importarBioCV con occurrence_records y territorial_analysis: eso déjalo igual. Añade, solo si vienen en el JSON:
1. j.graficos: lista de figuras {id, titulo, ancho_cm, svg, png_base64}: mapa de riqueza por cuadrícula (mapa_riqueza), actualidad de los datos (mapa_actualidad), especies por grupo, familias de flora, registros por década, curva de acumulación, especies cinegéticas y especies protegidas. Para el Word usa png_base64 con el ancho_cm indicado y el título como pie de figura, en los apartados 3.5 (flora) y 3.9.2 (fauna).
2. j.texto_ptoc.parrafos: texto de flora y fauna ya redactado; ofrécelo como texto propuesto, editable.
3. j.especies: una fila por especie con nombre_cientifico, nombre_comun, grupo, familia, registros_1km, primera_cita, ultima_cita, solo_10km, introducida, cinegetica (mayor/menor) y proteccion. Úsalo para las tablas de especies cinegéticas e introducidas.
4. j.resumen y j.territorial_analysis.utm_1km.cells (cuadrícula, % dentro del coto, especies, registros, última cita) para una tabla de cuadrículas.
5. Muestra j.avisos en el resumen de importación.`;

  /* ---------- eventos ---------- */
  document.addEventListener("click", async (ev) => {
    const li = ev.target.closest("#lsEsp li");
    if (li) { elegirEsp(+li.dataset.id); return; }
    if (!ev.target.closest(".sug")) $("#lsEsp").hidden = true;
    const b = ev.target.closest("button,[data-cerrar]");
    if (!b) return;
    if (b.matches(".seg button")) { ponerTipo(b.dataset.t); (tipo === "especie" ? $("#qEsp") : $("#q")).focus(); return; }
    if (b.dataset.coto) { ponerTipo("coto"); $("#q").value = b.dataset.coto; generar(); scrollTo({ top: 0, behavior: "smooth" }); return; }
    if (b.dataset.rec != null) { const r = recientes()[+b.dataset.rec]; if (!r) return; ponerTipo(r.tipo); $("#q").value = r.q; if (r.tipo === "especie") { await Bio.cargarBase(); elegirEsp(r.esp); } generar(); return; }
    if (b.dataset.png != null && actual) { const g = actual.graficos[+b.dataset.png]; descargar(`${base(actual)}_${g.id}.png`, await G.aPng(g.svg)); return; }
    if (b.hasAttribute("data-cerrar")) { b.closest("dialog").close(); return; }
    switch (b.id) {
      case "bAjustes": {
        await Bio.cargarBase(); const I = Bio.indice();
        $("#datosInfo").innerHTML = `${esc(I.fuente)} · <b>${esc(I.archivo)}</b>${I.publicado ? ` (publicado ${esc(I.publicado)})` : ""} · ${fmt(I.registros_usados)} registros útiles de ${fmt(I.registros_totales)} · ${fmt(I.especies)} especies.<br>Para actualizarlo cuando la Generalitat publique una versión nueva: <code>python tools/preparar_bdb.py</code> (ver README).<br><b>Listados de protección:</b> ${esc(Bio.legal().detalle)}${Bio.legal().error && Bio.legal().fuente !== "hoja" ? ` <span style="color:#b3261e">(no se pudo leer la hoja de Drive: ${esc(Bio.legal().error)})</span>` : ""}.`;
        $("#dAjustes").showModal(); break;
      }
      case "bJSON": {
        b.disabled = true; b.textContent = "Preparando…";
        try { const j = await Informe.json(actual); j.instrucciones_generador_ptoc = INSTR; descargar(`${base(actual)}.json`, JSON.stringify(j), "application/json"); toast("JSON descargado. Súbelo al Generador PTOC."); }
        catch (e) { toast("No se ha podido crear el JSON: " + e.message, true); }
        b.disabled = false; b.textContent = "Descargar JSON para el Generador PTOC"; break;
      }
      case "bPDF": case "bPDFEsp": {
        const txt = b.textContent; b.disabled = true; b.textContent = "Preparando PDF…";
        try {
          if (b.id === "bPDF") await PdfBio.informe(actual, Informe.VERSION); else await PdfBio.especie(busq, Informe.VERSION);
          toast("PDF descargado.");
        } catch (e) { console.error(e); toast("No se ha podido crear el PDF: " + e.message, true); }
        b.disabled = false; b.textContent = txt; break;
      }
      case "bCSV": descargar(`${base(actual)}_especies.csv`, csv(actual), "text/csv"); break;
      case "bTexto": case "bTexto2": copiar(actual.texto.parrafos.join("\n\n"), "Texto copiado."); break;
      case "bCapaOrig": await idb.del("capa"); await cargarCapa(); toast("Se usa de nuevo la capa incluida."); break;
      case "bCopiarInstr": copiar(INSTR, "Instrucciones copiadas: pégalas en el chat del Generador PTOC."); break;
    }
  });
  $("#fBuscar").addEventListener("submit", (e) => { e.preventDefault(); generar(); });
  $("#qEsp").addEventListener("input", sugerir);
  $("#qEsp").addEventListener("keydown", (e) => {
    const L = [...document.querySelectorAll("#lsEsp li")];
    if (!L.length || $("#lsEsp").hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sugIdx = (sugIdx + (e.key === "ArrowDown" ? 1 : -1) + L.length) % L.length; L.forEach((x, i) => x.classList.toggle("on", i === sugIdx)); }
    if (e.key === "Enter" && sugIdx >= 0) { e.preventDefault(); elegirEsp(+L[sugIdx].dataset.id); }
  });
  $("#fCapa").addEventListener("change", async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { const j = JSON.parse(await file.text()); if (!j.cotos) throw new Error("Formato no reconocido: usa el .json que genera tools/convertir_cotos.py."); await idb.set("capa", j); await cargarCapa(); toast(`Capa cargada: ${j.cotos.length} cotos.`); }
    catch (err) { toast(err.message, true); }
    e.target.value = "";
  });

  /* ---------- arranque ---------- */
  pintarRecientes();
  cargarCapa().then(async () => {
    const p = new URLSearchParams(location.search);
    if (p.has("especie")) {
      ponerTipo("especie"); await Bio.cargarBase();
      const L = Bio.buscarEspecie(p.get("especie")); if (L.length) elegirEsp(L[0].id);
      $("#q").value = p.get("municipio") || p.get("coto") || ""; if ($("#q").value) generar();
    } else {
      const t = p.has("coto") ? "coto" : p.has("municipio") ? "municipio" : null;
      if (t) { ponerTipo(t); $("#q").value = p.get(t); generar(); }
    }
    Bio.cargarBase().catch(() => {});
  }).catch((e) => estado(`<b>${esc(e.message)}</b>`, "err"));
}
