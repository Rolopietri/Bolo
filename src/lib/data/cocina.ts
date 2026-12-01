"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { fechaCivilCaracas, getTasaJornadaPorFecha, jornadaHoy } from "@/lib/data/jornada-cocina";
import { normalizarNombreCatalogo } from "@/lib/text";
import { evaluarEliminar, nombresRecetasUnicos, type UsoInsumo } from "@/lib/insumo-eliminar";
import { esColumnaAusente, esFuncionAusente, filaCompra } from "@/lib/iva-compra";
import type {
  Proveedor,
  Insumo,
  Compra,
  TasaBcv,
  ModalidadPago,
} from "@/lib/types";

// ─── PROVEEDORES ─────────────────────────────────────────────────

type ProveedorRow = {
  id: string;
  nombre: string;
  contacto_nombre: string | null;
  contacto_telefono: string | null;
  contacto_email: string | null;
  acepta_bs_bcv_dolar: boolean;
  acepta_bs_bcv_euro: boolean;
  acepta_bs_paralela: boolean;
  acepta_usd_efectivo: boolean;
  acepta_usd_divisa: boolean;
  notas: string | null;
  activo: boolean;
  /** Solo existe tras usabolo1.0.sql. */
  rif?: string | null;
  /** Solo existe tras cocina-proveedor-zona.sql. */
  zona?: string | null;
};

function rowToProveedor(r: ProveedorRow): Proveedor {
  return {
    id: r.id,
    nombre: r.nombre,
    contactoNombre: r.contacto_nombre ?? undefined,
    contactoTelefono: r.contacto_telefono ?? undefined,
    contactoEmail: r.contacto_email ?? undefined,
    aceptaBsBcvDolar: r.acepta_bs_bcv_dolar,
    aceptaBsBcvEuro: r.acepta_bs_bcv_euro,
    aceptaBsParalela: r.acepta_bs_paralela,
    aceptaUsdEfectivo: r.acepta_usd_efectivo,
    aceptaUsdDivisa: r.acepta_usd_divisa,
    notas: r.notas ?? undefined,
    activo: r.activo,
    rif: r.rif ?? undefined,
    zona: r.zona ?? undefined,
  };
}

export type ProveedorInput = Omit<Proveedor, "id">;

/** RIF / C.I. y zona, solo si traen algo (el RIF en mayúsculas). */
function camposOpcionalesProveedor(
  input: Partial<ProveedorInput>,
): Record<string, string> {
  const out: Record<string, string> = {};
  const rif = input.rif?.trim().toUpperCase();
  const zona = input.zona?.trim();
  if (rif) out.rif = rif;
  if (zona) out.zona = zona;
  return out;
}

/** Traduce los fallos conocidos al guardar un proveedor a un mensaje claro. */
function errorProveedor(error: { code?: string; message?: string }): unknown {
  const m = error.message ?? "";
  if (error.code === "23505" && /rif/i.test(m))
    return new Error("Ya tienes un proveedor con ese RIF / C.I.");
  return error;
}

export async function listProveedores(): Promise<Proveedor[]> {
  const sb = createSupabaseBrowserClient();
  const { data, error } = await sb
    .from("proveedores")
    .select("*")
    .order("nombre");
  if (error) throw error;
  return (data as ProveedorRow[]).map(rowToProveedor);
}

export async function createProveedor(
  input: ProveedorInput,
): Promise<Proveedor> {
  const sb = createSupabaseBrowserClient();
  const { data, error } = await sb
    .from("proveedores")
    .insert({
      nombre: input.nombre,
      contacto_nombre: input.contactoNombre ?? null,
      contacto_telefono: input.contactoTelefono ?? null,
      contacto_email: input.contactoEmail ?? null,
      acepta_bs_bcv_dolar: input.aceptaBsBcvDolar,
      acepta_bs_bcv_euro: input.aceptaBsBcvEuro,
      acepta_bs_paralela: input.aceptaBsParalela,
      acepta_usd_efectivo: input.aceptaUsdEfectivo,
      acepta_usd_divisa: input.aceptaUsdDivisa,
      notas: input.notas ?? null,
      activo: input.activo,
      // Opcionales: solo viajan si se llenaron.
      ...camposOpcionalesProveedor(input),
    })
    .select("*")
    .single();
  if (error) throw errorProveedor(error);
  return rowToProveedor(data as ProveedorRow);
}

