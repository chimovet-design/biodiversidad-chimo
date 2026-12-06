"""Prepara el Banco de Datos de Biodiversidad CV (Darwin Core Archive) para Biodiversidad-Chimo.

Uso: python tools/preparar_bdb.py occurrence.txt eml.xml [dic_legal.json] [nombres.json]
Genera data/bdb/<cuadrado 100 km>.json (registros agregados por cuadrícula, especie y año),
data/bdb/especies.json y data/bdb/indice.json.
"""
import json, re, sys, collections, os, datetime

occ, eml = sys.argv[1], sys.argv[2]
dic_legal = json.load(open(sys.argv[3], encoding="utf-8")) if len(sys.argv) > 3 else {}
nombres = json.load(open(sys.argv[4], encoding="utf-8")) if len(sys.argv) > 4 else {}
OUT = "data/bdb"
os.makedirs(OUT, exist_ok=True)

RE_COD = re.compile(r"^(3[01])([ST])([A-Z]{2})(\d{2}|\d{4})$")
def limpio(s):
    w = re.sub(r"\s+", " ", s or "").strip().split(" ")
    if len(w) > 3 and w[2] in ("subsp.", "var.", "ssp."):
        return " ".join(w[:2] + ["subsp." if w[2] == "ssp." else w[2], w[3]])
    return " ".join(w[:2])
nrm = lambda s: re.sub(r"\s+", " ", s.lower()).strip()

VASC = {"Rosopsida", "Liliopsida", "Pinopsida", "Magnoliopsida", "Ranunculopsida", "Filicopsida", "Equisetopsida", "Gnetopsida",
        "Lycopsida", "Piperopsida", "Pteridopsida", "Ophioglossopsida", "Cycadopsida", "Lycopodiopsida", "Polypodiopsida"}
GV = {"Aves": "Aves", "Mammalia": "Mamíferos", "Reptilia": "Reptiles", "Amphibia": "Anfibios", "Actinopterygii": "Peces continentales"}
IV = {"Insecta": "Insectos", "Arachnida": "Arácnidos", "Gastropoda": "Moluscos", "Bivalvia": "Moluscos", "Malacostraca": "Crustáceos",
      "Branchiopoda": "Crustáceos", "Ostracoda": "Crustáceos", "Copepoda": "Crustáceos", "Maxillopoda": "Crustáceos",
      "Chilopoda": "Miriápodos", "Diplopoda": "Miriápodos", "Entognatha": "Colémbolos", "Collembola": "Colémbolos", "Clitellata": "Anélidos",
      "Oligochaeta": "Anélidos", "Hirudinea": "Anélidos"}
PECES_CONT = re.compile(r"^(Cyprinidae|Leuciscidae|Salmonidae|Cobitidae|Centrarch|Percidae|Poeciliidae|Anguillidae|Valenciidae|Aphaniidae|Blenniidae|Mugilidae|Gasterosteidae|Esocidae|Ictaluridae|Siluridae|Gobiidae)")
def grupo(k, ph, c, fam):
    if c in VASC: return ("Flora vascular", 1)
    if ph in ("Bryophyta", "Marchantiophyta", "Anthocerotophyta"): return ("Briófitos", 1)
    if c == "Charophyceae": return ("Algas", 1)
    if c in ("Lecanoromycetes", "Arthoniomycetes", "Lichinomycetes", "Eurotiomycetes") and k == "Fungi": return ("Líquenes", 1)
    if k == "Fungi" or c == "Myxomycetes": return ("Hongos", 1)
    if c == "Actinopterygii" and not PECES_CONT.match(fam or ""): return (None, 0)
    if c in GV: return (GV[c], 0)
    if c in IV: return (IV[c], 0)
    if k == "Animalia": return ("Otros invertebrados", 0)
    return (None, 0)

