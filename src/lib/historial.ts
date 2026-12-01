// Historial de Cocina: un resumen por día de lo que se compró, se produjo, se
// usó de cada insumo, se vendió y se perdió. Solo cálculo (sin Supabase), para
// poder probarlo con node (scripts/check-historial.mjs).
//
// Fuentes (las mismas tablas que el resto de Cocina, sin SQL nuevo):
//   • ventas            → ventas del día (USD y platos) y mermas de receta (es_merma)
//   • procesamientos    → producción del día (crudo → útil) y su merma
//   • stock_movimientos → pérdidas anotadas a mano (sin la merma de "Procesamiento",
//                         que ya está en procesamientos)
//   • compras           → lo que entró y cuánto costó
// El uso de cada insumo por día sale de src/lib/uso-diario.ts (armarHistorial).

export type SeccionHistorial = "ventas" | "recetas" | "insumos" | "mermas" | "compras";

export const SECCIONES: { id: SeccionHistorial; label: string }[] = [
  { id: "compras", label: "Compras" },
  { id: "recetas", label: "Recetas" },
  { id: "insumos", label: "Insumos" },
  { id: "ventas", label: "Ventas" },
  { id: "mermas", label: "Mermas" },
];

export type Filtro = "todo" | SeccionHistorial;

/** Períodos que se pueden elegir (días hacia atrás desde hoy). */
export const PERIODOS = [7, 14, 30] as const;
export type Periodo = (typeof PERIODOS)[number];

export type VentaHist = { fecha: string; producto: string; cantidad: number; usd: number; esMerma: boolean };
export type CompraHist = { fecha: string; insumoId: string; cantidadBase: number; usd: number };
export type ProcHist = { fecha: string; insumoId: string; crudo: number; procesado: number };
export type PerdidaHist = { fecha: string; insumoId: string; cantidad: number };

export type PlatoDia = { nombre: string; unidades: number; usd: number };
export type LoteDia = { insumoId: string; crudo: number; procesado: number; lotes: number };
export type CantidadInsumo = { insumoId: string; cantidad: number };
export type CompraDia = { insumoId: string; cantidad: number; usd: number };

export type DiaHistorial = {
  fecha: string;
  ventasUsd: number;
  platos: number;
  porPlato: PlatoDia[];
  mermasReceta: { nombre: string; unidades: number }[];
  produccion: LoteDia[];
  perdidas: CantidadInsumo[];
  compras: CompraDia[];
  comprasUsd: number;
  hayMovimiento: boolean;
};

function sumarEn<T>(m: Map<string, T>, k: string, crear: () => T, f: (t: T) => void) {
  let t = m.get(k);
  if (!t) {
    t = crear();
    m.set(k, t);
  }
  f(t);
}

