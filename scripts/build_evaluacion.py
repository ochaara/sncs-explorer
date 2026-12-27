"""Genera los datos de la evaluación con Claude para el explorador.

Lee los resultados de evaluar_tipos.py (investigacion-app/backend/evaluacion_t2
y evaluacion_t4) y escribe:

  public/data/evaluacion_resumen.json  -> por proyecto: tipología evaluada,
      veredicto y número de publicaciones no relacionadas. Se carga al inicio.
  public/data/evaluacion_detalle.json  -> por proyecto: razón del veredicto y,
      para cada publicación no relacionada, su _id, su número y el motivo.
      Se carga solo al abrir un proyecto evaluado.

De cada proyecto se toma la última línea de resultados.jsonl y se descartan los
errores.

Uso:
    python3 scripts/build_evaluacion.py
    python3 scripts/build_evaluacion.py ruta/evaluacion_t2 ruta/evaluacion_t4
"""
import json
import sys
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT.parent / "investigacion-app" / "backend"
OUT_RESUMEN = ROOT / "public" / "data" / "evaluacion_resumen.json"
OUT_DETALLE = ROOT / "public" / "data" / "evaluacion_detalle.json"


def leer(carpeta: Path) -> dict[str, dict]:
    res = {}
    with open(carpeta / "resultados.jsonl", encoding="utf-8") as f:
        for linea in f:
            if linea.strip():
                r = json.loads(linea)
                res[r["ref"]] = r  # la última línea de cada proyecto manda
    return {ref: r for ref, r in res.items() if "respuesta" in r}


def main():
    carpetas = [Path(p) for p in sys.argv[1:]] or [BACKEND / "evaluacion_t2", BACKEND / "evaluacion_t4"]

    resumen, detalle, modelos = {}, {}, Counter()
    for carpeta in carpetas:
        tipo = carpeta.name.rsplit("_", 1)[-1].upper()  # evaluacion_t4 -> T4
        for ref, r in leer(carpeta).items():
            e = r["respuesta"]
            pubs = r["publicaciones"]
            no_rel = []
            for x in sorted(e["publicaciones_no_relacionadas"], key=lambda x: x["numero"]):
                k = x["numero"]
                if 1 <= k <= len(pubs):
                    no_rel.append({"id": pubs[k - 1]["id"], "n": k, "motivo": x["motivo"]})
            resumen[ref] = [tipo, e["veredicto"], len(no_rel)]
            detalle[ref] = {"razon": e["razon"], "no_relacionadas": no_rel}
            modelos[r["modelo"]] += 1

    meta = {
        "descripcion": (
            "Evaluación con Claude de los proyectos con >= 3 publicaciones, SNCS >= 1 (T2) o < 1 (T4) y "
            "p25 <= Q1(p25) = 0,808, sin condición de dispersión (con ella son un subconjunto). Para cada proyecto, Claude leyó el resumen del proyecto "
            "y el de cada publicación y señaló las que no tienen relación con el proyecto."
        ),
        "modelo": modelos.most_common(1)[0][0] if modelos else None,
        "fecha": date.today().isoformat(),
    }
    OUT_RESUMEN.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_RESUMEN, "w", encoding="utf-8") as f:
        json.dump({**meta, "campos": ["tipo", "veredicto", "no_relacionadas"], "proyectos": resumen},
                  f, ensure_ascii=False, separators=(",", ":"))
    with open(OUT_DETALLE, "w", encoding="utf-8") as f:
        json.dump({**meta, "proyectos": detalle}, f, ensure_ascii=False, separators=(",", ":"))

    tipos = Counter(v[0] for v in resumen.values())
    con = sum(1 for v in resumen.values() if v[2] > 0)
    print(f"{len(resumen)} proyectos evaluados ({', '.join(f'{t}: {n}' for t, n in sorted(tipos.items()))}), "
          f"{con} con alguna publicación no relacionada")
    print(f"-> {OUT_RESUMEN} ({OUT_RESUMEN.stat().st_size / 1024:.0f} KB)")
    print(f"-> {OUT_DETALLE} ({OUT_DETALLE.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
