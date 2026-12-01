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

export type SeccionHistorial = "compras" | "platos" | "costos" | "ventas" | "mermas";

/** En el orden del flujo: entra → se prepara y se emplata → se usa → se vende → se pierde. */
export const SECCIONES: { id: SeccionHistorial; label: string }[] = [
  { id: "compras", label: "Compras" },
  { id: "platos", label: "Platos" },
  { id: "costos", label: "Costos" },
  { id: "ventas", label: "Ventas" },
  { id: "mermas", label: "Mermas" },
];

/** Combinación elegida. Vacía = todo. */
export type Filtro = SeccionHistorial[];

/**
 * «mermas,compras» → ["compras","mermas"] (en orden de flujo). Nombres viejos
 * que siguen valiendo: «recetas» era «platos» e «insumos» era «costos».
 */
export function leerSecciones(raw: string | null | undefined): Filtro {
  const alias: Record<string, string> = { recetas: "platos", insumos: "costos" };
  const pedidas = new Set((raw ?? "").split(",").map((x) => alias[x.trim()] ?? x.trim()));
  return SECCIONES.filter((s) => pedidas.has(s.id)).map((s) => s.id);
}

export function textoSecciones(f: Filtro): string {
  if (f.length === 0) return "Todo";
  return SECCIONES.filter((s) => f.includes(s.id)).map((s) => s.label).join(" + ");
}

/** Períodos rápidos (días hacia atrás desde hoy). */
export const PERIODOS = [7, 14, 30] as const;
export type Periodo = (typeof PERIODOS)[number];

export type Rango = { desde: string; hasta: string };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const esFechaISO = (s: string | null | undefined): s is string =>
  !!s && ISO.test(s) && !Number.isNaN(new Date(`${s}T12:00:00Z`).getTime());

/** Máximo de días de un rango libre (3 años): más ya no es un reporte legible. */
export const MAX_DIAS_RANGO = 1100;

function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86400000) + 1;
}

/** Mensaje de error de un rango libre, o null si es válido. */
export function validarRango(desde: string, hasta: string, hoy: string): string | null {
  if (!esFechaISO(desde) || !esFechaISO(hasta)) return "Elige las dos fechas.";
  if (desde > hasta) return "«Desde» no puede ser después de «Hasta».";
  if (hasta > hoy) return "«Hasta» no puede ser una fecha futura.";
  if (diasEntre(desde, hasta) > MAX_DIAS_RANGO) return "El rango es demasiado largo (máximo 3 años).";
  return null;
}

/** «los últimos 14 días» o «del 3 al 10 de nov.» (o «del 28 dic. 2025 al 3 ene. 2026»). */
export function textoRango(r: Rango, periodo: Periodo | null): string {
  if (periodo) return `los últimos ${periodo} días`;
  const f = (iso: string, conAnio: boolean) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("es-VE", {
      day: "numeric",
      month: "short",
      ...(conAnio ? { year: "numeric" } : {}),
    });
  const mismoAnio = r.desde.slice(0, 4) === r.hasta.slice(0, 4);
  if (r.desde === r.hasta) return `el ${f(r.desde, true)}`;
  return `del ${f(r.desde, !mismoAnio)} al ${f(r.hasta, !mismoAnio)}`;
}

/** Query de las pantallas del Historial (y su reporte). */
export function queryHistorial(o: { periodo: Periodo | null; rango: Rango; filtro: Filtro; fecha?: string }): string {
  const q = new URLSearchParams();
  if (o.fecha) q.set("fecha", o.fecha);
  if (o.periodo) {
    if (o.periodo !== 14 || o.fecha) q.set("dias", String(o.periodo));
  } else {
    q.set("desde", o.rango.desde);
    q.set("hasta", o.rango.hasta);
  }
  if (o.filtro.length > 0) q.set("seccion", o.filtro.join(","));
  const t = q.toString();
  return t ? `?${t}` : "";
}

export type VentaHist = {
  fecha: string;
  producto: string;
  cantidad: number;
  usd: number;
  esMerma: boolean;
};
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

/** Umbral simétrico: desde ±25 % del promedio un día deja de ser «normal». */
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

