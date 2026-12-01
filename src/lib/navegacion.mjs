// Mapa de navegación de la plataforma: módulos y áreas.
// ═══════════════════════════════════════════════════════════════════
// Fuente única de dónde está cada pantalla. De aquí salen:
//   • el chip del Header (`chipNav`),
//   • el enlace de retorno de cada pantalla (`volverNav`, usado por
//     CabeceraPagina y EnlaceVolver),
//   • los subtítulos de la Home de Cocina (GRUPOS_HOME toma el href de aquí),
//   • la prueba scripts/check-navegacion.mjs, que falla si una pantalla no
//     está registrada o su Header no coincide.
//
// Reglas (iguales en todos los módulos):
//   1. Cada módulo tiene su Home (`href`). La Home enlaza a «Inicio» (/).
//   2. Las pantallas de categoría e internas vuelven con el enlace de arriba
//      del título (la «miga»): lleva a la Home del módulo. No hay botón de
//      retorno aparte a la derecha. A la derecha solo van acciones.
//   3. Si un módulo tiene áreas con su propia página intermedia (hub), el
//      chip del Header de cada pantalla del área dice el área y enlaza al
//      hub; en las demás dice el módulo y enlaza a su Home.
//   4. El hub solo existe si ya hay varias pantallas que agrupar. No se crea
//      un hub por crearlo.
//
// Cómo agregar un módulo nuevo:
//   a. Súmalo a MODULOS (src/lib/modulos.mjs) si va en el menú de Inicio.
//   b. Regístralo aquí: id, titulo, href y las rutas de todas sus pantallas
//      (`rutas`). Si tiene áreas con hub, agrégalas en `areas` con sus rutas.
//   c. En cada page.tsx: `<Header {...chipNav("mi-modulo")} />` (o con el id
//      del área) y `<CabeceraPagina modulo="mi-modulo" ... />` para el
//      encabezado. Una pantalla sin Cabecera usa <EnlaceVolver />.
//   d. Corre `node scripts/check-navegacion.mjs`.
//
// Archivo .mjs (sin TypeScript) para poder probarlo con `node` directamente.

/** @typedef {"cocina" | "administracion" | "marketplace" | "operador" | "tareas" | "eventos" | "presupuestos" | "wifi"} ModuloNavId */

/**
 * @typedef {Object} AreaNav
 * @property {string} id
 * @property {string} titulo
 * @property {string} href  hub del área
 * @property {readonly string[]} rutas  pantallas del área, incluido el hub
 */

/**
 * @typedef {Object} ModuloNav
 * @property {ModuloNavId} id
 * @property {string} titulo
 * @property {string} href  Home del módulo
 * @property {string} [chipHome]  texto del chip en la Home, si no es el título
 * @property {readonly string[]} rutas  pantallas del módulo que no son de un área (incluye la Home)
 * @property {readonly AreaNav[]} areas
 */

/** @type {readonly ModuloNav[]} */
export const NAVEGACION = [
  {
    id: "cocina",
    titulo: "Cocina",
    href: "/cocina",
    chipHome: "Hoy",
    rutas: ["/cocina"],
    areas: [
      {
        id: "inventario",
        titulo: "Inventario",
        href: "/cocina/catalogo",
        rutas: ["/cocina/catalogo", "/cocina/insumos", "/cocina/historial", "/cocina/historial/reporte", "/cocina/proveedores", "/cocina/menaje"],
      },
      {
        id: "recetas",
        titulo: "Recetas",
        href: "/cocina/recetario",
        rutas: [
          "/cocina/recetario",
          "/cocina/recetas",
          "/cocina/recetas/nuevo",
          "/cocina/recetas/[id]",
          "/cocina/costeo",
          "/cocina/plato",
          "/cocina/produccion",
          "/cocina/produccion/telegram",
          "/cocina/rentabilidad",
        ],
      },
      {
        id: "operacion",
        titulo: "Operación",
        href: "/cocina/inventario",
        rutas: [
          "/cocina/inventario",
          "/cocina/compras",
          "/cocina/ventas",
          "/cocina/ventas/cierre",
          "/cocina/pedido",
          "/cocina/inventario/planes",
        ],
      },
    ],
  },
  // Administración es una sola pantalla con secciones (pastillas, ?seccion=).
  // No hay páginas por sección, así que no hay hubs.
  {
    id: "administracion",
    titulo: "Administración",
    href: "/administracion",
    rutas: ["/administracion"],
    areas: [],
  },
  {
    id: "marketplace",
    titulo: "Mercado",
    href: "/marketplace",
    rutas: ["/marketplace"],
    areas: [],
  },
  // Operador tiene su propia contraseña y no sale en el menú de Inicio.
  {
    id: "operador",
    titulo: "Operador",
    href: "/operador",
    rutas: ["/operador"],
    areas: [],
  },
  {
    id: "tareas",
    titulo: "Tareas",
    href: "/tareas",
    rutas: ["/tareas"],
    areas: [],
  },
  {
    id: "eventos",
    titulo: "Eventos",
    href: "/eventos",
    rutas: ["/eventos", "/eventos/[id]", "/calendario"],
    areas: [],
  },
  // Presupuestos: su Home ya es el menú que agrupa las pantallas.
  {
    id: "presupuestos",
    titulo: "Presupuestos",
    href: "/presupuestos",
    rutas: [
      "/presupuestos",
      "/presupuestos/lista",
      "/presupuestos/nuevo",
      "/presupuestos/catalogo",
      "/presupuestos/inventario",
      "/presupuestos/contratistas",
      "/presupuestos/[id]",
      "/presupuestos/[id]/editar",
    ],
    areas: [],
  },
  {
    id: "wifi",
    titulo: "WiFi",
    href: "/admin/wifi",
    rutas: ["/admin/wifi"],
    areas: [],
  },
];