export async function updateProveedor(
  id: string,
  patch: Partial<ProveedorInput>,
): Promise<Proveedor> {
  const sb = createSupabaseBrowserClient();
  const db: Record<string, unknown> = {};
  if (patch.nombre !== undefined) db.nombre = patch.nombre;
  if (patch.contactoNombre !== undefined)
    db.contacto_nombre = patch.contactoNombre ?? null;
  if (patch.contactoTelefono !== undefined)
    db.contacto_telefono = patch.contactoTelefono ?? null;
  if (patch.contactoEmail !== undefined)
    db.contacto_email = patch.contactoEmail ?? null;
  if (patch.aceptaBsBcvDolar !== undefined)
    db.acepta_bs_bcv_dolar = patch.aceptaBsBcvDolar;
  if (patch.aceptaBsBcvEuro !== undefined)
    db.acepta_bs_bcv_euro = patch.aceptaBsBcvEuro;
  if (patch.aceptaBsParalela !== undefined)
    db.acepta_bs_paralela = patch.aceptaBsParalela;
  if (patch.aceptaUsdEfectivo !== undefined)
    db.acepta_usd_efectivo = patch.aceptaUsdEfectivo;
  if (patch.aceptaUsdDivisa !== undefined)
    db.acepta_usd_divisa = patch.aceptaUsdDivisa;
  if (patch.notas !== undefined) db.notas = patch.notas ?? null;
  if (patch.activo !== undefined) db.activo = patch.activo;
  // RIF y zona: "" los borra.
  if (patch.rif !== undefined) db.rif = patch.rif.trim().toUpperCase() || null;
  if (patch.zona !== undefined) db.zona = patch.zona.trim() || null;

  const { data, error } = await sb
    .from("proveedores")
    .update(db)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw errorProveedor(error);
  return rowToProveedor(data as ProveedorRow);
}

export async function deleteProveedor(id: string): Promise<void> {
  const sb = createSupabaseBrowserClient();
  const { error } = await sb.from("proveedores").delete().eq("id", id);
  if (error) throw error;
}

// ─── INSUMOS ─────────────────────────────────────────────────────

type InsumoRow = {
  id: string;
  nombre: string;
  categoria: string;
  categoria_compra: string | null;
  unidad_compra: string;
  cantidad_por_compra: number | string;
  unidad_base: string;
  precio_compra_usd: number | string | null;
  precio_base_usd: number | string | null;
  precio_actualizado: string | null;
  stock_actual: number | string;
  se_procesa: boolean | null;
  se_usa_por_lotes: boolean | null;
  stock_procesado: number | string | null;
  stock_comprometido: number | string | null;
  stock_minimo: number | string | null;
  merma_coccion_porc: number | string | null;
  horizonte_dias: number | string | null;
  proveedor_id: string | null;
  ultima_fecha: string | null;
  ultima_cantidad: number | string | null;
  ultima_precio_usd: number | string | null;
  ultima_precio_bs: number | string | null;
  penultima_fecha: string | null;
  penultima_cantidad: number | string | null;
  penultima_precio_usd: number | string | null;
  penultima_precio_bs: number | string | null;
  notas: string | null;
  activo: boolean;
};

function rowToInsumo(r: InsumoRow): Insumo {
  return {
    id: r.id,
    nombre: r.nombre,
    categoria: r.categoria,
    categoriaCompra: r.categoria_compra ?? undefined,
    unidadCompra: r.unidad_compra,
    cantidadPorCompra: Number(r.cantidad_por_compra),
    unidadBase: r.unidad_base,
    precioCompraUsd:
      r.precio_compra_usd === null ? null : Number(r.precio_compra_usd),
    precioBaseUsd:
      r.precio_base_usd === null ? null : Number(r.precio_base_usd),
    precioActualizado: r.precio_actualizado ?? undefined,
    // Mapeo de las 3 capas de stock. La columna DB se llama `stock_actual`
    // por compatibilidad (no rompemos triggers existentes) pero en código
    // se llama stockTotal. stock_comprometido es columna nueva.
    stockTotal: Number(r.stock_actual),
    seProcesa: !!r.se_procesa,
    seUsaPorLotes: !!r.se_usa_por_lotes,
    stockProcesado:
      r.stock_procesado === null || r.stock_procesado === undefined
        ? 0
        : Number(r.stock_procesado),
    stockComprometido:
      r.stock_comprometido === null || r.stock_comprometido === undefined
        ? 0
        : Number(r.stock_comprometido),
    stockMinimo: r.stock_minimo === null ? null : Number(r.stock_minimo),
    mermaCoccionPorc:
      r.merma_coccion_porc === null || r.merma_coccion_porc === undefined
        ? null
        : Number(r.merma_coccion_porc),
    horizonteDias:
      r.horizonte_dias === null || r.horizonte_dias === undefined
        ? null
        : Number(r.horizonte_dias),
    proveedorId: r.proveedor_id ?? undefined,
    ultimaFecha: r.ultima_fecha ?? undefined,
    ultimaCantidad:
      r.ultima_cantidad === null ? undefined : Number(r.ultima_cantidad),
    ultimaPrecioUsd:
      r.ultima_precio_usd === null ? undefined : Number(r.ultima_precio_usd),
    ultimaPrecioBs:
      r.ultima_precio_bs === null ? undefined : Number(r.ultima_precio_bs),
    penultimaFecha: r.penultima_fecha ?? undefined,
    penultimaCantidad:
      r.penultima_cantidad === null ? undefined : Number(r.penultima_cantidad),
    penultimaPrecioUsd:
      r.penultima_precio_usd === null
        ? undefined
        : Number(r.penultima_precio_usd),
    penultimaPrecioBs:
      r.penultima_precio_bs === null
        ? undefined
        : Number(r.penultima_precio_bs),
    notas: r.notas ?? undefined,
    activo: r.activo,
  };
}

