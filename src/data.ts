export interface Dataset {
  areas: string[];
  ref: string[];
  area: Uint8Array;
  n: Uint16Array;
  sncs: Float64Array;
  p25: Float64Array;
  std: Float64Array;
  /** Causa del corte del resumen en la web de la AEI, o null si no está cortado. */
  cut: (CutCause | null)[];
  /** Evaluación con Claude, o null si el proyecto no se evaluó. */
  evaluation: (Evaluation | null)[];
  /** Modelo y fecha de la evaluación con Claude (null si no hay datos). */
  evaluationMeta: { model: string | null; date: string | null } | null;
  size: number;
}

/** Resultado de la evaluación con Claude de un proyecto T2 o T4. */
export interface Evaluation {
  /** Tipología con la que se evaluó (umbrales del estudio). */
  type: 'T2' | 'T4';
  verdict: string;
  /** Número de publicaciones que Claude considera no relacionadas con el proyecto. */
  unrelated: number;
}

/** Detalle de la evaluación, que se carga solo al abrir un proyecto evaluado. */
export interface EvaluationDetail {
  razon: string;
  no_relacionadas: { id: string; n: number; motivo: string }[];
}

export const VERDICT_LABELS: Record<string, string> = {
  T2_confirmado: 'T2 confirmado',
  no_T2_todas_relacionadas: 'Falsa alarma: todas relacionadas',
  desalineado_global: 'Desalineado en conjunto',
  T4_confirmado: 'T4 confirmado',
  desviacion_parcial: 'Desviación parcial',
  todas_relacionadas: 'Falsa alarma: todas relacionadas',
  indeterminado: 'Indeterminado',
};

/** 'limite': cortado al llegar al máximo de caracteres de la convocatoria; 'origen': cortado antes. */
export type CutCause = 'limite' | 'origen';

interface RawCut {
  proyectos: Record<string, CutCause>;
}

interface RawEvaluation {
  modelo: string | null;
  fecha: string | null;
  proyectos: Record<string, [Evaluation['type'], string, number]>;
}

interface RawDataset {
  areas: string[];
  ref: string[];
  area: number[];
  n: number[];
  sncs: number[];
  p25: number[];
  std: number[];
}

export async function loadDataset(): Promise<Dataset> {
  const base = import.meta.env.BASE_URL;
  const [res, resCut, resEval] = await Promise.all([
    fetch(`${base}data/projects.json`),
    fetch(`${base}data/resumenes_cortados.json`),
    fetch(`${base}data/evaluacion_resumen.json`),
  ]);
  if (!res.ok) throw new Error(`No se pudieron cargar los datos (HTTP ${res.status})`);
  if (!resCut.ok) throw new Error(`No se pudo cargar la lista de resúmenes cortados (HTTP ${resCut.status})`);
  const raw = (await res.json()) as RawDataset;
  const cutRefs = ((await resCut.json()) as RawCut).proyectos;
  // La evaluación es opcional: sin el fichero, la app funciona sin ella
  const rawEval = resEval.ok ? ((await resEval.json().catch(() => null)) as RawEvaluation | null) : null;
  const evalRefs = rawEval?.proyectos ?? {};
  return {
    areas: raw.areas,
    ref: raw.ref,
    area: Uint8Array.from(raw.area),
    n: Uint16Array.from(raw.n),
    sncs: Float64Array.from(raw.sncs),
    p25: Float64Array.from(raw.p25),
    std: Float64Array.from(raw.std),
    cut: raw.ref.map((r) => cutRefs[r] ?? null),
    evaluation: raw.ref.map((r) => {
      const e = evalRefs[r];
      return e ? { type: e[0], verdict: e[1], unrelated: e[2] } : null;
    }),
    evaluationMeta: rawEval ? { model: rawEval.modelo, date: rawEval.fecha } : null,
    size: raw.ref.length,
  };
}

/** Cuantil con interpolación lineal, igual que numpy.quantile por defecto. */
export function quantile(values: Float64Array, q: number): number {
  if (values.length === 0) return NaN;
  const sorted = Float64Array.from(values).sort();
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function pick(values: Float64Array, indices: Int32Array): Float64Array {
  const out = new Float64Array(indices.length);
  for (let k = 0; k < indices.length; k++) out[k] = values[indices[k]];
  return out;
}

// El detalle se descarga una sola vez, la primera vez que se abre un proyecto evaluado
let detailPromise: Promise<Record<string, EvaluationDetail>> | null = null;

export function loadEvaluationDetail(ref: string): Promise<EvaluationDetail | null> {
  if (!detailPromise) {
    detailPromise = fetch(`${import.meta.env.BASE_URL}data/evaluacion_detalle.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`No se pudo cargar la evaluación (HTTP ${res.status})`);
        return res.json() as Promise<{ proyectos: Record<string, EvaluationDetail> }>;
      })
      .then((d) => d.proyectos)
      .catch((err) => {
        detailPromise = null; // se reintentará la próxima vez
        throw err;
      });
  }
  return detailPromise.then((p) => p[ref] ?? null);
}