/**
 * Pantallas con Header que no son de ningún módulo (ajustes e información
 * del local). El chip lleva su propio nombre y enlaza a sí mismas.
 * @type {readonly { ruta: string, titulo: string }[]}
 */
export const PANTALLAS_SUELTAS = [
  { ruta: "/negocio", titulo: "Negocio" },
  { ruta: "/la-quinta", titulo: "La Quinta" },
  { ruta: "/como-trabajamos", titulo: "Cómo Trabajamos" },
];

/** Pantallas sin Header a propósito, además de las que solo redirigen. */
export const SIN_HEADER = [
  "/", // portada: tiene Header sin chip
  "/login",
  "/restablecer",
  "/wifi", // portal público de invitados
  "/cocina/produccion/plantilla", // hoja de impresión
];

export const INICIO = { href: "/", titulo: "Inicio" };

/**
 * @param {ModuloNavId} id
 * @returns {ModuloNav}
 */
export function moduloNav(id) {
  const m = NAVEGACION.find((x) => x.id === id);
  if (!m) throw new Error(`Módulo de navegación desconocido: ${id}`);
  return m;
}

/**
 * @param {ModuloNavId} modulo
 * @param {string} area
 * @returns {AreaNav}
 */
export function areaNav(modulo, area) {
  const a = moduloNav(modulo).areas.find((x) => x.id === area);
  if (!a) throw new Error(`Área de navegación desconocida: ${modulo}/${area}`);
  return a;
}

/**
 * Chip del Header: el área si la pantalla es de un área; si no, el módulo.
 * @param {ModuloNavId} modulo
 * @param {string} [area]
 * @returns {{ subtitle: string, subtitleHref: string }}
 */
export function chipNav(modulo, area) {
  if (area) {
    const a = areaNav(modulo, area);
    return { subtitle: a.titulo, subtitleHref: a.href };
  }
  const m = moduloNav(modulo);
  return { subtitle: m.chipHome ?? m.titulo, subtitleHref: m.href };
}

/**
 * Chip de una pantalla suelta (Negocio, La Quinta…).
 * @param {string} ruta
 * @returns {{ subtitle: string, subtitleHref: string }}
 */
export function chipSuelta(ruta) {
  const s = PANTALLAS_SUELTAS.find((x) => x.ruta === ruta);
  if (!s) throw new Error(`Pantalla suelta desconocida: ${ruta}`);
  return { subtitle: s.titulo, subtitleHref: s.ruta };
}

/**
 * Enlace de retorno por defecto: la Home del módulo.
 * @param {ModuloNavId} modulo
 * @returns {{ href: string, titulo: string }}
 */
export function volverNav(modulo) {
  const m = moduloNav(modulo);
  return { href: m.href, titulo: m.titulo };
}

/** Todas las rutas registradas, con su módulo y área. */
export function rutasRegistradas() {
  /** @type {{ ruta: string, modulo: ModuloNavId, area: string | null }[]} */
  const out = [];
  for (const m of NAVEGACION) {
    for (const ruta of m.rutas) out.push({ ruta, modulo: m.id, area: null });
    for (const a of m.areas) for (const ruta of a.rutas) out.push({ ruta, modulo: m.id, area: a.id });
  }
  return out;
}