export type InsumoInput = Omit<
  Insumo,
  | "id"
  // stockProcesado NO se edita desde el form del insumo: lo mueve el evento de
  // procesamiento (registrarProcesamiento). Al crear, la DB lo deja en 0.
  | "stockProcesado"
  | "precioActualizado"
  | "ultimaFecha"
  | "ultimaCantidad"
  | "ultimaPrecioUsd"
  | "ultimaPrecioBs"
  | "penultimaFecha"
  | "penultimaCantidad"
  | "penultimaPrecioUsd"
  | "penultimaPrecioBs"
>;

export async function listInsumos(): Promise<Insumo[]> {
  const sb = createSupabaseBrowserClient();
  const { data, error } = await sb
    .from("insumos")
    .select("*")
    .order("categoria")
    .order("nombre");
  if (error) throw error;
  return (data as InsumoRow[]).map(rowToInsumo);
}

export async function createInsumo(input: InsumoInput): Promise<Insumo> {
  const sb = createSupabaseBrowserClient();
  const { data, error } = await sb
    .from("insumos")
    .insert({
      nombre: normalizarNombreCatalogo(input.nombre),
      categoria: input.categoria,
      categoria_compra: input.categoriaCompra ?? null,
      unidad_compra: input.unidadCompra,
      cantidad_por_compra: input.cantidadPorCompra,
      unidad_base: input.unidadBase,
      precio_compra_usd: input.precioCompraUsd,
      precio_base_usd: input.precioBaseUsd,
      stock_actual: input.stockTotal,
      se_procesa: input.seProcesa ?? false,
      stock_comprometido: input.stockComprometido ?? 0,
      stock_minimo: input.stockMinimo,
      merma_coccion_porc: input.mermaCoccionPorc ?? null,
      horizonte_dias: input.horizonteDias ?? null,
      proveedor_id: input.proveedorId ?? null,
      notas: input.notas ?? null,
      activo: input.activo,
    })
    .select("*")
    .single();
  if (error) throw error;
  return rowToInsumo(data as InsumoRow);
}

export async function updateInsumo(
  id: string,
  patch: Partial<InsumoInput>,
): Promise<Insumo> {
  const sb = createSupabaseBrowserClient();
  const db: Record<string, unknown> = {};
  if (patch.nombre !== undefined)
    db.nombre = normalizarNombreCatalogo(patch.nombre);
  if (patch.categoria !== undefined) db.categoria = patch.categoria;
  if (patch.categoriaCompra !== undefined)
    db.categoria_compra = patch.categoriaCompra ?? null;
  if (patch.unidadCompra !== undefined) db.unidad_compra = patch.unidadCompra;
  if (patch.cantidadPorCompra !== undefined)
    db.cantidad_por_compra = patch.cantidadPorCompra;
  if (patch.unidadBase !== undefined) db.unidad_base = patch.unidadBase;
  if (patch.precioCompraUsd !== undefined) {
    db.precio_compra_usd = patch.precioCompraUsd;
    // Recalcular precio_base si cambia precio_compra
    if (patch.cantidadPorCompra !== undefined && patch.cantidadPorCompra > 0) {
      db.precio_base_usd =
        (patch.precioCompraUsd ?? 0) / patch.cantidadPorCompra;
    }
  }
  if (patch.precioBaseUsd !== undefined) db.precio_base_usd = patch.precioBaseUsd;
  if (patch.stockTotal !== undefined) db.stock_actual = patch.stockTotal;
  if (patch.seProcesa !== undefined) db.se_procesa = patch.seProcesa;
  if (patch.stockComprometido !== undefined)
    db.stock_comprometido = patch.stockComprometido;
  if (patch.stockMinimo !== undefined) db.stock_minimo = patch.stockMinimo;
  if (patch.mermaCoccionPorc !== undefined)
    db.merma_coccion_porc = patch.mermaCoccionPorc ?? null;
  if (patch.horizonteDias !== undefined)
    db.horizonte_dias = patch.horizonteDias ?? null;
  if (patch.proveedorId !== undefined)
    db.proveedor_id = patch.proveedorId ?? null;
  if (patch.notas !== undefined) db.notas = patch.notas ?? null;
  if (patch.activo !== undefined) db.activo = patch.activo;

  const { data, error } = await sb
    .from("insumos")
    .update(db)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return rowToInsumo(data as InsumoRow);
}