/**
 * Qué significa «más que el promedio» según lo que se mide:
 *  • mas_mejor: ventas y platos (vender más es bueno) → alto verde, bajo rojo;
 *  • mas_peor: mermas (perder más es malo) → alto rojo, bajo verde;
 *  • neutra: costos y compras. Usar o comprar más no es bueno ni malo
 *    por sí mismo (sube con las ventas), así que un desvío solo se marca como
 *    «atención» (ámbar), en cualquiera de los dos sentidos.
 * El día dentro del ±25 % es «normal» (azul) en los tres casos.
 */
export type Semantica = "mas_mejor" | "mas_peor" | "neutra";
export type Tono = "normal" | "bueno" | "malo" | "atencion" | "ninguno";

export function tonoComparacion(c: Comparacion, sem: Semantica): Tono {
  if (c.estado === "normal") return "normal";
  if (c.estado !== "alto" && c.estado !== "bajo") return "ninguno";
  if (sem === "neutra") return "atencion";
  const alto = c.estado === "alto";
  return (sem === "mas_mejor") === alto ? "bueno" : "malo";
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

// ─── Ganancia bruta ────────────────────────────────────────────────

/** Ventas del período o del día menos los costos (insumos que salieron). */
export type GananciaBruta = {
  ventas: number;
  /** null si falta el precio de algún insumo usado: no se rellena con cero. */
  costo: number | null;
  ganancia: number | null;
  /** ganancia / ventas, o null si no hay ventas o no hay ganancia. */
  margen: number | null;
  /** Cuántos insumos usados (costos) no tienen precio. */
  sinCosto: number;
};

export function gananciaBruta(ventasUsd: number, costos: (number | null)[]): GananciaBruta {
  const sinCosto = costos.filter((c) => c == null).length;
  const costo = sinCosto > 0 ? null : costos.reduce<number>((s, c) => s + (c ?? 0), 0);
  const ganancia = costo == null ? null : ventasUsd - costo;
  const margen = ganancia != null && ventasUsd > 1e-9 ? ganancia / ventasUsd : null;
  return { ventas: ventasUsd, costo, ganancia, margen, sinCosto };
}

/** Se ve cuando el filtro incluye Ventas o Costos, o cuando se ve todo. */
export function verGanancia(filtro: Filtro): boolean {
  return filtro.length === 0 || filtro.includes("ventas") || filtro.includes("costos");
}

/**
 * Pie de la cifra: «ventas menos costos · 75 % de margen», o por qué no hay
 * número si faltan precios.
 */
export function textoGanancia(g: GananciaBruta): string {
  if (g.sinCosto > 0) {
    return g.sinCosto === 1 ? "falta el costo de 1 insumo" : `falta el costo de ${g.sinCosto} insumos`;
  }
  if (g.ventas <= 1e-9 && (g.costo == null || g.costo <= 1e-9)) return "sin ventas ni costos";
  if (g.margen != null) {
    const p = Math.round(g.margen * 100);
    return `ventas menos costos · ${p < 0 ? "−" : ""}${Math.abs(p)} % de margen`;
  }
  return "ventas menos costos";
}

// ─── Reporte consolidado del período ───────────────────────────────

export type InsumoPeriodo = {
  insumoId: string;
  /** Total que salió en el período (unidad base). */
  usado: number;
  /** Costo del período; null si el insumo no tiene precio. */
  usd: number | null;
  /** Días con uso. */
  dias: number;
  /** usado / días con uso. */
  promedioDiario: number;
};

/** Suma lo que salió de cada insumo en todos los días. Mayor costo primero. */
export function consolidarInsumos(
  porDia: Iterable<{ insumoId: string; usado: number; usd: number | null }[]>,
): InsumoPeriodo[] {
  const m = new Map<string, InsumoPeriodo>();
  for (const filas of porDia) {
    for (const f of filas) {
      const t = m.get(f.insumoId) ?? { insumoId: f.insumoId, usado: 0, usd: 0, dias: 0, promedioDiario: 0 };
      t.usado += f.usado;
      t.usd = t.usd == null || f.usd == null ? null : t.usd + f.usd;
      t.dias += 1;
      m.set(f.insumoId, t);
    }
  }
  return [...m.values()]
    .map((t) => ({ ...t, promedioDiario: t.dias > 0 ? t.usado / t.dias : 0 }))
    .sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0) || b.usado - a.usado);
}

