# Biodiversidad-Chimo

Flora y fauna de cotos y municipios de la Comunitat Valenciana a partir del Banco de Datos de Biodiversidad (BDBCV-General).

- **Coto** o **Municipio**: cuadrículas UTM 1 × 1 y 10 × 10 km que tocan el ámbito (con el % dentro), especies por grupo, protegidas, cinegéticas e introducidas, número de citas, primera y última cita, mapas de riqueza y actualidad, gráficos, texto para el plan, CSV de especies y JSON para el Generador PTOC.
- **Buscar especie**: dónde está citada una especie en un municipio o coto, con mapa, años de las citas y cotos afectados.

Web estática: todo se calcula en el navegador. Enlaces directos: `?coto=V-10454`, `?municipio=Requena`, `?especie=Alectoris rufa&municipio=Requena`.

## Publicarla en GitHub Pages (una sola vez)

1. En GitHub, repositorio nuevo `biodiversidad-chimo` (público).
2. **Add file → Upload files**, arrastra todo el contenido de esta carpeta y **Commit changes**.
3. **Settings → Pages → Branch: main / (root) → Save**.
4. Queda en `https://chimovet-design.github.io/biodiversidad-chimo/`.

## Datos

`data/bdb/` sale de `dwca-bdbcv-general-v1.18` (2.755.617 registros; 2.555.636 útiles tras quitar citas marinas y sin cuadrícula; 12.964 especies). Para actualizarlo con una versión nueva del Banco de Datos:

```
python tools/preparar_bdb.py occurrence.txt eml.xml dic_legal.json nombres.json
```

y sube la carpeta `data/bdb` nueva.

**Protección legal:** de momento procede del diccionario del Generador PTOC (58 especies). Para tenerla completa hay que incorporar los listados oficiales (Catálogo Valenciano de Fauna y de Flora Amenazadas, LESRPE/CEEA y anexos de las Directivas de Hábitats y Aves).

**Especies cinegéticas:** lista orientativa de especies cazables en la CV; revisar con la orden de vedas vigente.

## JSON para el Generador PTOC

`schema: "biodiversidad-cv.report"`, el mismo que ya importa el Generador (registros por cuadrícula 1 y 10 km). Añade `especies`, `resumen`, `graficos` (SVG + PNG), `texto_ptoc` y, dentro, `instrucciones_generador_ptoc` para enseñarle al Generador a usar lo nuevo.

## Pruebas

`python tests/e2e.py` (Chrome con el banco real; Nominatim simulado).
