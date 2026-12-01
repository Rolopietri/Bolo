// Frases de bienvenida de la Home de Cocina.
// Archivo .mjs para probarlo con `node` (scripts/check-bienvenida.mjs).
// Hora y fecha: zona America/Caracas.

export const ZONA_BIENVENIDA = "America/Caracas";

/** 10 frases. `{s}` = Buenos días / Buenas tardes / Buenas noches.
 *  `{m}` = mañana / tarde / noche. `{n}` = nombre, si hay. */
export const FRASES_BIENVENIDA = Object.freeze([
  { conNombre: "{s}, {n}", sinNombre: "{s}" },
  { conNombre: "{n}, qué gusto verte esta {m}", sinNombre: "Qué gusto tenerte esta {m}" },
  { conNombre: "Hola, {n}. Qué bueno que estés aquí", sinNombre: "Hola. Qué bueno que estés aquí" },
  { conNombre: "Qué alegría tenerte, {n}", sinNombre: "Qué alegría tenerte por aquí" },
  { conNombre: "{n}, aquí estamos para lo de hoy", sinNombre: "Aquí estamos para lo de hoy" },
  { conNombre: "Hola, {n}. {s}", sinNombre: "Hola. {s}" },
  { conNombre: "{s}, {n}. Qué gusto", sinNombre: "{s}. Qué gusto tenerte" },
  { conNombre: "Qué bueno verte, {n}", sinNombre: "Qué bueno verte" },
  { conNombre: "{n}, vamos con lo de hoy", sinNombre: "Vamos con lo de hoy" },
  { conNombre: "{n}, {s}", sinNombre: "{s}" },
]);

/**
 * @param {Date} [ahora]
 * @returns {{ saludo: string, momento: "mañana" | "tarde" | "noche" }}
 */
export function momentoSaludo(ahora = new Date()) {
  const hora = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: ZONA_BIENVENIDA,
    }).format(ahora),
  );
  if (hora < 12) return { saludo: "Buenos días", momento: "mañana" };
  if (hora < 19) return { saludo: "Buenas tardes", momento: "tarde" };
  return { saludo: "Buenas noches", momento: "noche" };
}

/**
 * Índice estable para un día civil en Caracas: la misma frase todo el día.
 * @param {Date} [ahora]
 * @param {number} [total]
 */
export function indiceFraseDelDia(ahora = new Date(), total = FRASES_BIENVENIDA.length) {
  const fecha = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_BIENVENIDA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
  let h = 0;
  for (const ch of fecha) h = (Math.imul(h, 33) + ch.charCodeAt(0)) >>> 0;
  return total > 0 ? h % total : 0;
}

/**
 * Frase cálida de bienvenida. Si no hay nombre, no lo inventa.
 * @param {string | null | undefined} nombre
 * @param {Date} [ahora]
 * @param {number} [indice]  para pruebas; si no, el del día
 */
export function fraseBienvenida(nombre, ahora = new Date(), indice) {
  const { saludo, momento } = momentoSaludo(ahora);
  const i = indice == null ? indiceFraseDelDia(ahora) : ((indice % FRASES_BIENVENIDA.length) + FRASES_BIENVENIDA.length) % FRASES_BIENVENIDA.length;
  const plantilla = FRASES_BIENVENIDA[i];
  const n = typeof nombre === "string" ? nombre.trim() : "";
  const molde = n ? plantilla.conNombre : plantilla.sinNombre;
  return molde.replaceAll("{s}", saludo).replaceAll("{m}", momento).replaceAll("{n}", n);
}