/** Platos del período: total vendido de cada receta. Más unidades primero. */
export function consolidarPlatos(dias: DiaHistorial[]): PlatoDia[] {
  const m = new Map<string, PlatoDia>();
  for (const d of dias) {
    for (const p of d.porPlato) {
      const t = m.get(p.nombre) ?? { nombre: p.nombre, unidades: 0, usd: 0 };
      t.unidades += p.unidades;
      t.usd += p.usd;
      m.set(p.nombre, t);
    }
  }
  return [...m.values()].sort((a, b) => b.unidades - a.unidades || b.usd - a.usd);
}

export type CompraPeriodo = { insumoId: string; cantidad: number; usd: number; veces: number };

/** Compras del período por insumo (cantidad, total y cuántas veces se compró). */
export function consolidarCompras(dias: DiaHistorial[]): CompraPeriodo[] {
  const m = new Map<string, CompraPeriodo>();
  for (const d of dias) {
    for (const c of d.compras) {
      const t = m.get(c.insumoId) ?? { insumoId: c.insumoId, cantidad: 0, usd: 0, veces: 0 };
      t.cantidad += c.cantidad;
      t.usd += c.usd;
      t.veces += 1;
      m.set(c.insumoId, t);
    }
  }
  return [...m.values()].sort((a, b) => b.usd - a.usd);
}

export type MermasPeriodo = {
  /** Merma al procesar, por insumo: lo crudo que entró y lo que se perdió. */
  produccion: { insumoId: string; crudo: number; merma: number }[];
  mermasReceta: { nombre: string; unidades: number }[];
  perdidas: CantidadInsumo[];
};

export function consolidarMermas(dias: DiaHistorial[]): MermasPeriodo {
  const prod = new Map<string, { insumoId: string; crudo: number; merma: number }>();
  const rec = new Map<string, { nombre: string; unidades: number }>();
  const perd = new Map<string, CantidadInsumo>();
  for (const d of dias) {
    for (const l of d.produccion) {
      const t = prod.get(l.insumoId) ?? { insumoId: l.insumoId, crudo: 0, merma: 0 };
      t.crudo += l.crudo;
      t.merma += Math.max(0, l.crudo - l.procesado);
      prod.set(l.insumoId, t);
    }
    for (const r of d.mermasReceta) {
      const t = rec.get(r.nombre) ?? { nombre: r.nombre, unidades: 0 };
      t.unidades += r.unidades;
      rec.set(r.nombre, t);
    }
    for (const x of d.perdidas) {
      const t = perd.get(x.insumoId) ?? { insumoId: x.insumoId, cantidad: 0 };
      t.cantidad += x.cantidad;
      perd.set(x.insumoId, t);
    }
  }
  return {
    produccion: [...prod.values()].sort((a, b) => b.merma - a.merma),
    mermasReceta: [...rec.values()].sort((a, b) => b.unidades - a.unidades),
    perdidas: [...perd.values()].sort((a, b) => b.cantidad - a.cantidad),
  };
}

/** Días con algo que contar (ventas, compras, mermas, producción o uso de insumos). */
export function diasConMovimiento(dias: DiaHistorial[], conUso: (fecha: string) => boolean): DiaHistorial[] {
  return dias.filter((d) => d.hayMovimiento || conUso(d.fecha));
}

/** Monto compacto para ejes: $0, $850, $1.2k, $12k. */
export function usdCompacto(n: number): string {
  const v = Math.abs(n);
  const s = v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k` : `${Math.round(v)}`;
  return `${n < 0 ? "−" : ""}$${s}`;
}

/** Tope «redondo» del eje Y (1, 2, 2.5, 5 × 10^n) y sus marcas: 0, medio y tope. */
export function ejeY(max: number): { tope: number; marcas: number[] } {
  if (!(max > 0)) return { tope: 1, marcas: [0, 1] };
  const exp = Math.pow(10, Math.floor(Math.log10(max)));
  const f = max / exp;
  const paso = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  const tope = paso * exp;
  return { tope, marcas: [0, tope / 2, tope] };
}