esp, ids = [], {}
agg = collections.Counter()
tot = desc_mar = desc_cod = desc_grp = 0
anos = collections.Counter()
with open(occ, encoding="utf-8", newline="") as f:
    h = f.readline().rstrip("\n").split("\t"); I = {k: i for i, k in enumerate(h)}
    for line in f:
        r = line.rstrip("\n").split("\t")
        tot += 1
        if r[I["stateProvince"]].strip().lower() == "mar" or r[I["municipality"]].strip().lower() == "mar":
            desc_mar += 1; continue
        m = RE_COD.match(r[I["verbatimCoordinates"]].strip())
        if not m: desc_cod += 1; continue
        nm = limpio(r[I["scientificName"]])
        if len(nm.split(" ")) < 2: desc_grp += 1; continue
        k, ph, c, fam = r[I["kingdom"]], r[I["phylum"]], r[I["class"]], r[I["family"]]
        g, flora = grupo(k, ph, c, fam)
        if not g: desc_grp += 1; continue
        if nm not in ids:
            ids[nm] = len(esp)
            em = (r[I["establishmentMeans"]] or "").lower()
            leg = dic_legal.get(nrm(nm)) or dic_legal.get(nrm(" ".join(nm.split(" ")[:2]))) or {}
            esp.append({"c": nm, "a": r[I["scientificNameAuthorship"]], "g": g, "f": flora, "k": k, "cl": c, "o": r[I["order"]], "fa": fam,
                        "i": 1 if em and em != "native" else 0, "n": leg.get("n") or nombres.get(nrm(nm)) or nombres.get(nrm(" ".join(nm.split(" ")[:2]))) or "",
                        "p": leg.get("p", ""), "cat": leg.get("cat", ""), "otr": leg.get("otr", "")})
        elif (r[I["establishmentMeans"]] or "").lower() not in ("", "native"):
            esp[ids[nm]]["i"] = 1
        y = r[I["year"]].strip(); y = int(y) if y.isdigit() else 0
        anos[y // 10 * 10] += 1
        zona, banda, sq, dig = m.groups()
        agg[(zona + banda + sq, dig, ids[nm], y)] += 1

por_sq = collections.defaultdict(lambda: {"c": collections.defaultdict(list), "d": collections.defaultdict(list)})
for (sq, dig, sp, y), n in agg.items():
    blk = por_sq[sq]["c" if len(dig) == 4 else "d"]
    blk[dig].append([sp, y, n] if n > 1 else [sp, y])
indice = {}
for sq, b in sorted(por_sq.items()):
    with open(f"{OUT}/{sq}.json", "w", encoding="utf-8") as fo:
        json.dump(b, fo, separators=(",", ":"))
    indice[sq] = {"c1": len(b["c"]), "c10": len(b["d"]), "reg": sum((x[2] if len(x) > 2 else 1) for v in list(b["c"].values()) + list(b["d"].values()) for x in v)}
json.dump([[e["c"], e["a"], e["g"], e["f"], e["k"], e["cl"], e["o"], e["fa"], e["i"], e["n"], e["p"], e["cat"], e["otr"]] for e in esp],
          open(f"{OUT}/especies.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
ver = re.search(r"<packageId>([^<]+)</packageId>|version=\"([^\"]+)\"", open(eml, encoding="utf-8").read())
pub = re.search(r"<pubDate>\s*([^<\s]+)", open(eml, encoding="utf-8").read())
json.dump({"fuente": "Banco de Datos de Biodiversidad de la Comunitat Valenciana (conjunto BDBCV-General, Darwin Core Archive publicado en GBIF)",
           "archivo": "dwca-bdbcv-general-v1.18", "publicado": pub.group(1) if pub else None,
           "preparado": datetime.date.today().isoformat(), "registros_totales": tot, "registros_usados": sum(agg.values()),
           "descartados": {"marinos": desc_mar, "sin_cuadricula_utm": desc_cod, "grupo_o_nombre_no_valido": desc_grp},
           "especies": len(esp), "registros_por_decada": {str(k): v for k, v in sorted(anos.items())}, "cuadrados": indice},
          open(f"{OUT}/indice.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("registros", tot, "usados", sum(agg.values()), "especies", len(esp), "cuadrados", len(indice), "desc", desc_mar, desc_cod, desc_grp)
