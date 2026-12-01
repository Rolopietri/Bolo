// Tablero «En uso» de cocina: lo que hay listo en la estación, partido entre
// lo que viene de la jornada anterior y lo habilitado en esta.
//
// Módulo puro (sin React ni Supabase) para probarlo con `node`:
// `npm run test:tablero`. Las filas salen de `cocina_tablero_en_uso()` (ver
// `listTableroEnUso`), la categoría es la MISMA de Inventario (la categoría de
// compra del insumo agrupada con `categoriaVisible`). «Subrecetas» / «Desde
// Producción» solo si el ítem es una receta con `es_subreceta` y tiene saldo
// en uso. `se_procesa` no sirve de sustituto: hoy las recetas no traen stock,
// así que ese grupo no aparece y todo queda bajo «En uso» (desde Almacén).

import type { TableroEnUso } from "@/lib/data/jornada-cocina";
import {
  categoriaVisible,
  clasificarStock,
  DIAS_SE_AGOTA_PRONTO,
  estimarDiasAgotar,
  GRUPOS_CATEGORIA_STOCK,
  seAgotaPronto,
  SIN_CATEGORIA_STOCK,
} from "@/lib/stock-liviano";
import type { EstadoStock } from "@/lib/stock-liviano";
import { cantidadEnBase, dimension } from "@/lib/units";

/** Lo mínimo del insumo que hace falta para clasificar una fila. */
export type InsumoParaTablero = {
  id: string;
  categoriaCompra?: string | null;
};

/**
 * Receta que podría entrar al tablero como subreceta.
 * Solo cuenta si `esSubreceta` y `cantidadEnUso` > 0. Hoy `recetas` no tiene
 * saldo, así que sin `cantidadEnUso` no aparece. Cuando ese saldo exista se
 * pasa aquí, sin cambiar la pantalla.
 */
export type SubrecetaParaTablero = {
  id: string;
  nombre: string;
  esSubreceta?: boolean | null;
  activo?: boolean | null;
  unidadBase?: string | null;
  /** Unidad de rendimiento de la receta, si no hay `unidadBase`. */
  rendimientoUnidad?: string | null;
  categoriaCompra?: string | null;
  /** Saldo en uso (unidad base). Sin este número la subreceta no entra. */
  cantidadEnUso?: number | null;
  vieneDeAnterior?: number | null;
  habilitadoEsta?: number | null;
  procesadoHabilitado?: number | null;
};

export type ItemEnUso = {
  insumoId: string;
  nombre: string;
  unidadBase: string;
  /** Lo que hay en uso ahora (unidad base). */
  cantidad: number;
  /** Parte que viene de la jornada anterior (verde oscuro). */
  anterior: number;
  /** Parte habilitada en esta jornada (turquesa). */
  hoy: number;
  /** Fracciones del aro (0–1) sobre lo que hubo disponible en la jornada. */
  fillAnterior: number;
  fillHoy: number;
  categoria: string;
  /** Receta con es_subreceta y saldo en uso: va bajo «Subrecetas». */
  deProduccion: boolean;
};

const EPS = 0.0001;

