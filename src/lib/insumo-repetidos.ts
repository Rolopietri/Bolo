// ¿Ya existe un insumo con ese nombre? Compara el nombre normalizado (sin
// tildes, mayúsculas, signos ni plurales sueltos) y parecidos razonables:
// una letra de diferencia, o un nombre contenido en el otro palabra por palabra
// («Café» y «Café PL»). Puro, con pruebas en scripts/check-repetidos.mjs.

import type { Insumo } from "@/lib/types";

/** «Cafés  PL.» → «cafe pl». Quita la s final de palabras de más de 3 letras. */
export function claveNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => (p.length > 3 && p.endsWith("s") ? p.slice(0, -1) : p))
    .join(" ");
}

function distancia(a: string, b: string, tope: number): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let min = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      min = Math.min(min, cur[j]);
    }
    if (min > tope) return tope + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Todas las palabras (de 3+ letras) del nombre corto están en el largo. */
function contenido(corto: string[], largo: string[]): boolean {
  const utiles = corto.filter((p) => p.length >= 3);
  return utiles.length > 0 && utiles.length === corto.length && utiles.every((p) => largo.includes(p));
}

export type Parecido = { insumo: Insumo; motivo: "igual" | "parecido" };

type InsumoNombre = Pick<Insumo, "id" | "nombre">;

export function sonParecidos(a: string, b: string): "igual" | "parecido" | null {
  const ka = claveNombre(a);
  const kb = claveNombre(b);
  if (ka.length < 3 || kb.length < 3) return ka && ka === kb ? "igual" : null;
  if (ka === kb || ka.replace(/ /g, "") === kb.replace(/ /g, "")) return "igual";
  const tope = Math.min(ka.length, kb.length) >= 8 ? 2 : Math.min(ka.length, kb.length) >= 4 ? 1 : 0;
  if (tope > 0 && distancia(ka, kb, tope) <= tope) return "parecido";
  const pa = ka.split(" ");
  const pb = kb.split(" ");
  if (pa.length <= pb.length ? contenido(pa, pb) : contenido(pb, pa)) return "parecido";
  return null;
}

/** Insumos con nombre igual o parecido a `nombre` (iguales primero). */
export function buscarParecidos<T extends InsumoNombre>(
  nombre: string,
  insumos: T[],
  { excluirId, max = 3 }: { excluirId?: string | null; max?: number } = {},
): { insumo: T; motivo: "igual" | "parecido" }[] {
  if (claveNombre(nombre).length < 3) return [];
  const out: { insumo: T; motivo: "igual" | "parecido" }[] = [];
  for (const i of insumos) {
    if (i.id === excluirId) continue;
    const m = sonParecidos(nombre, i.nombre);
    if (m) out.push({ insumo: i, motivo: m });
  }
  return out
    .sort((a, b) => (a.motivo === b.motivo ? a.insumo.nombre.localeCompare(b.insumo.nombre, "es") : a.motivo === "igual" ? -1 : 1))
    .slice(0, max);
}

/** «Proveedor · Bulto 10 kg» (lo que haya). */
export function detalleInsumo(
  i: Pick<Insumo, "unidadCompra" | "proveedorId" | "activo">,
  proveedores: { id: string; nombre: string }[],
): string {
  const prov = i.proveedorId ? proveedores.find((p) => p.id === i.proveedorId)?.nombre : undefined;
  return [prov, i.unidadCompra?.trim() || undefined, i.activo === false ? "inactivo" : undefined]
    .filter(Boolean)
    .join(" · ");
}

/** Para sugerir reemplazos (no para avisar de repetidos): además de lo parecido,
 *  sirve el mismo producto base («Café PL» y «Café B» comparten «cafe»).
 *  Devuelve qué tan cerca están: 0 igual, 1 parecido, 2 mismo producto base. */
export function cercaniaParaSustituir(a: string, b: string): 0 | 1 | 2 | null {
  const m = sonParecidos(a, b);
  if (m === "igual") return 0;
  if (m === "parecido") return 1;
  const pa = claveNombre(a).split(" ")[0] ?? "";
  const pb = claveNombre(b).split(" ")[0] ?? "";
  return pa.length >= 3 && pa === pb ? 2 : null;
}
