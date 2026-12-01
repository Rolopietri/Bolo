// Sustitutos sugeridos cuando un insumo se acaba o no alcanza. Es solo una
// SUGERENCIA, nunca obligatoria: Bolo propone insumos de nombre parecido (misma
// lógica que el aviso de repetidos) y la misma unidad, y deja elegir cualquier
// otro. Elegir uno cambia el insumo en las líneas de receta que llevan el
// original (acción explícita, con confirmación y con «Volver»). Sin SQL: usa las
// tablas de siempre. La marca «Temporal: antes X» queda en las observaciones de
// cada línea cambiada y es lo que permite volver. Puro; pruebas en
// scripts/check-sustitutos.mjs.

import type { Insumo, Receta } from "@/lib/types";
import { stockParaAlcanzar } from "@/lib/stock-liviano";
import { cercaniaParaSustituir } from "@/lib/insumo-repetidos";
import { convertirParaCosto } from "@/lib/units";

type InsumoSust = Pick<
  Insumo,
  "id" | "nombre" | "activo" | "unidadBase" | "stockTotal" | "stockComprometido" | "stockProcesado" | "seProcesa"
>;
type LineaSust = {
  id: string;
  insumoId?: string;
  subrecetaId?: string;
  nombre: string;
  cantidad: number;
  unidad: string;
  observaciones?: string;
};
type RecetaSust = Pick<Receta, "id" | "nombre" | "activo" | "esSubreceta" | "porciones"> & {
  ingredientes: LineaSust[];
};

/** ¿Se acabó? Mismo número que «Queda» en Insumos. */
export function sinStock(i: Pick<Insumo, "stockTotal" | "stockComprometido" | "stockProcesado" | "seProcesa">): boolean {
  return !(stockParaAlcanzar(i) > 0);
}

/** Y sirve como reemplazo de X solo con la misma unidad base (g por g, ml por ml…). */
export function puedeReemplazar(x: Pick<Insumo, "unidadBase">, y: Pick<Insumo, "unidadBase">): boolean {
  return x.unidadBase.trim().toLowerCase() === y.unidadBase.trim().toLowerCase();
}

/** Platos activos (no subrecetas) que llevan el insumo, directo o dentro de una
 *  subreceta. Ordenados por nombre. */