/** Días del período [desde, hasta], del más nuevo al más viejo. */
export function armarDias(input: {
  fechas: string[];
  ventas: VentaHist[];
  compras: CompraHist[];
  procesamientos: ProcHist[];
  perdidas: PerdidaHist[];
}): DiaHistorial[] {
  const dentro = new Set(input.fechas);
  const ventas = new Map<string, Map<string, PlatoDia>>();
  const mermas = new Map<string, Map<string, { nombre: string; unidades: number }>>();
  const prod = new Map<string, Map<string, LoteDia>>();
  const perd = new Map<string, Map<string, CantidadInsumo>>();
  const comp = new Map<string, Map<string, CompraDia>>();
  const mapa = <T,>(m: Map<string, Map<string, T>>, f: string) => {
    let x = m.get(f);
    if (!x) {
      x = new Map();
      m.set(f, x);
    }
    return x;
  };

  for (const v of input.ventas) {
    if (!dentro.has(v.fecha) || !(v.cantidad > 0)) continue;
    if (v.esMerma) {
      sumarEn(mapa(mermas, v.fecha), v.producto, () => ({ nombre: v.producto, unidades: 0 }), (t) => (t.unidades += v.cantidad));
    } else {
      sumarEn(mapa(ventas, v.fecha), v.producto, () => ({ nombre: v.producto, unidades: 0, usd: 0 }), (t) => {
        t.unidades += v.cantidad;
        t.usd += v.usd;
      });
    }
  }
  for (const p of input.procesamientos) {
    if (!dentro.has(p.fecha)) continue;
    sumarEn(mapa(prod, p.fecha), p.insumoId, () => ({ insumoId: p.insumoId, crudo: 0, procesado: 0, lotes: 0 }), (t) => {
      t.crudo += p.crudo;
      t.procesado += p.procesado;
      t.lotes += 1;
    });
  }
  for (const p of input.perdidas) {
    if (!dentro.has(p.fecha)) continue;
    sumarEn(mapa(perd, p.fecha), p.insumoId, () => ({ insumoId: p.insumoId, cantidad: 0 }), (t) => (t.cantidad += Math.abs(p.cantidad)));
  }
  for (const c of input.compras) {
    if (!dentro.has(c.fecha)) continue;
    sumarEn(mapa(comp, c.fecha), c.insumoId, () => ({ insumoId: c.insumoId, cantidad: 0, usd: 0 }), (t) => {
      t.cantidad += c.cantidadBase;
      t.usd += c.usd;
    });
  }

  return [...input.fechas]
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .map((fecha) => {
      const porPlato = [...(ventas.get(fecha)?.values() ?? [])].sort((a, b) => b.usd - a.usd || b.unidades - a.unidades);
      const mermasReceta = [...(mermas.get(fecha)?.values() ?? [])].sort((a, b) => b.unidades - a.unidades);
      const produccion = [...(prod.get(fecha)?.values() ?? [])].sort((a, b) => b.crudo - a.crudo);
      const perdidas = [...(perd.get(fecha)?.values() ?? [])].sort((a, b) => b.cantidad - a.cantidad);
      const compras = [...(comp.get(fecha)?.values() ?? [])].sort((a, b) => b.usd - a.usd);
      const ventasUsd = porPlato.reduce((s, p) => s + p.usd, 0);
      const platos = porPlato.reduce((s, p) => s + p.unidades, 0);
      const comprasUsd = compras.reduce((s, c) => s + c.usd, 0);
      return {
        fecha,
        ventasUsd,
        platos,
        porPlato,
        mermasReceta,
        produccion,
        perdidas,
        compras,
        comprasUsd,
        hayMovimiento:
          porPlato.length + mermasReceta.length + produccion.length + perdidas.length + compras.length > 0,
      };
    });
}

/** Desde ±25 % se marca: rojo si es más, gris azulado si es menos. */
export const UMBRAL_COMPARACION = 0.25;

export type EstadoComparacion = "sin_promedio" | "sin_dato" | "normal" | "alto" | "bajo";

export type Comparacion = {
  estado: EstadoComparacion;
  /** valor / promedio − 1 (0,33 = 33 % más). null sin promedio o sin dato. */
  variacion: number | null;
  promedio: number;
  /** Días con dato usados para el promedio. */
  dias: number;
};

/**
 * Compara el valor de un día con el promedio de los días que tuvieron dato en
 * el período (los días sin ventas no bajan el promedio). Hacen falta al menos
 * 2 días con dato; con menos, no hay contra qué comparar.
 */
export function compararDia(valor: number, valoresPeriodo: number[]): Comparacion {
  const conDato = valoresPeriodo.filter((v) => v > 1e-9);
  const dias = conDato.length;
  const promedio = dias > 0 ? conDato.reduce((s, v) => s + v, 0) / dias : 0;
  if (dias < 2) return { estado: "sin_promedio", variacion: null, promedio, dias };
  if (!(valor > 1e-9)) return { estado: "sin_dato", variacion: null, promedio, dias };
  const variacion = valor / promedio - 1;
  const estado = variacion >= UMBRAL_COMPARACION ? "alto" : variacion <= -UMBRAL_COMPARACION ? "bajo" : "normal";
  return { estado, variacion, promedio, dias };
}

/** "+33 % vs promedio", "−40 % vs promedio", "igual al promedio". */
export function textoComparacion(c: Comparacion): string {
  if (c.estado === "sin_promedio") return "aún sin promedio";
  if (c.estado === "sin_dato") return "sin movimiento";
  const p = Math.round((c.variacion ?? 0) * 100);
  if (p === 0) return "igual al promedio";
  return `${p > 0 ? "+" : "−"}${Math.abs(p)} % vs promedio`;
}

/** Merma de los procesamientos del día: crudo − útil, y su % de lo procesado. */
export function mermaProduccion(lotes: LoteDia[]): { crudo: number; merma: number; porc: number | null } {
  const crudo = lotes.reduce((s, l) => s + l.crudo, 0);
  const merma = lotes.reduce((s, l) => s + Math.max(0, l.crudo - l.procesado), 0);
  return { crudo, merma, porc: crudo > 0 ? (merma / crudo) * 100 : null };
}
