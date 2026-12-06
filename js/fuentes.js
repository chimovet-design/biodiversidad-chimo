/* Biodiversidad-Chimo · caché local y búsqueda de términos municipales (OpenStreetMap Nominatim). */
(function (root) {
  "use strict";
  const DIA = 864e5;
  /* ---------- caché en localStorage con caducidad ---------- */
  const cache = {
    get(k) {
      try {
        const o = JSON.parse(localStorage.getItem("bio:" + k));
        if (!o || (o.exp && o.exp < Date.now())) return null;
        return o.v;
      } catch (e) { return null; }
    },
    set(k, v, dias) {
      try { localStorage.setItem("bio:" + k, JSON.stringify({ v, exp: Date.now() + dias * DIA })); }
      catch (e) { /* almacenamiento lleno o bloqueado: se trabaja sin caché */ }
    },
  };

  async function json(url, que) {
    let r;
    try { r = await fetch(url); } catch (e) { throw new Error(`No se puede conectar con ${que}.`); }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.error) throw new Error(`${que}: ${(j && j.reason) || "error " + r.status}`);
    return j;
  }

  /* ---------- Nominatim: municipio con su término ---------- */
  async function municipio(nombre) {
    const k = "mun_" + nombre.toLowerCase();
    const c = cache.get(k);
    if (c) return c;
    const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&polygon_threshold=0.0004" +
      "&countrycodes=es&addressdetails=1&limit=8&q=" + encodeURIComponent(nombre + ", Comunitat Valenciana");
    const lista = await json(url, "el buscador de municipios (OpenStreetMap)");
    const cand = lista.filter((x) => x.geojson && /Polygon/.test(x.geojson.type) &&
      (x.category === "boundary" || x.class === "boundary") && x.type === "administrative");
    const r = cand[0] || lista.find((x) => x.geojson && /Polygon/.test(x.geojson.type));
    if (!r) throw new Error(`No encuentro el término municipal de «${nombre}» en la Comunitat Valenciana.`);
    const a = r.address || {};
    const res = { nombre: a.city || a.town || a.village || a.municipality || r.name, provincia: a.province || a.state_district || "",
      geom: r.geojson, osm: `${r.osm_type}/${r.osm_id}` };
    cache.set(k, res, 180);
    return res;
  }

  const API = { cache, municipio };
  root.Fuentes = API;
})(typeof self !== "undefined" ? self : this);
