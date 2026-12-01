/** Áreas del Home de Cocina y la página intermedia de cada una. */
export const HOME_COCINA = { titulo: "Cocina", href: "/cocina" } as const;

export const AREAS_COCINA = {
  inventario: { id: "inventario", titulo: "Inventario", href: "/cocina/catalogo" },
  recetas: { id: "recetas", titulo: "Recetas", href: "/cocina/recetario" },
  operacion: { id: "operacion", titulo: "Operación", href: "/cocina/inventario" },
} as const;

export type IdAreaCocina = keyof typeof AREAS_COCINA;

/** Chip del Header: nombre del área y enlace a su hub. Misma fuente que la miga. */
export function chipArea(id: IdAreaCocina): { subtitle: string; subtitleHref: string } {
  const area = AREAS_COCINA[id];
  return { subtitle: area.titulo, subtitleHref: area.href };
}