export function platosQueUsan<R extends RecetaSust>(insumoId: string, recetas: R[]): R[] {
  const porId = new Map(recetas.map((r) => [r.id, r]));
  const memo = new Map<string, boolean>();
  const lleva = (r: RecetaSust, vistos: Set<string>): boolean => {
    if (memo.has(r.id)) return memo.get(r.id)!;
    if (vistos.has(r.id)) return false;
    vistos.add(r.id);
    const si = r.ingredientes.some((l) => {
      if (l.insumoId === insumoId) return true;
      const sub = l.subrecetaId ? porId.get(l.subrecetaId) : undefined;
      return sub ? lleva(sub, vistos) : false;
    });
    memo.set(r.id, si);
    return si;
  };
  return recetas
    .filter((r) => r.activo && !r.esSubreceta && lleva(r, new Set()))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Recetas (platos o subrecetas, activas o no) con una línea directa de este
 *  insumo: donde se haría el cambio. */
export function recetasConLinea<R extends RecetaSust>(insumoId: string, recetas: R[]): R[] {
  return recetas
    .filter((r) => r.ingredientes.some((l) => l.insumoId === insumoId))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * ¿Alcanza para una porción del plato que más pide? Solo cuenta las líneas
 * directas (con su unidad convertida a la base del insumo). `null` si no se
 * puede saber o sí alcanza.
 */
export function faltaParaUnaPorcion(x: InsumoSust, recetas: RecetaSust[]): number | null {
  const stock = stockParaAlcanzar(x);
  if (!(stock > 0)) return null;
  let necesita = 0;
  for (const r of recetas) {
    if (!r.activo || r.esSubreceta || !(r.porciones > 0)) continue;
    for (const l of r.ingredientes) {
      if (l.insumoId !== x.id) continue;
      const c = convertirParaCosto(l.cantidad, l.unidad, x.unidadBase);
      if (!c || c.usoFallback) continue;
      necesita = Math.max(necesita, c.resultado / r.porciones);
    }
  }
  return necesita > stock ? necesita : null;
}

export type Faltante<I, R> = {
  insumo: I;
  estado: "agotado" | "no_alcanza";
  /** Platos activos que lo llevan. */
  platos: R[];
  /** Recetas donde se haría el cambio. */
  recetas: R[];
  /** Con nombre parecido, misma unidad y stock. */
  sugeridos: I[];
  /** Cualquier otro insumo activo con stock y la misma unidad (para el selector). */
  otros: I[];
};

/** Insumos activos con stock disponible, misma unidad, distintos de x. */
function candidatos<I extends InsumoSust>(x: I, insumos: I[]): I[] {
  return insumos.filter((y) => y.id !== x.id && y.activo && !sinStock(y) && puedeReemplazar(x, y));
}

/** Sugeridos (nombre parecido o mismo producto base; los más cercanos primero)
 *  sin pasar de `max`. */
export function sugerirSustitutos<I extends InsumoSust>(x: I, insumos: I[], max = 3): I[] {
  return candidatos(x, insumos)
    .map((y) => ({ y, c: cercaniaParaSustituir(x.nombre, y.nombre) }))
    .filter((p): p is { y: I; c: 0 | 1 | 2 } => p.c !== null)
    .sort((a, b) => a.c - b.c || a.y.nombre.localeCompare(b.y.nombre, "es"))
    .slice(0, max)
    .map((p) => p.y);
}

/**
 * Qué sugerir. Un insumo entra si está activo, se acabó o no alcanza para una
 * porción, lo lleva al menos un plato activo y no se ignoró hoy. No exige nada:
 * `ignorados` son los ids a los que se dijo «Ahora no».
 */
export function revisarFaltantes<I extends InsumoSust, R extends RecetaSust>(
  insumos: I[],
  recetas: R[],
  ignorados: ReadonlySet<string> = new Set(),
): Faltante<I, R>[] {
  const out: Faltante<I, R>[] = [];
  for (const x of insumos) {
    if (!x.activo || ignorados.has(x.id)) continue;
    const agotado = sinStock(x);
    if (!agotado && faltaParaUnaPorcion(x, recetas) === null) continue;
    const platos = platosQueUsan(x.id, recetas);
    const donde = recetasConLinea(x.id, recetas);
    if (platos.length === 0 || donde.length === 0) continue;
    const sugeridos = sugerirSustitutos(x, insumos);
    const ids = new Set(sugeridos.map((s) => s.id));
    const otros = candidatos(x, insumos)
      .filter((y) => !ids.has(y.id))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    out.push({ insumo: x, estado: agotado ? "agotado" : "no_alcanza", platos, recetas: donde, sugeridos, otros });
  }
  return out.sort((a, b) =>
    a.estado === b.estado ? a.insumo.nombre.localeCompare(b.insumo.nombre, "es") : a.estado === "agotado" ? -1 : 1,
  );
}

// ─── La marca «Temporal: antes X» ──────────────────────────────────────────

const MARCA = /(?:^|\s·\s)Temporal: antes (.+?)$/;

/** Nombre del insumo original si la línea es un cambio temporal. */
export function antesDe(observaciones: string | undefined | null): string | null {
  const m = (observaciones ?? "").match(MARCA);
  return m ? m[1].trim() : null;
}

export function conMarcaTemporal(observaciones: string | undefined | null, nombreAntes: string): string {
  const base = quitarMarcaTemporal(observaciones);
  return base ? `${base} · Temporal: antes ${nombreAntes}` : `Temporal: antes ${nombreAntes}`;
}

export function quitarMarcaTemporal(observaciones: string | undefined | null): string {
  return (observaciones ?? "").replace(MARCA, "").trim();
}

export type CambioLinea = {
  lineaId: string;
  recetaId: string;
  recetaNombre: string;
  insumoId: string;
  nombre: string;
  observaciones: string | null;
};

/** Cambios para poner Y donde hoy está X (guarda «Temporal: antes X»). */
export function planCambio(x: Pick<Insumo, "id" | "nombre">, y: Pick<Insumo, "id" | "nombre">, recetas: RecetaSust[]): CambioLinea[] {
  const out: CambioLinea[] = [];
  for (const r of recetasConLinea(x.id, recetas)) {
    for (const l of r.ingredientes) {
      if (l.insumoId !== x.id) continue;
      out.push({
        lineaId: l.id,
        recetaId: r.id,
        recetaNombre: r.nombre,
        insumoId: y.id,
        nombre: y.nombre,
        // Si ya era un temporal (de otro insumo), se conserva el original.
        observaciones: conMarcaTemporal(l.observaciones, antesDe(l.observaciones) ?? x.nombre),
      });
    }
  }
  return out;
}

export type Temporal<I, R> = {
  /** Nombre del insumo que se reemplazó. */
  antes: string;
  /** El insumo original, si hay uno solo con ese nombre. */
  original: I | null;
  /** Insumo que se usa hoy en su lugar. */
  actual: I | null;
  recetas: R[];
  /** Ya hay stock del original: es buen momento de volver. */
  originalConStock: boolean;
};

/** Cambios temporales vigentes, agrupados por (insumo original → actual). */
export function temporalesVigentes<I extends InsumoSust, R extends RecetaSust>(
  insumos: I[],
  recetas: R[],
): Temporal<I, R>[] {
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const grupos = new Map<string, Temporal<I, R> & { _lineas: number }>();
  for (const r of recetas) {
    for (const l of r.ingredientes) {
      const antes = antesDe(l.observaciones);
      if (!antes || !l.insumoId) continue;
      const clave = `${antes}→${l.insumoId}`;
      let g = grupos.get(clave);
      if (!g) {
        const iguales = insumos.filter((i) => i.nombre === antes);
        const original = iguales.length === 1 ? iguales[0] : null;
        g = {
          antes,
          original,
          actual: porId.get(l.insumoId) ?? null,
          recetas: [],
          originalConStock: !!original && original.activo && !sinStock(original),
          _lineas: 0,
        };
        grupos.set(clave, g);
      }
      if (!g.recetas.includes(r)) g.recetas.push(r);
      g._lineas += 1;
    }
  }
  return [...grupos.values()]
    .map(({ _lineas, ...g }) => {
      void _lineas;
      return { ...g, recetas: g.recetas.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")) };
    })
    .sort((a, b) => a.antes.localeCompare(b.antes, "es"));
}

/** Cambios para volver al original en todas las líneas de ese grupo. */
export function planVolver(
  t: Pick<Temporal<Pick<Insumo, "id" | "nombre">, RecetaSust>, "antes" | "original" | "actual">,
  recetas: RecetaSust[],
): CambioLinea[] {
  if (!t.original) return [];
  const out: CambioLinea[] = [];
  for (const r of recetas) {
    for (const l of r.ingredientes) {
      if (antesDe(l.observaciones) !== t.antes || !l.insumoId) continue;
      if (t.actual && l.insumoId !== t.actual.id) continue;
      out.push({
        lineaId: l.id,
        recetaId: r.id,
        recetaNombre: r.nombre,
        insumoId: t.original.id,
        nombre: t.original.nombre,
        observaciones: quitarMarcaTemporal(l.observaciones) || null,
      });
    }
  }
  return out;
}
