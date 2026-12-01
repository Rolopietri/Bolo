// Lista de Costeo: conteos por color, orden y lectura del filtro de la URL.
// Puro, con pruebas en scripts/check-costeo.mjs.

import type { RentabilidadReceta } from "@/lib/types";

export type EstadoCosteo = RentabilidadReceta["semaforo"];
export const ESTADOS_COSTEO: EstadoCosteo[] = ["verde", "amarillo", "rojo", "sin_precio"];

export type OrdenCosteo = "margen_asc" | "margen_desc" | "costo_desc" | "precio_desc" | "nombre";
export const ORDENES_COSTEO: { v: OrdenCosteo; l: string }[] = [
  { v: "margen_asc", l: "Menor margen" },
  { v: "margen_desc", l: "Mayor margen" },
  { v: "costo_desc", l: "Mayor costo" },
  { v: "precio_desc", l: "Mayor precio" },
  { v: "nombre", l: "A → Z" },
];

export function contarEstados(rents: Pick<RentabilidadReceta, "semaforo">[]): Record<EstadoCosteo, number> {
  const c: Record<EstadoCosteo, number> = { verde: 0, amarillo: 0, rojo: 0, sin_precio: 0 };
  for (const r of rents) c[r.semaforo]++;
  return c;
}

type Fila = {
  receta: { nombre: string };
  rent: Pick<RentabilidadReceta, "costoPorPorcion" | "precioVentaUsd" | "margenBrutoPorc">;
};

/** Ordena sin mutar. Por margen o precio, los que no tienen precio van al final. */
export function ordenarCosteo<T extends Fila>(filas: T[], orden: OrdenCosteo): T[] {
  const alFinal = (a: number | null, b: number | null, cmp: (x: number, y: number) => number) =>
    a === null && b === null ? 0 : a === null ? 1 : b === null ? -1 : cmp(a, b);
  return [...filas].sort((a, b) => {
    if (orden === "nombre") return a.receta.nombre.localeCompare(b.receta.nombre, "es");
    if (orden === "costo_desc") return b.rent.costoPorPorcion - a.rent.costoPorPorcion;
    if (orden === "precio_desc") return alFinal(a.rent.precioVentaUsd, b.rent.precioVentaUsd, (x, y) => y - x);
    return alFinal(a.rent.margenBrutoPorc, b.rent.margenBrutoPorc, (x, y) =>
      orden === "margen_asc" ? x - y : y - x,
    );
  });
}

/** `?estado=rojo` → "rojo". Acepta también «sin-precio». Lo demás, null. */
export function leerEstadoParam(v: string | string[] | null | undefined): EstadoCosteo | null {
  const s = (Array.isArray(v) ? v[0] : v)?.trim().toLowerCase().replace("-", "_");
  return s && (ESTADOS_COSTEO as string[]).includes(s) ? (s as EstadoCosteo) : null;
}

/** Query que conserva /cocina/rentabilidad al redirigir a /cocina/costeo. */
export function queryRedireccionCosteo(sp: Record<string, string | string[] | undefined>): string {
  const out = new URLSearchParams();
  for (const k of ["receta", "fc", "estado"]) {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    if (s) out.set(k, s);
  }
  const t = out.toString();
  return t ? `?${t}` : "";
}