/** Borra el insumo de verdad. Solo para uno SIN historial: antes, `usoInsumo`
 *  + `evaluarEliminar`. Aquí se vuelve a comprobar y, si apareció uso, no borra
 *  (las FKs de compras, procesamientos y movimientos borrarían en cascada). */
export async function deleteInsumo(id: string): Promise<void> {
  const decision = evaluarEliminar(await usoInsumo(id).catch(() => null));
  if (decision.estado !== "libre") {
    throw new Error(
      decision.estado === "con_uso"
        ? "Este insumo tiene historial: desactívalo en lugar de borrarlo."
        : "No pude comprobar si el insumo tiene historial; no lo borré.",
    );
  }
  const sb = createSupabaseBrowserClient();
  const { error } = await sb.from("insumos").delete().eq("id", id);
  if (error) throw error;
}

/** Cuenta dónde se usa un insumo (solo lectura). Lanza si alguna consulta falla. */
export async function usoInsumo(id: string): Promise<UsoInsumo> {
  const sb = createSupabaseBrowserClient();
  const cuenta = async (tabla: string, filtro?: string): Promise<number> => {
    let q = sb.from(tabla).select("*", { count: "exact", head: true });
    q = filtro ? q.or(filtro) : q.eq("insumo_id", id);
    const { count, error } = await q;
    if (error) throw error;
    return count ?? 0;
  };
  const lineas = sb.from("receta_ingredientes").select("receta_id").eq("insumo_id", id);
  const [
    lin, compras, procesamientos, abiertos, movimientos, ventas, planes,
    prov, equiv, avisos, saldos, pos,
  ] = await Promise.all([
    lineas,
    cuenta("compras"),
    cuenta("procesamientos"),
    cuenta("procesamientos_abiertos"),
    cuenta("stock_movimientos"),
    cuenta("ventas", `insumo_id.eq.${id},swap_from_insumo_id.eq.${id},swap_to_insumo_id.eq.${id}`),
    cuenta("cocina_plan_compromisos"),
    cuenta("insumo_proveedores"),
    cuenta("factura_equivalencias"),
    cuenta("avisos_inventario"),
    cuenta("cocina_jornada_saldos"),
    cuenta("pos_clasificacion", `insumo_id.eq.${id},swap_from_insumo_id.eq.${id},swap_to_insumo_id.eq.${id}`),
  ]);
  if (lin.error) throw lin.error;
  const ids = [...new Set((lin.data ?? []).map((r: { receta_id: string }) => r.receta_id))];
  let nombres: string[] = [];
  if (ids.length > 0) {
    const { data, error } = await sb.from("recetas").select("nombre").in("id", ids);
    if (error) throw error;
    nombres = nombresRecetasUnicos((data ?? []).map((r: { nombre: string }) => r.nombre));
  }
  return {
    recetas: nombres,
    compras,
    procesamientos: procesamientos + abiertos,
    movimientos,
    ventas,
    planes,
    vinculos: prov + equiv + avisos + saldos + pos,
  };
}

/** Refresca el precio de un insumo al precio de hoy SIN registrar una compra.
 *  Recalcula el precio por unidad base y estampa `precio_actualizado` con la
 *  fecha civil de hoy (America/Caracas), no la de la jornada: la frescura se
 *  cuenta en días de calendario. Pensado para cuando conoces el precio de
 *  mercado actual pero no compraste todavía. */
/** Cambia SOLO la categoría de un insumo (para clasificar ítems de reventa
 *  desde Análisis de ventas). No toca precio ni lo demás. */
