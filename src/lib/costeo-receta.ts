// Costeo de recetas: cuánto cuesta una porción y a qué precio venderla.
//
// Funciones puras (sin base de datos) para que Recetas, Costeo, el formulario,
// Administración y las pruebas usen exactamente la misma cuenta.
//
//   costo de una línea = cantidad (en la unidad base del insumo) × costo por unidad
//   costo por porción  = costo total de la receta ÷ porciones
//   precio a un food cost = costo por porción ÷ (food cost / 100)        (sin IVA)
//
// Merma de preparación: un insumo que «se prepara antes de usarlo» (se limpia,
// se cocina, se porciona) se vende desde lo que queda listo (EN USO). La receta
// pide gramos LISTOS y la compra se paga en gramos CRUDOS, así que cada gramo
// listo cuesta precio crudo ÷ (1 − merma/100). Ej: lomito a $12,07/kg con 24 %
// de merma → $15,88 por kg listo.

import type { CocinaConfig, Insumo, Receta, RecetaIngrediente } from "@/lib/types";
import { precioConIva } from "@/lib/types";
import { convertirParaCosto } from "@/lib/units";

export type OpcionesCosteo = {
  /** Sumar la merma de preparación al costo de los insumos que se preparan.
   *  Por defecto sí: es lo que cuesta de verdad el plato. Los reportes que ya
   *  cuentan esa merma aparte (Administración resta las pérdidas, donde entra
   *  la merma de procesamiento) la apagan para no contarla dos veces. */
  mermaPreparacion?: boolean;
};

export type LineaCosteada = RecetaIngrediente & {
  /** Merma de preparación sumada al costo de la línea (%), si se aplicó. */
  mermaPorc?: number;
  /** La unidad de la línea no se pudo convertir a la del insumo (ej. «taza»
   *  contra «g»): se tomó la cantidad tal cual y el costo puede estar mal. */
  sinConversion?: boolean;
};

type InsumoCosto = Pick<Insumo, "precioBaseUsd" | "unidadBase" | "seProcesa" | "mermaCoccionPorc">;

/** Merma de preparación que se suma al costo del insumo, o null si no aplica. */
export function mermaDeCosto(ins: InsumoCosto): number | null {
  if (!ins.seProcesa) return null;
  const m = Number(ins.mermaCoccionPorc);
  if (!Number.isFinite(m) || m <= 0 || m >= 100) return null;
  return m;
}

/** Costo de una unidad base del insumo, listo para la receta. */
export function costoUnitarioInsumo(
  ins: InsumoCosto,
  opciones: OpcionesCosteo = {},
): number | null {
  if (ins.precioBaseUsd == null) return null;
  const m = opciones.mermaPreparacion === false ? null : mermaDeCosto(ins);
  return m == null ? ins.precioBaseUsd : ins.precioBaseUsd / (1 - m / 100);
}

/**
 * Costo por unidad de rendimiento de una subreceta: costo de toda la tanda ÷
 * rendimiento (ej. salsa que cuesta $5 y rinde 200 g → $0,025/g). Igual que el
 * motor SQL (flatten_receta_insumos): sin rendimiento no se costea.
 */
export function costoPorUnidadSubreceta(
  subId: string,
  recetas: Receta[],
  insumos: Insumo[],
  visitados: Set<string> = new Set(),
  depth = 0,
  opciones: OpcionesCosteo = {},
): number {
  if (depth > 5) return 0;
  if (visitados.has(subId)) return 0;
  const sub = recetas.find((r) => r.id === subId);
  if (!sub) return 0;
  if (!sub.rendimiento || sub.rendimiento <= 0) return 0;
  const nextVisited = new Set(visitados);
  nextVisited.add(subId);
  const { total } = costearInterno(sub, recetas, insumos, nextVisited, depth + 1, opciones);
  return total / sub.rendimiento;
}