function pos(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Una fila del tablero convertida para dibujar. Devuelve null si no hay nada en uso.
 *  `deProduccion` solo lo enciende quien ya comprobó que la fila es una subreceta real. */
export function itemDeFila(
  fila: TableroEnUso,
  insumo: InsumoParaTablero | undefined,
  deProduccion = false,
): ItemEnUso | null {
  const hoyFila = pos(fila.habilitadoEsta);
  const cantidad = pos(fila.stockProcesado) > 0 ? pos(fila.stockProcesado) : pos(fila.vieneDeAnterior) + hoyFila;
  // Lo de antes nunca pasa de lo que hay ahora.
  const anterior = Math.min(pos(fila.vieneDeAnterior), cantidad);
  // Lo que hubo disponible en la jornada: lo que quedó de antes más lo que entró.
  // Nunca menos que lo que hay ahora (stock viejo sin saldo de apertura).
  const disponible = Math.max(anterior + pos(fila.procesadoHabilitado), cantidad);
  if (disponible <= EPS) return null;
  const fillAnterior = Math.min(1, anterior / disponible);
  const fillHoy = Math.min(1 - fillAnterior, Math.max(0, cantidad - anterior) / disponible);
  return {
    insumoId: fila.insumoId,
    nombre: fila.nombre,
    unidadBase: fila.unidadBase,
    cantidad,
    anterior,
    hoy: Math.max(0, cantidad - anterior),
    fillAnterior,
    fillHoy,
    categoria: categoriaVisible(insumo?.categoriaCompra),
    deProduccion,
  };
}

/** Arma la fila de una subreceta real. Sin saldo (el caso de hoy) devuelve null. */
export function filaDeSubreceta(s: SubrecetaParaTablero): TableroEnUso | null {
  if (!s.esSubreceta || s.activo === false) return null;
  const cantidad = pos(s.cantidadEnUso ?? NaN);
  if (cantidad <= EPS) return null;
  const anterior = Math.min(pos(s.vieneDeAnterior ?? 0), cantidad);
  const hoy = s.habilitadoEsta == null ? Math.max(0, cantidad - anterior) : pos(s.habilitadoEsta);
  return {
    insumoId: s.id,
    nombre: s.nombre,
    unidadBase: s.unidadBase || s.rendimientoUnidad || "",
    stockActual: 0,
    stockProcesado: cantidad,
    vieneDeAnterior: anterior,
    habilitadoEsta: hoy,
    procesadoHabilitado: s.procesadoHabilitado == null ? hoy : pos(s.procesadoHabilitado),
    jornadaId: null,
    jornadaIniciadoAt: null,
    pendientesAbiertos: 0,
    lotesPendientes: 0,
  };
}

/** Filas del tablero → aros, ordenados por nombre.
 *  Los insumos nunca son subreceta (aunque `se_procesa`). Las subrecetas entran
 *  solo por `subrecetas`, y solo si son recetas con es_subreceta y saldo. */
export function armarItemsEnUso(
  filas: TableroEnUso[],
  insumos: InsumoParaTablero[],
  subrecetas: SubrecetaParaTablero[] = [],
): ItemEnUso[] {
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const items: ItemEnUso[] = [];
  for (const f of filas) {
    const it = itemDeFila(f, porId.get(f.insumoId), false);
    if (it) items.push(it);
  }
  for (const s of subrecetas) {
    const fila = filaDeSubreceta(s);
    if (!fila) continue;
    const it = itemDeFila(
      fila,
      { id: s.id, categoriaCompra: s.categoriaCompra },
      true,
    );
    if (it) items.push(it);
  }
  return items.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

const ORDEN = new Map<string, number>(GRUPOS_CATEGORIA_STOCK.map((g, i) => [g, i]));
ORDEN.set(SIN_CATEGORIA_STOCK, GRUPOS_CATEGORIA_STOCK.length);

/** Categorías con algo en uso, en el orden de Inventario. */
export function categoriasEnUso(items: ItemEnUso[]): string[] {
  const set = new Set(items.map((i) => i.categoria));
  return [...set].sort((a, b) => (ORDEN.get(a) ?? 99) - (ORDEN.get(b) ?? 99) || a.localeCompare(b, "es"));
}

/** Subrecetas reales en uso (desde Producción) y el resto (directo del almacén). */
export function partirPorOrigen(items: ItemEnUso[]): { subrecetas: ItemEnUso[]; directo: ItemEnUso[] } {
  return {
    subrecetas: items.filter((i) => i.deProduccion),
    directo: items.filter((i) => !i.deProduccion),
  };
}

/**
 * Tamaño del aro (px) según el ancho disponible y cuántos hay: con pocos se
 * ven grandes, con muchos se achican y pasan a más filas, sin bajar de `minS`.
 */
export function tamanioAro(ancho: number, n: number, maxS: number, minS: number, gap: number): number {
  const count = Math.max(1, n);
  const w = Math.max(minS, ancho);
  const unaFila = (w - gap * (count - 1)) / count;
  if (unaFila >= minS) return Math.min(maxS, unaFila);
  const cols = Math.max(1, Math.floor((w + gap) / (minS + gap)));
  return Math.min(maxS, Math.max(minS, (w - gap * (cols - 1)) / cols));
}

// ─── Panel completo: Almacén → Producción → En uso → Ventas ─────────────────
// Todo con datos reales; lo que no hay se queda vacío (nunca se inventa).

/** Insumo tal como lo trae `listInsumos()`, solo lo que usa el Almacén. */
export type InsumoParaAlmacen = {
  id: string;
  nombre: string;
  unidadBase: string;
  categoriaCompra?: string | null;
  stockTotal: number;
  stockComprometido?: number | null;
  stockMinimo?: number | null;
  activo?: boolean | null;
};

export type LineaAlmacen = {
  insumoId: string;
  nombre: string;
  unidadBase: string;
  /** Lo que hay en el almacén (stock_actual). */
  cantidad: number;
  estado: EstadoStock;
  /**
   * Nivel de la rayita del frasco, en unidad base. null = ningún umbral:
   * el frasco no lleva rayita.
   */
  referencia: number | null;
  /** De dónde salió `referencia`. */
  origenReferencia: OrigenFrasco;
};

/** Consumo ya resumido (misma forma que `ConsumoInsumo` de stock-liviano). */
export type ConsumoParaFrasco = { total: number; diasConConsumo: number };

/**
 * De dónde sale la rayita. No hay un segundo campo de punto de pedido:
 * `insumos.stock_minimo` es el único umbral guardado, y es el de «Para pedir».
 * «Se acaba pronto» no está en la base: se calcula.
 */
export type OrigenFrasco = "minimo" | "se_agota_pronto" | "ninguno";

export type ReferenciaFrasco = {
  valor: number | null;
  origen: OrigenFrasco;
};

export type LlenadoFrasco = {
  /** 0–1. Sin umbral y con stock, 1. Con stock 0, 0. */
  fill: number;
  /** Rayita al tercio de la altura (el nivel de la referencia). */
  marca: boolean;
  /** El nivel queda por debajo de la rayita: tono de «por pedir». */
  alerta: boolean;
};

/**
 * Referencia del frasco, en unidad base.
 *
 * 1. `stock_minimo` si es un número > 0. Es el mismo umbral de «Para pedir»:
 *    `clasificarStock` / `losQueHayQuePedir` marcan agotado o bajo cuando el
 *    libre está por debajo de ese mínimo. No existe otra columna de punto de
 *    pedido (ni en `insumos` ni en las alertas).
 * 2. Si el mínimo es null o 0, «Para pedir» no tiene umbral para ese insumo.
 *    El siguiente es «Se acaba pronto»: `estimarDiasAgotar` + `seAgotaPronto`,
 *    con `DIAS_SE_AGOTA_PRONTO` (3). La rayita queda en
 *    `promedioDiario × 3` —el stock que dura justo esos días— siempre que haya
 *    consumo en al menos dos días distintos de la ventana. Es la misma cuenta
 *    que la pastilla de Inventario; no se inventa un promedio.
 * 3. Si tampoco hay eso, no hay referencia.
 */
export function referenciaFrasco(
  stockMinimo: number | null | undefined,
  consumo?: ConsumoParaFrasco | null,
): ReferenciaFrasco {
  if (stockMinimo != null && Number.isFinite(stockMinimo) && stockMinimo > EPS) {
    return { valor: stockMinimo, origen: "minimo" };
  }
  const pronto = umbralSeAgotaPronto(consumo);
  if (pronto != null) return { valor: pronto, origen: "se_agota_pronto" };
  return { valor: null, origen: "ninguno" };
}

/** Stock en el que `seAgotaPronto` empieza a ser cierto, o null si no hay ritmo. */
function umbralSeAgotaPronto(consumo?: ConsumoParaFrasco | null): number | null {
  if (!consumo) return null;
  // Con stock 0, `estimarDiasAgotar` corta en "agotado" antes de mirar el
  // consumo. El umbral no depende de lo que hay hoy: se pide el promedio con
  // un stock de prueba y se multiplica por los mismos 3 días.
  const est = estimarDiasAgotar({
    stockLibre: 1,
    consumido: consumo.total,
    diasConConsumo: consumo.diasConConsumo,
  });
  if (est.estado !== "estimado") return null;
  const nivel = est.promedioDiario * DIAS_SE_AGOTA_PRONTO;
  if (!(nivel > EPS)) return null;
  const enLaRayita = estimarDiasAgotar({
    stockLibre: nivel,
    consumido: consumo.total,
    diasConConsumo: consumo.diasConConsumo,
  });
  // La rayita es el nivel que la pastilla ya trata como «se acaba pronto».
  if (!seAgotaPronto(enLaRayita)) return null;
  return nivel;
}

/** Llenado del frasco. `stock` es el del almacén (stock_actual). Lleno = 3 × referencia. */
export function llenadoFrasco(stock: number, referencia: number | null): LlenadoFrasco {
  const s = pos(stock);
  if (referencia == null || !(referencia > EPS)) {
    return { fill: s > EPS ? 1 : 0, marca: false, alerta: false };
  }
  if (s <= EPS) return { fill: 0, marca: true, alerta: false };
  return {
    fill: Math.min(s / (3 * referencia), 1),
    marca: true,
    alerta: s < referencia,
  };
}

export type CategoriaAlmacen = {
  nombre: string;
  /** Insumos de la categoría. */
  n: number;
  /** Agotados o bajo el mínimo. */
  porPedir: number;
  /** Del más urgente al menos urgente, luego por nombre. */
  items: LineaAlmacen[];
};

const PRIORIDAD_ESTADO: Record<EstadoStock, number> = { agotado: 0, bajo: 1, sin_minimo: 2, ok: 3 };

/** Insumos activos agrupados con la misma clasificación de Inventario.
 *  `consumo` es el de Inventario (ventana de 14 días). Sin él, la rayita solo
 *  puede salir del mínimo. */
export function armarAlmacen(
  insumos: InsumoParaAlmacen[],
  consumo?: ReadonlyMap<string, ConsumoParaFrasco> | null,
): CategoriaAlmacen[] {
  const grupos = new Map<string, LineaAlmacen[]>();
  for (const i of insumos) {
    if (i.activo === false) continue;
    const total = pos(i.stockTotal);
    const libre = Math.max(0, total - pos(i.stockComprometido ?? 0));
    const ref = referenciaFrasco(i.stockMinimo, consumo?.get(i.id));
    const linea: LineaAlmacen = {
      insumoId: i.id,
      nombre: i.nombre,
      unidadBase: i.unidadBase,
      cantidad: total,
      estado: clasificarStock(libre, i.stockMinimo ?? null),
      referencia: ref.valor,
      origenReferencia: ref.origen,
    };
    const cat = categoriaVisible(i.categoriaCompra);
    const lista = grupos.get(cat);
    if (lista) lista.push(linea);
    else grupos.set(cat, [linea]);
  }
  const out: CategoriaAlmacen[] = [];
  for (const [nombre, items] of grupos) {
    items.sort(
      (a, b) =>
        PRIORIDAD_ESTADO[a.estado] - PRIORIDAD_ESTADO[b.estado] || a.nombre.localeCompare(b.nombre, "es"),
    );
    out.push({
      nombre,
      n: items.length,
      porPedir: items.filter((x) => x.estado === "agotado" || x.estado === "bajo").length,
      items,
    });
  }
  return out.sort(
    (a, b) => (ORDEN.get(a.nombre) ?? 99) - (ORDEN.get(b.nombre) ?? 99) || a.nombre.localeCompare(b.nombre, "es"),
  );
}

/** Lote abierto en la mesa de Producción (`procesamientos_abiertos`). */
export type LoteEnMesa = { insumoId: string; crudo: number };

export type ItemMesa = {
  insumoId: string;
  nombre: string;
  unidadBase: string;
  /** Crudo que está en la mesa (suma de sus lotes abiertos). */
  cantidad: number;
  lotes: number;
};

/** Lotes abiertos sumados por insumo, ordenados por nombre. */
export function armarMesa(
  lotes: LoteEnMesa[],
  insumos: { id: string; nombre: string; unidadBase: string }[],
): ItemMesa[] {
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const acum = new Map<string, ItemMesa>();
  for (const l of lotes) {
    const ins = porId.get(l.insumoId);
    const crudo = pos(l.crudo);
    if (!ins || crudo <= EPS) continue;
    const previo = acum.get(l.insumoId);
    if (previo) {
      previo.cantidad += crudo;
      previo.lotes += 1;
    } else {
      acum.set(l.insumoId, { insumoId: ins.id, nombre: ins.nombre, unidadBase: ins.unidadBase, cantidad: crudo, lotes: 1 });
    }
  }
  return [...acum.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export type ResumenMerma = {
  /** Procesamientos contados (solo insumos por peso). */
  n: number;
  /** En gramos (unidad base de peso). */
  crudo: number;
  procesado: number;
  merma: number;
  /** % de lo procesado que se perdió; null si aún no se procesó nada. */
  porc: number | null;
};

/** Merma de los procesamientos dados. Solo cuenta insumos por peso (g, kg…). */
export function resumenMerma(
  procs: { insumoId: string; crudo: number; procesado: number }[],
  insumos: { id: string; unidadBase: string }[],
): ResumenMerma {
  const unidad = new Map(insumos.map((i) => [i.id, i.unidadBase]));
  let n = 0;
  let crudo = 0;
  let procesado = 0;
  for (const p of procs) {
    const u = unidad.get(p.insumoId);
    if (!u || dimension(u) !== "peso") continue;
    const c = cantidadEnBase(pos(p.crudo), u);
    if (c <= EPS) continue;
    n += 1;
    crudo += c;
    procesado += Math.min(c, cantidadEnBase(pos(p.procesado), u));
  }
  const merma = Math.max(0, crudo - procesado);
  return { n, crudo, procesado, merma, porc: crudo > EPS ? (merma / crudo) * 100 : null };
}

export type LineaVenta = { nombre: string; cantidad: number };

/** Ventas del período (sin mermas) sumadas por plato, de más a menos. */
export function resumenVentas(ventas: { recetaNombre: string; cantidad: number; esMerma?: boolean | null }[]): LineaVenta[] {
  const acum = new Map<string, number>();
  for (const v of ventas) {
    if (v.esMerma) continue;
    const c = pos(v.cantidad);
    const nombre = v.recetaNombre.trim();
    if (c <= EPS || !nombre) continue;
    acum.set(nombre, (acum.get(nombre) ?? 0) + c);
  }
  return [...acum.entries()]
    .map(([nombre, cantidad]) => ({ nombre, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, "es"));
}

// ─── Texto dentro del aro ───────────────────────────────────────────────────
// El aro se dibuja en un viewBox de 140. El texto tiene que caber en el círculo
// interior (sin tocar el trazo), así que se mide, se parte en líneas y se
// achica hasta que quepa; recortar con «…» es el último recurso.

const CENTRO = 70;
/** Radio libre para texto: el trazo llega a 49, queda un margen. */
export const R_TEXTO = 44;
const PX_MIN = 7;

/** Ancho aproximado (unidades del viewBox) de un texto en negrita; algo de más a propósito. */
export function anchoTexto(s: string, fs: number): number {
  let w = 0;
  for (const ch of s) {
    if (ch === " ") w += 0.3;
    else if ("il.,:;!|'’".includes(ch)) w += 0.32;
    else if ("mwMW".includes(ch)) w += 0.9;
    else if (/[A-ZÁÉÍÓÚÑÜ]/.test(ch)) w += 0.7;
    else if (/[0-9]/.test(ch)) w += 0.6;
    else w += 0.58;
  }
  return w * fs;
}

/** Mitad del ancho del círculo de texto a `dy` del centro. */
function mitadCuerda(dy: number): number {
  return Math.sqrt(Math.max(0, R_TEXTO * R_TEXTO - dy * dy));
}

function cabeEn(texto: string, fs: number, yCentro: number): boolean {
  const dy = Math.abs(yCentro - CENTRO) + fs * 0.5;
  return anchoTexto(texto, fs) <= 2 * mitadCuerda(dy);
}

/** Parte `texto` en `n` líneas que quepan en sus posiciones; null si no se puede. */
function partirEnLineas(texto: string, n: number, fs: number, ys: number[], partirPalabras: boolean): string[] | null {
  const palabras = texto.split(/\s+/).filter(Boolean);
  const lineas: string[] = [];
  let i = 0;
  for (let j = 0; j < n && i < palabras.length; j++) {
    let linea = "";
    while (i < palabras.length) {
      const cand = linea ? `${linea} ${palabras[i]}` : palabras[i];
      if (cabeEn(cand, fs, ys[j])) {
        linea = cand;
        i += 1;
        continue;
      }
      if (!linea) {
        // Palabra sola más ancha que la línea: solo se parte por letras si se permite.
        if (!partirPalabras) return null;
        let k = palabras[i].length;
        while (k > 1 && !cabeEn(palabras[i].slice(0, k), fs, ys[j])) k -= 1;
        if (j === n - 1 && k < palabras[i].length) return null;
        linea = palabras[i].slice(0, k);
        palabras[i] = palabras[i].slice(k);
        if (!palabras[i]) i += 1;
      }
      break;
    }
    if (!linea) return null;
    lineas.push(linea);
  }
  return i >= palabras.length ? lineas : null;
}

export type TextoAro = {
  /** Líneas del nombre, de arriba abajo (vacío si el aro no lleva nombre). */
  nombre: string[];
  fsNombre: number;
  yNombre: number[];
  cantidad: string;
  fsCantidad: number;
  yCantidad: number;
  /** El nombre no cupo entero y se recortó con «…». */
  recortado: boolean;
};

const INTERLINEA = 1.1;

function posiciones(nLineas: number, fsN: number, fsQ: number): { yN: number[]; yQ: number } {
  const hN = fsN * INTERLINEA;
  const hQ = fsQ * INTERLINEA;
  const gap = nLineas > 0 ? fsN * 0.18 : 0;
  const alto = nLineas * hN + gap + hQ;
  const top = CENTRO - alto / 2;
  const yN: number[] = [];
  for (let j = 0; j < nLineas; j++) yN.push(top + hN * (j + 0.5));
  return { yN, yQ: top + nLineas * hN + gap + hQ / 2 };
}

/** Pone nombre y cantidad dentro del círculo. `size` es el diámetro en píxeles. */
export function ajustarTextoAro(nombre: string, cantidad: string, size: number, conNombre = true): TextoAro {
  const fsMin = Math.max(6, (PX_MIN * 140) / Math.max(40, size));
  const fsMax = conNombre ? 17 : 22;
  const nom = nombre.trim();
  const sinNombre = !conNombre || !nom;

  // Cantidad sola (sin nombre): la más grande que quepa.
  if (sinNombre) {
    let fs = fsMax;
    while (fs > 5 && !cabeEn(cantidad, fs, CENTRO)) fs -= 0.5;
    return { nombre: [], fsNombre: 0, yNombre: [], cantidad, fsCantidad: fs, yCantidad: CENTRO, recortado: false };
  }

  // Primero se achica la letra antes que partir una palabra a la mitad. La
  // cantidad también puede ir más chica que el nombre para que todo quepa.
  for (const partirPalabras of [false, true]) {
    for (let fsN = fsMax; fsN >= fsMin - 1e-9; fsN -= 0.5) {
      for (const n of [1, 2]) {
        for (let fsQ = Math.min(fsN, 16); fsQ >= Math.max(5, fsN * 0.55); fsQ -= 0.5) {
          const p = posiciones(n, fsN, fsQ);
          if (!cabeEn(cantidad, fsQ, p.yQ)) continue;
          const lineas = partirEnLineas(nom, n, fsN, p.yN, partirPalabras);
          if (!lineas) continue;
          return { nombre: lineas, fsNombre: fsN, yNombre: p.yN, cantidad, fsCantidad: fsQ, yCantidad: p.yQ, recortado: false };
        }
      }
    }
  }

  // Último recurso: dos líneas al tamaño mínimo y «…» donde ya no cabe.
  const fsN = fsMin;
  let fsQ = Math.min(fsN, 16);
  const nLineas = 2;
  let p = posiciones(nLineas, fsN, fsQ);
  while (fsQ > 5 && !cabeEn(cantidad, fsQ, p.yQ)) {
    fsQ -= 0.5;
    p = posiciones(nLineas, fsN, fsQ);
  }
  const palabras = nom.split(/\s+/).filter(Boolean);
  const lineas: string[] = [];
  let resto = palabras.join(" ");
  for (let j = 0; j < nLineas && resto; j++) {
    let k = resto.length;
    while (k > 0 && !cabeEn(j === nLineas - 1 && k < resto.length ? `${resto.slice(0, k).trimEnd()}…` : resto.slice(0, k), fsN, p.yN[j])) k -= 1;
    if (k <= 0) break;
    let corte = resto.slice(0, k);
    if (k < resto.length) {
      // Corta en espacio si hay uno razonable en esa línea.
      const sp = corte.lastIndexOf(" ");
      if (sp > 0 && j < nLineas - 1) corte = corte.slice(0, sp);
    }
    const quedaMas = resto.length > corte.length && resto.slice(corte.length).trim().length > 0;
    if (j === nLineas - 1 && quedaMas) {
      lineas.push(`${corte.trimEnd()}…`);
      resto = "";
    } else {
      lineas.push(corte.trimEnd());
      resto = resto.slice(corte.length).trimStart();
    }
  }
  return {
    nombre: lineas,
    fsNombre: fsN,
    yNombre: p.yN.slice(0, lineas.length),
    cantidad,
    fsCantidad: fsQ,
    yCantidad: p.yQ,
    recortado: lineas.some((l) => l.endsWith("…")),
  };
}

// ─── Texto del frasco (cabe en el ancho, no en un círculo) ─────────────────
// Misma idea que el aro: se mide con `anchoTexto`, se parte en hasta 2 líneas
// por palabras, se achica la letra y «…» es el último recurso.

export type TextoFrasco = {
  nombre: string[];
  fsNombre: number;
  cantidad: string;
  fsCantidad: number;
  recortado: boolean;
};

function cabeAncho(texto: string, fs: number, ancho: number): boolean {
  return anchoTexto(texto, fs) <= ancho + 1e-6;
}

/** Parte `texto` en `n` líneas que quepan en `ancho`. null si no se puede. */
function partirPorAncho(texto: string, n: number, fs: number, ancho: number, partirPalabras: boolean): string[] | null {
  const palabras = texto.split(/\s+/).filter(Boolean);
  const lineas: string[] = [];
  let i = 0;
  for (let j = 0; j < n && i < palabras.length; j++) {
    let linea = "";
    while (i < palabras.length) {
      const cand = linea ? `${linea} ${palabras[i]}` : palabras[i];
      if (cabeAncho(cand, fs, ancho)) {
        linea = cand;
        i += 1;
        continue;
      }
      if (!linea) {
        if (!partirPalabras) return null;
        let k = palabras[i].length;
        while (k > 1 && !cabeAncho(palabras[i].slice(0, k), fs, ancho)) k -= 1;
        if (j === n - 1 && k < palabras[i].length) return null;
        linea = palabras[i].slice(0, k);
        palabras[i] = palabras[i].slice(k);
        if (!palabras[i]) i += 1;
      }
      break;
    }
    if (!linea) return null;
    lineas.push(linea);
  }
  return i >= palabras.length ? lineas : null;
}

function fsQueCabe(texto: string, ancho: number, fsMax: number, fsMin: number): number {
  let fs = fsMax;
  while (fs > fsMin && !cabeAncho(texto, fs, ancho)) fs -= 0.5;
  return fs;
}

/** Nombre y cantidad dentro del ancho del frasco (px). */
export function ajustarTextoFrasco(nombre: string, cantidad: string, ancho: number): TextoFrasco {
  const w = Math.max(24, ancho);
  const fsMax = 14;
  const fsMin = 7;
  const nom = nombre.trim();
  const cant = cantidad.trim();
  const fsCantidad = fsQueCabe(cant, w, 12, 5);

  if (!nom) {
    return { nombre: [], fsNombre: 0, cantidad: cant, fsCantidad, recortado: false };
  }

  for (const partirPalabras of [false, true]) {
    for (let fsN = fsMax; fsN >= fsMin - 1e-9; fsN -= 0.5) {
      for (const n of [1, 2]) {
        const lineas = partirPorAncho(nom, n, fsN, w, partirPalabras);
        if (!lineas) continue;
        return { nombre: lineas, fsNombre: fsN, cantidad: cant, fsCantidad: Math.min(fsN, fsCantidad), recortado: false };
      }
    }
  }

  const fsN = fsMin;
  const nLineas = 2;
  const palabras = nom.split(/\s+/).filter(Boolean);
  const lineas: string[] = [];
  let resto = palabras.join(" ");
  for (let j = 0; j < nLineas && resto; j++) {
    let k = resto.length;
    while (
      k > 0 &&
      !cabeAncho(
        j === nLineas - 1 && k < resto.length ? `${resto.slice(0, k).trimEnd()}…` : resto.slice(0, k),
        fsN,
        w,
      )
    ) {
      k -= 1;
    }
    if (k <= 0) break;
    let corte = resto.slice(0, k);
    if (k < resto.length) {
      const sp = corte.lastIndexOf(" ");
      if (sp > 0 && j < nLineas - 1) corte = corte.slice(0, sp);
    }
    const quedaMas = resto.length > corte.length && resto.slice(corte.length).trim().length > 0;
    if (j === nLineas - 1 && quedaMas) {
      lineas.push(`${corte.trimEnd()}…`);
      resto = "";
    } else {
      lineas.push(corte.trimEnd());
      resto = resto.slice(corte.length).trimStart();
    }
  }
  return {
    nombre: lineas,
    fsNombre: fsN,
    cantidad: cant,
    fsCantidad: Math.min(fsN, fsCantidad),
    recortado: lineas.some((l) => l.endsWith("…")),
  };
}