export async function setInsumoCategoria(
  id: string,
  categoria: string | null,
): Promise<void> {
  const sb = createSupabaseBrowserClient();
  const { error } = await sb.from("insumos").update({ categoria }).eq("id", id);
  if (error) throw error;
}

/** Cambia SOLO la categoría de COMPRA de un insumo (para clasificar desde
 *  Análisis de Compras). Es un campo aparte de `categoria` (que usa Ventas). */
export async function setInsumoCategoriaCompra(
  id: string,
  categoria: string | null,
): Promise<void> {
  const sb = createSupabaseBrowserClient();
  const { error } = await sb
    .from("insumos")
    .update({ categoria_compra: categoria })
    .eq("id", id);
  if (error) throw error;
}

export async function actualizarPrecioInsumo(
  id: string,
  precioCompraUsd: number,
  cantidadPorCompra: number,
): Promise<Insumo> {
  const sb = createSupabaseBrowserClient();
  const hoy = fechaCivilCaracas();
  const precioBase =
    cantidadPorCompra > 0
      ? precioCompraUsd / cantidadPorCompra
      : precioCompraUsd;
  const { data, error } = await sb
    .from("insumos")
    .update({
      precio_compra_usd: precioCompraUsd,
      precio_base_usd: precioBase,
      precio_actualizado: hoy,
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return rowToInsumo(data as InsumoRow);
}

// ─── COMPRAS ─────────────────────────────────────────────────────

type CompraRow = {
  id: string;
  insumo_id: string;
  proveedor_id: string | null;
  fecha: string;
  fecha_documento?: string | null;
  cantidad: number | string;
  precio_total_usd: number | string;
  precio_total_bs: number | string | null;
  tasa_bcv_usada: number | string | null;
  modalidad_pago: string | null;
  notas: string | null;
  numero_factura: string | null;
  flete_usd: number | string | null;
  pagada: boolean | null;
  fecha_pago: string | null;
  cantidad_por_compra_snap?: number | string | null;
  base_usd?: number | string | null;
  iva_usd?: number | string | null;
  exento_usd?: number | string | null;
  costo_usd?: number | string | null;
};

function rowToCompra(r: CompraRow): Compra {
  return {
    id: r.id,
    insumoId: r.insumo_id,
    proveedorId: r.proveedor_id ?? undefined,
    fecha: r.fecha,
    fechaDocumento: r.fecha_documento ?? null,
    cantidad: Number(r.cantidad),
    precioTotalUsd: Number(r.precio_total_usd),
    precioTotalBs: r.precio_total_bs === null ? undefined : Number(r.precio_total_bs),
    tasaBcvUsada:
      r.tasa_bcv_usada === null ? undefined : Number(r.tasa_bcv_usada),
    modalidadPago: (r.modalidad_pago as ModalidadPago) ?? undefined,
    notas: r.notas ?? undefined,
    numeroFactura: r.numero_factura ?? undefined,
    fleteUsd: r.flete_usd === null ? undefined : Number(r.flete_usd),
    baseUsd: r.base_usd == null ? undefined : Number(r.base_usd),
    ivaUsd: r.iva_usd == null ? undefined : Number(r.iva_usd),
    exentoUsd: r.exento_usd == null ? undefined : Number(r.exento_usd),
    costoUsd: r.costo_usd == null ? undefined : Number(r.costo_usd),
    pagada: r.pagada ?? true,
    fechaPago: r.fecha_pago,
    cantidadPorCompraSnap:
      r.cantidad_por_compra_snap == null ? undefined : Number(r.cantidad_por_compra_snap),
  };
}

export type CompraInput = Omit<Compra, "id">;

export async function listCompras(insumoId?: string): Promise<Compra[]> {
  const sb = createSupabaseBrowserClient();
  let q = sb.from("compras").select("*").order("fecha", { ascending: false });
  if (insumoId) q = q.eq("insumo_id", insumoId);
  const { data, error } = await q;
  if (error) throw error;
  return (data as CompraRow[]).map(rowToCompra);
}

/** Compras dentro de un rango de fechas [desde, hasta] (inclusive). Pagina para
 *  esquivar el tope de 1000 filas de Supabase (igual que las ventas). */
export async function listComprasRango(desde: string, hasta: string): Promise<Compra[]> {
  const sb = createSupabaseBrowserClient();
  const PAGE = 1000;
  const out: Compra[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("compras")
      .select("*")
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("fecha", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data as CompraRow[]) ?? [];
    out.push(...rows.map(rowToCompra));
    if (rows.length < PAGE) break;
  }
  return out;
}

/** Compras PAGADAS que cuentan como egreso del mes [desde, hasta] por CAJA REAL:
 *  su fecha efectiva es la de PAGO (fecha_pago). Las que no tienen fecha_pago
 *  (datos viejos) cuentan por su fecha de compra, para no perderlas. Así cada
 *  compra cuenta en un solo mes: el de su pago. Pagina el tope de 1000. */
export async function listComprasEgresoMes(desde: string, hasta: string): Promise<Compra[]> {
  const sb = createSupabaseBrowserClient();
  // Dos consultas simples (más robustas que un .or anidado):
  //  1) pagadas con fecha_pago dentro del mes (cuentan por fecha de pago).
  //  2) pagadas SIN fecha_pago (dato viejo) con fecha de compra dentro del mes.
  const [porPago, sinPago] = await Promise.all([
    sb.from("compras").select("*").eq("pagada", true).gte("fecha_pago", desde).lte("fecha_pago", hasta),
    sb.from("compras").select("*").eq("pagada", true).is("fecha_pago", null).gte("fecha", desde).lte("fecha", hasta),
  ]);
  if (porPago.error) throw porPago.error;
  const seen = new Set<string>();
  const out: Compra[] = [];
  for (const r of [...(porPago.data ?? []), ...(sinPago.error ? [] : sinPago.data ?? [])] as CompraRow[]) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(rowToCompra(r));
  }
  return out;
}

/** Compras pendientes de pago (pagada=false), sin filtro de fecha — son deudas
 *  vigentes. Ordenadas de más antigua a más nueva. Pagina el tope de 1000. */
export async function listComprasPendientes(): Promise<Compra[]> {
  const sb = createSupabaseBrowserClient();
  const PAGE = 1000;
  const out: Compra[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("compras")
      .select("*")
      .eq("pagada", false)
      .order("fecha", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data as CompraRow[]) ?? [];
    out.push(...rows.map(rowToCompra));
    if (rows.length < PAGE) break;
  }
  return out;
}

export async function createCompra(input: CompraInput): Promise<Compra> {
  const [creada] = await insertarCompras([input]);
  return creada;
}

/** Registra TODAS las líneas de una factura en un solo insert: o entran todas o
 *  ninguna (no queda una factura a medias). Cada fila dispara los mismos triggers
 *  de stock y precio que una compra hecha a mano. */
export async function createComprasLote(inputs: CompraInput[]): Promise<Compra[]> {
  if (inputs.length === 0) return [];
  return insertarCompras(inputs);
}

/** Inserta una o varias compras. Si las columnas del desglose todavía no
 *  existen, reintenta sin ellas: la compra entra igual (el costo queda en
 *  precio_total_usd, como antes del ajuste de IVA). */
async function insertarCompras(inputs: CompraInput[]): Promise<Compra[]> {
  const sb = createSupabaseBrowserClient();
  const con = inputs.map((input) => filaCompra(input, true));
  let res = await sb.from("compras").insert(con).select("*");
  if (res.error && esColumnaAusente(res.error)) {
    res = await sb.from("compras").insert(inputs.map((input) => filaCompra(input, false))).select("*");
  }
  if (res.error && esColumnaAusente(res.error)) {
    const sinDoc = inputs.map((input) => {
      const f = filaCompra(input, false);
      delete f.fecha_documento;
      return f;
    });
    res = await sb.from("compras").insert(sinDoc).select("*");
  }
  if (res.error) throw res.error;
  return ((res.data ?? []) as CompraRow[]).map(rowToCompra);
}

/**
 * Edita una compra. En la base, `reemplazar_compra` actualiza el mismo renglón
 * y mueve el stock por la diferencia (no borra para volver a insertar).
 * Sin esa función (SQL aún no corrido), se inserta primero y se borra después,
 * y si el borrado falla se deshace el insert. Nunca se borra antes de saber
 * que la nueva entró.
 */
export async function updateCompra(
  id: string,
  input: CompraInput,
): Promise<Compra> {
  const sb = createSupabaseBrowserClient();
  const { data, error } = await sb.rpc("reemplazar_compra", {
    p_id: id,
    p_insumo_id: input.insumoId,
    p_proveedor_id: input.proveedorId ?? null,
    p_fecha: input.fecha,
    p_cantidad: input.cantidad,
    p_precio_total_usd: input.precioTotalUsd,
    p_precio_total_bs: input.precioTotalBs ?? null,
    p_tasa_bcv_usada: input.tasaBcvUsada ?? null,
    p_modalidad_pago: input.modalidadPago ?? null,
    p_notas: input.notas ?? null,
    p_numero_factura: input.numeroFactura ?? null,
    p_flete_usd: input.fleteUsd ?? null,
    p_pagada: input.pagada ?? true,
    p_fecha_pago:
      input.pagada === false
        ? null
        : input.fechaPago !== undefined
          ? input.fechaPago
          : input.fecha,
    p_base_usd: input.baseUsd ?? null,
    p_iva_usd: input.ivaUsd ?? null,
    p_exento_usd: input.exentoUsd ?? null,
    p_costo_usd: input.costoUsd ?? null,
  });
  if (!error && data) {
    const row = data as CompraRow;
    const doc = input.fechaDocumento ?? null;
    if (doc !== (row.fecha_documento ?? null)) {
      const upd = await sb
        .from("compras")
        .update({ fecha_documento: doc })
        .eq("id", id)
        .select("*")
        .maybeSingle();
      if (!upd.error && upd.data) return rowToCompra(upd.data as CompraRow);
      return rowToCompra({ ...row, fecha_documento: doc });
    }
    return rowToCompra(row);
  }
  if (error && (esFuncionAusente(error) || esColumnaAusente(error))) {
    const nueva = await createCompra(input);
    const borrado = await sb.from("compras").delete().eq("id", id);
    if (borrado.error) {
      await sb.from("compras").delete().eq("id", nueva.id);
      throw borrado.error;
    }
    return nueva;
  }
  if (error) throw error;
  throw new Error("No se pudo editar la compra");
}

/** Marca una compra como pagada / por pagar (no toca stock ni precio). Al pagar
 *  guarda la fecha de pago; al volver a "por pagar" la limpia. */
export async function marcarCompraPagada(
  id: string,
  pagada: boolean,
  fechaPago?: string,
): Promise<void> {
  const sb = createSupabaseBrowserClient();
  const { error } = await sb
    .from("compras")
    .update({ pagada, fecha_pago: pagada ? (fechaPago ?? (await jornadaHoy())) : null })
    .eq("id", id);
  if (error) throw error;
}

/** Marca como pagada / por pagar TODAS las líneas de una misma factura (mismo
 *  número de factura + proveedor). Una factura se paga completa, no línea por
 *  línea. Devuelve los ids afectados para actualizar el estado local. */
export async function marcarFacturaPagada(
  numeroFactura: string,
  proveedorId: string | null,
  pagada: boolean,
  fechaPago?: string,
): Promise<string[]> {
  const sb = createSupabaseBrowserClient();
  let q = sb
    .from("compras")
    .update({ pagada, fecha_pago: pagada ? (fechaPago ?? (await jornadaHoy())) : null })
    .eq("numero_factura", numeroFactura);
  q = proveedorId ? q.eq("proveedor_id", proveedorId) : q.is("proveedor_id", null);
  const { data, error } = await q.select("id");
  if (error) throw error;
  return (data ?? []).map((r) => (r as { id: string }).id);
}

export async function deleteCompra(id: string): Promise<void> {
  const sb = createSupabaseBrowserClient();
  const { error } = await sb.from("compras").delete().eq("id", id);
  if (error) throw error;
}

/** Asigna (o quita, con null) el proveedor de una compra. Solo toca ese campo;
 *  no afecta stock ni precio. Útil para completar compras sin proveedor. */
export async function setCompraProveedor(id: string, proveedorId: string | null): Promise<void> {
  const sb = createSupabaseBrowserClient();
  const { error } = await sb.from("compras").update({ proveedor_id: proveedorId }).eq("id", id);
  if (error) throw error;
}

// ─── TASA BCV ────────────────────────────────────────────────────

type TasaRow = {
  fecha: string;
  usd_bs: number | string;
  eur_bs: number | string | null;
  paralela_bs: number | string | null;
  fuente: string | null;
};

/** Tasas BCV (usd_bs, eur_bs) por fecha dentro de un rango — para convertir
 *  cada registro con la tasa real de SU día. */
export async function listTasasBcvRango(desde: string, hasta: string): Promise<TasaBcv[]> {
  const sb = createSupabaseBrowserClient();
  const { data, error } = await sb
    .from("tasa_bcv")
    .select("fecha, usd_bs, eur_bs, paralela_bs, fuente")
    .gte("fecha", desde)
    .lte("fecha", hasta)
    .order("fecha", { ascending: true });
  if (error) return [];
  return (data as TasaRow[]).map((r) => ({
    fecha: r.fecha,
    usdBs: Number(r.usd_bs),
    eurBs: r.eur_bs === null ? undefined : Number(r.eur_bs),
    paralelaBs: r.paralela_bs === null ? undefined : Number(r.paralela_bs),
    fuente: r.fuente ?? "bcv",
  }));
}

/** Tasa BCV aplicable a una fecha: la más reciente con fecha ≤ la pedida (el BCV
 *  no publica fines de semana/feriados, así que se usa la última vigente). Si no
 *  hay ninguna anterior, cae a la más antigua disponible. null si no hay tasas. */
export async function getTasaBcvPorFecha(fecha: string): Promise<TasaBcv | null> {
  // Preferir la tasa de la jornada de esa fecha de negocio (fija). Si aún no
  // hay jornada, se cae a la tasa oficial del BCV de esa fecha civil.
  try {
    const j = await getTasaJornadaPorFecha(fecha);
    if (j?.valor && j.valor > 0) {
      return {
        fecha: String(j.tasaFecha ?? j.fecha ?? fecha).slice(0, 10),
        usdBs: j.valor,
        eurBs: j.tipo === "eur_bs" ? j.valor : undefined,
        fuente: j.tipo === "propia" ? "propia" : "jornada",
      };
    }
  } catch {
    /* sin migración o sin sesión: tasa oficial */
  }
  const sb = createSupabaseBrowserClient();
  const toTasa = (r: TasaRow): TasaBcv => ({
    fecha: r.fecha,
    usdBs: Number(r.usd_bs),
    eurBs: r.eur_bs === null ? undefined : Number(r.eur_bs),
    paralelaBs: r.paralela_bs === null ? undefined : Number(r.paralela_bs),
    fuente: r.fuente ?? "bcv",
  });
  const enOAntes = await sb
    .from("tasa_bcv").select("*").lte("fecha", fecha)
    .order("fecha", { ascending: false }).limit(1).maybeSingle();
  if (!enOAntes.error && enOAntes.data) return toTasa(enOAntes.data as TasaRow);
  // Sin tasa anterior (fecha muy vieja): usa la más antigua que exista.
  const masVieja = await sb
    .from("tasa_bcv").select("*")
    .order("fecha", { ascending: true }).limit(1).maybeSingle();
  if (!masVieja.error && masVieja.data) return toTasa(masVieja.data as TasaRow);
  return null;
}

export async function getTasaBcvActual(): Promise<TasaBcv | null> {
  const sb = createSupabaseBrowserClient();
  const { data, error } = await sb
    .from("tasa_bcv")
    .select("*")
    .order("fecha", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const r = data as TasaRow;
  return {
    fecha: r.fecha,
    usdBs: Number(r.usd_bs),
    eurBs: r.eur_bs === null ? undefined : Number(r.eur_bs),
    paralelaBs: r.paralela_bs === null ? undefined : Number(r.paralela_bs),
    fuente: r.fuente ?? "bcv",
  };
}

export async function upsertTasaBcvParalela(
  fecha: string,
  paralelaBs: number,
): Promise<void> {
  const sb = createSupabaseBrowserClient();
  const { data: existing } = await sb
    .from("tasa_bcv")
    .select("*")
    .eq("fecha", fecha)
    .maybeSingle();
  if (existing) {
    const { error } = await sb
      .from("tasa_bcv")
      .update({ paralela_bs: paralelaBs })
      .eq("fecha", fecha);
    if (error) throw error;
  } else {
    const { error } = await sb
      .from("tasa_bcv")
      .insert({ fecha, usd_bs: 0, paralela_bs: paralelaBs, fuente: "manual" });
    if (error) throw error;
  }
}

// ── Proveedores por insumo (BOLO-04) ───────────────────────────────
export type InsumoProveedor = {
  insumoId: string;
  proveedorId: string;
  /** Fecha (YYYY-MM-DD) de la última compra a ese proveedor, o null. */
  ultimaCompra: string | null;
};

/** Vínculos insumo ↔ proveedor. Si la tabla aún no existe en la base, devuelve
 *  una lista vacía (las pantallas usan entonces el historial de compras). */
export async function listInsumoProveedores(): Promise<InsumoProveedor[]> {
  try {
    const sb = createSupabaseBrowserClient();
    const { data, error } = await sb
      .from("insumo_proveedores")
      .select("insumo_id, proveedor_id, ultima_compra");
    if (error) return [];
    return ((data ?? []) as {
      insumo_id: string;
      proveedor_id: string;
      ultima_compra: string | null;
    }[]).map((r) => ({
      insumoId: r.insumo_id,
      proveedorId: r.proveedor_id,
      ultimaCompra: r.ultima_compra,
    }));
  } catch {
    return [];
  }
}