function costearInterno(
  receta: Receta,
  recetas: Receta[],
  insumos: Insumo[],
  visitados: Set<string>,
  depth: number,
  opciones: OpcionesCosteo,
): { total: number; porPorcion: number; lineas: LineaCosteada[] } {
  const insumosMap = new Map(insumos.map((i) => [i.id, i]));
  let total = 0;
  const lineas = receta.ingredientes.map((ing): LineaCosteada => {
    // 1) Insumo del catálogo
    if (ing.insumoId) {
      const ins = insumosMap.get(ing.insumoId);
      const unit = ins ? costoUnitarioInsumo(ins, opciones) : null;
      if (ins && unit != null) {
        const conv = convertirParaCosto(ing.cantidad, ing.unidad, ins.unidadBase);
        const sub = (conv?.resultado ?? ing.cantidad) * unit;
        total += sub;
        const m = opciones.mermaPreparacion === false ? null : mermaDeCosto(ins);
        return {
          ...ing,
          costoSubtotal: sub,
          ...(m != null ? { mermaPorc: m } : {}),
          ...(conv?.usoFallback ? { sinConversion: true } : {}),
        };
      }
    }
    // 2) Subreceta
    if (ing.subrecetaId) {
      const costoUnit = costoPorUnidadSubreceta(ing.subrecetaId, recetas, insumos, visitados, depth, opciones);
      if (costoUnit > 0) {
        const subreceta = recetas.find((r) => r.id === ing.subrecetaId);
        const unidadRend = subreceta?.rendimientoUnidad ?? ing.unidad;
        const conv = convertirParaCosto(ing.cantidad, ing.unidad, unidadRend);
        const sub = (conv?.resultado ?? ing.cantidad) * costoUnit;
        total += sub;
        return { ...ing, costoSubtotal: sub, ...(conv?.usoFallback ? { sinConversion: true } : {}) };
      }
    }
    // 3) Precio manual (ad-hoc)
    if (ing.costoManualUsd !== undefined && ing.costoManualUsd > 0) {
      const sub = ing.cantidad * ing.costoManualUsd;
      total += sub;
      return { ...ing, costoSubtotal: sub };
    }
    return { ...ing, costoSubtotal: 0 };
  });
  const porPorcion = receta.porciones > 0 ? total / receta.porciones : total;
  return { total, porPorcion, lineas };
}

/** Costo total, por porción y por línea de una receta. `recetas` debe traer
 *  todas las recetas (con subrecetas) para resolver las referencias. */
export function costearReceta(
  receta: Receta,
  insumos: Insumo[],
  recetas: Receta[] = [],
  opciones: OpcionesCosteo = {},
): { total: number; porPorcion: number; lineas: LineaCosteada[] } {
  return costearInterno(receta, recetas, insumos, new Set([receta.id]), 0, opciones);
}

// ─── Precio por food cost ───────────────────────────────────────────

/** Food cost que se pueden probar en la calculadora: los de siempre y el
 *  objetivo del negocio, sin repetir y de menor a mayor. */
export function opcionesFoodCost(objetivo: number): number[] {
  const base = [25, 30, 35, 40];
  const o = Number(objetivo);
  const todos = Number.isFinite(o) && o > 0 && o < 100 ? [...base, o] : base;
  return Array.from(new Set(todos.map((n) => Math.round(n * 100) / 100))).sort((a, b) => a - b);
}

export type PruebaFoodCost = {
  foodCostPorc: number;
  /** Precio sin IVA (el que se guarda). */
  precio: number;
  precioConIva: number;
  /** Lo que queda por plato después del costo (sin IVA). */
  ganancia: number;
  margenBrutoPorc: number;
  margenNetoPorc: number;
};

/** Precio, ganancia y margen de un plato si se vende a ese food cost. */
export function probarFoodCost(
  costoPorPorcion: number,
  foodCostPorc: number,
  config: Pick<CocinaConfig, "ivaPorc" | "gastosOperativosPorc">,
): PruebaFoodCost | null {
  if (!(costoPorPorcion > 0) || !(foodCostPorc > 0) || foodCostPorc >= 100) return null;
  // Precio de carta redondeado al céntimo: es el que se guardaría en Costeo,
  // así el IVA y la ganancia que se ven aquí son los mismos de allá.
  const precio = Math.round((costoPorPorcion / (foodCostPorc / 100)) * 100) / 100;
  const margenBrutoPorc = 100 - foodCostPorc;
  return {
    foodCostPorc,
    precio,
    precioConIva: precioConIva(precio, config.ivaPorc),
    ganancia: precio - costoPorPorcion,
    margenBrutoPorc,
    margenNetoPorc: margenBrutoPorc - config.gastosOperativosPorc,
  };
}

/** Food cost que da un precio (sin IVA), o null si no hay precio. */
export function foodCostDePrecio(costoPorPorcion: number, precio: number | null | undefined): number | null {
  if (!precio || precio <= 0 || !(costoPorPorcion >= 0)) return null;
  return (costoPorPorcion / precio) * 100;
}

/** Lee el food cost de la URL (`?fc=35`). Solo vale entre 1 y 99. */
export function leerFoodCostParam(v: string | string[] | null | undefined): number | null {
  const s = Array.isArray(v) ? v[0] : v;
  if (s == null || s === "") return null;
  const n = Number(String(s).replace(",", "."));
  return Number.isFinite(n) && n >= 1 && n <= 99 ? n : null;
}

/** Enlace a Costeo con la receta y el food cost elegidos ya puestos. */
export function enlaceCambiarCosteo(recetaId: string, foodCostPorc: number): string {
  return `/cocina/costeo?receta=${encodeURIComponent(recetaId)}&fc=${foodCostPorc}`;
}
