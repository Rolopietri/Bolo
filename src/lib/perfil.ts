// Helpers puros del perfil (nombre de la persona y del negocio).
// Sin "use client": los usa el Header (servidor) y la bienvenida (cliente).

export const NOMBRE_NEGOCIO_DEFECTO = "Mi negocio";

/** El nombre del negocio aún no está puesto: vacío o el valor por defecto. */
export function esNombreNegocioPendiente(nombre?: string | null): boolean {
  const n = (nombre ?? "").trim();
  if (!n) return true;
  return n.localeCompare(NOMBRE_NEGOCIO_DEFECTO, "es", { sensitivity: "accent" }) === 0;
}


/** Nombre para el saludo: persona del negocio, si no el de la sesión. */
export function nombreVisible(opts: {
  persona?: string | null;
  metadata?: unknown;
}): string | null {
  const persona = opts.persona?.trim();
  if (persona) return persona;
  if (!opts.metadata || typeof opts.metadata !== "object") return null;
  const meta = opts.metadata as Record<string, unknown>;
  for (const clave of ["nombre", "name", "full_name"]) {
    const valor = meta[clave];
    if (typeof valor === "string" && valor.trim()) return valor.trim();
  }
  return null;
}
