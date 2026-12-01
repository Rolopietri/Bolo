"use client";

import { fmtPorc, limpiarDecimal, textoInputDecimal } from "@/lib/decimal";
import { fmtUsd } from "@/lib/moneda";
import { fechaCivilCaracas } from "@/lib/data/jornada-cocina";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { WarningIcon } from "@/components/icons";
import {
  calcRentabilidad,
  frescuraPrecio,
  precioConIva,
  precioSinIva,
  PRECIO_VIEJO_DIAS,
  categoriaRecetaLabel,
  type Receta,
  type Insumo,
  type CocinaConfig,
  type RentabilidadReceta,
} from "@/lib/types";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ErrorCarga } from "@/components/ErrorCarga";
import { listRecetas, calcularCostoReceta, setPrecioSugeridoUsd } from "@/lib/data/recetas";
import { listInsumos } from "@/lib/data/cocina";
import { getCocinaConfig, updateCocinaConfig } from "@/lib/data/cocinaConfig";
import { listConfigHistorial, type ConfigHistorialEntry } from "@/lib/data/cocinaConfigHistorial";
import { normalizarBusqueda } from "@/lib/text";
import { extractError } from "@/lib/data/error";
import { CosteoReceta } from "./_CosteoReceta";
import { Parametros } from "./_Parametros";
import {
  ESTADOS_COSTEO,
  ORDENES_COSTEO,
  contarEstados,
  ordenarCosteo,
  type EstadoCosteo,
  type OrdenCosteo,
} from "@/lib/costeo-lista";

const ESTADO: Record<RentabilidadReceta["semaforo"], { label: string; dot: string; texto: string; chip: string }> = {
  verde: { label: "Verde", dot: "bg-emerald-500", texto: "text-[#15803D]", chip: "bg-emerald-50 ring-emerald-200" },
  amarillo: { label: "Amarillo", dot: "bg-amber-500", texto: "text-[#A16207]", chip: "bg-amber-50 ring-amber-200" },
  rojo: { label: "Rojo", dot: "bg-red-500", texto: "text-terracotta", chip: "bg-red-50 ring-red-200" },
  sin_precio: { label: "Sin precio", dot: "bg-stone-400", texto: "text-cacao-mute", chip: "bg-stone-50 ring-stone-200" },
};

/**
 * Costeo: el costo de cada plato, su precio y cómo gana (antes «Costeo» y
 * «Rentabilidad» por separado). Arriba los conteos por color, que filtran;
 * una tarjeta de una línea por plato, de menor a mayor margen; un solo bloque
 * de parámetros plegado; y, si se llega desde una receta, su tarjeta arriba.
 */
export function CosteoClient({
  recetaFoco,
  foodCostFoco,
  estadoInicial,
}: {
  /** Receta que se abre lista para cambiar su precio (viene de su calculadora). */
  recetaFoco?: string;
  /** Food cost elegido en la calculadora; si falta, el objetivo. */
  foodCostFoco?: number | null;
  /** Filtro de color con el que abre (?estado=rojo). */
  estadoInicial?: EstadoCosteo | null;
} = {}) {
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [config, setConfig] = useState<CocinaConfig | null>(null);
  const [historial, setHistorial] = useState<ConfigHistorialEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Error al CARGAR la pantalla (distinto de los errores al guardar). */
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [info, setInfo] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [estado, setEstado] = useState<EstadoCosteo | null>(estadoInicial ?? null);
  const [orden, setOrden] = useState<OrdenCosteo>("margen_asc");
  const [q, setQ] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [r, ins, cfg] = await Promise.all([listRecetas(), listInsumos(), getCocinaConfig()]);
        if (cancelled) return;
        setRecetas(r);
        setInsumos(ins);
        setConfig(cfg);
        // El historial es opcional: si la tabla aún no existe, seguimos sin él.
        listConfigHistorial(50)
          .then((h) => !cancelled && setHistorial(h))
          .catch(() => {});
      } catch (e) {
        if (!cancelled) setErrorCarga(extractError(e, "Error cargando"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [intento]);

  function reintentarCarga() {
    setLoading(true);
    setErrorCarga(null);
    setIntento((n) => n + 1);
  }

  useEffect(() => {
    if (!info) return;
    const t = setTimeout(() => setInfo(null), 3000);
    return () => clearTimeout(t);
  }, [info]);

  // Platos (las subrecetas no se venden directo) con su costo y cómo ganan.
  const todas = useMemo(() => {
    if (!config) return [];
    return recetas
      .filter((r) => !r.esSubreceta)
      .map((r) => {
        const { porPorcion } = calcularCostoReceta(r, insumos, recetas);
        return { receta: r, rent: calcRentabilidad(porPorcion, r.precioSugeridoUsd ?? null, config) };
      });
  }, [recetas, insumos, config]);

  const conteos = useMemo(() => contarEstados(todas.map((f) => f.rent)), [todas]);

  const filas = useMemo(() => {
    const qq = normalizarBusqueda(q.trim());
    return ordenarCosteo(
      todas.filter(
        ({ receta, rent }) =>
          (!estado || rent.semaforo === estado) &&
          (!qq || normalizarBusqueda(receta.nombre).includes(qq)),
      ),
      orden,
    );
  }, [todas, estado, q, orden]);

  // Insumos con precio viejo (economía volátil): el costeo puede estar
  // desactualizado. La frescura se mide en días de calendario de Caracas.
  const hoy = fechaCivilCaracas();
  const insumosViejos = useMemo(
    () =>
      insumos.filter(
        (i) =>
          i.precioBaseUsd !== null &&
          frescuraPrecio(i.precioActualizado ?? i.ultimaFecha, hoy).nivel === "viejo",
      ),
    [insumos, hoy],
  );

  const foco = useMemo(() => {
    if (!recetaFoco || !config) return null;
    const f = todas.find((x) => x.receta.id === recetaFoco);
    if (!f || !(f.rent.costoPorPorcion > 0)) return null;
    return { receta: f.receta, porPorcion: f.rent.costoPorPorcion, fc: foodCostFoco ?? config.foodCostObjetivoPorc };
    // Solo al abrir: guardar el precio no debe reiniciar lo que se escribió.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recetaFoco, foodCostFoco, config, insumos, recetas.length]);

  async function handlePrecioChange(recetaId: string, sinIvaUsd: number | null): Promise<boolean> {
    setError(null);
    try {
      await setPrecioSugeridoUsd(recetaId, sinIvaUsd);
      setRecetas((prev) =>
        prev.map((r) => (r.id === recetaId ? { ...r, precioSugeridoUsd: sinIvaUsd ?? undefined } : r)),
      );
      setInfo("Precio actualizado.");
      return true;
    } catch (e) {
      setError(extractError(e, "Error guardando precio"));
      return false;
    }
  }

  async function handleSaveConfig(patch: Partial<CocinaConfig>): Promise<boolean> {
    setSavingConfig(true);
    setError(null);
    try {
      setConfig(await updateCocinaConfig(patch));
      setInfo("Parámetros guardados.");
      listConfigHistorial(50).then(setHistorial).catch(() => {});
      return true;
    } catch (e) {
      setError(extractError(e, "Error guardando parámetros"));
      return false;
    } finally {
      setSavingConfig(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl bg-white ring-1 ring-marfil p-8 text-center text-cacao-soft">
        Cargando...
      </div>
    );
  }

  // Sin datos válidos no se muestran costos, precios ni márgenes (serían incompletos).
  if (errorCarga || !config) {
    return (
      <ErrorCarga
        que="las recetas y los parámetros de costeo"
        detalle={errorCarga}
        onReintentar={reintentarCarga}
      />
    );
  }

  return (
    <div className="space-y-3">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {info && (
        <div className="rounded-lg bg-[#F1F4ED] ring-1 ring-[#C9D6BC] px-3 py-2 text-sm text-[#2F4A1F]">
          {info}
        </div>
      )}

      {foco && (
        <CosteoReceta
          key={`${foco.receta.id}-${foco.fc}`}
          receta={foco.receta}
          costoPorPorcion={foco.porPorcion}
          foodCostPorc={foco.fc}
          config={config}
          onGuardar={(v) => handlePrecioChange(foco.receta.id, v)}
        />
      )}

      {insumosViejos.length > 0 && (
        <p className="rounded-lg bg-amber-50 ring-1 ring-amber-200 px-3 py-2 text-xs text-amber-900">
          <WarningIcon className="inline size-3.5 align-[-0.15em] mr-1" />
          {insumosViejos.length} insumo{insumosViejos.length === 1 ? "" : "s"} con precio de más de{" "}
          {PRECIO_VIEJO_DIAS} días.{" "}
          <Link href="/cocina/insumos" className="underline hover:text-cacao">
            Actualízalos en Insumos
          </Link>
        </p>
      )}

      {/* Conteos por color: tocar uno filtra; tocarlo otra vez quita el filtro. */}
      {todas.length > 0 && (
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Filtrar por color">
          {ESTADOS_COSTEO.map((s) => {
            const sel = estado === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={sel}
                onClick={() => setEstado(sel ? null : s)}
                className={`rounded-xl ring-1 px-2 py-1.5 text-left ${ESTADO[s].chip} ${sel ? "ring-2 ring-cacao" : ""}`}
              >
                <span className="flex items-center gap-1 whitespace-nowrap text-[10px] uppercase tracking-normal text-cacao-soft">
                  <span className={`h-2 w-2 rounded-full ${ESTADO[s].dot}`} />
                  {ESTADO[s].label}
                </span>
                <span className="block font-cinzel text-lg text-cacao leading-tight">{conteos[s]}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="search"
          placeholder="Buscar plato..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="min-w-0 flex-1 rounded-lg ring-1 ring-marfil px-3 py-1.5 text-sm"
        />
        <select
          aria-label="Ordenar"
          value={orden}
          onChange={(e) => setOrden(e.target.value as OrdenCosteo)}
          className="rounded-lg ring-1 ring-marfil bg-white px-2 py-1.5 text-sm text-cacao"
        >
          {ORDENES_COSTEO.map((o) => (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ))}
        </select>
      </div>

      {filas.length > 0 ? (
        <section className="rounded-2xl bg-white ring-1 ring-marfil">
          <div className="flex items-center gap-2 px-2.5 pt-2 pb-1 text-[10px] uppercase tracking-widest text-cacao-mute">
            <span className="flex-1">Plato</span>
            <span className="w-11 text-right">Costo</span>
            <span className="w-14 text-right">Precio</span>
            <span className="w-12 text-right">Food c.</span>
          </div>
          <ul className="divide-y divide-marfil">
            {filas.map(({ receta, rent }) => {
              const e = ESTADO[rent.semaforo];
              const open = abierta === receta.id;
              return (
                <li key={receta.id} className="px-2.5 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${e.dot}`} title={e.label} />
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setAbierta(open ? null : receta.id)}
                      className="min-w-0 flex-1 truncate text-left text-sm text-cacao"
                    >
                      {receta.nombre}
                    </button>
                    <span className="w-11 text-right text-xs text-cacao-soft tabular-nums">
                      {fmtUsd(rent.costoPorPorcion)}
                    </span>
                    <InlinePrecio
                      etiqueta={`Precio sin IVA de ${receta.nombre}`}
                      valor={rent.precioVentaUsd}
                      onSave={(v) => handlePrecioChange(receta.id, v)}
                      placeholder={textoInputDecimal(rent.precioSugeridoAlObjetivo)}
                    />
                    <span className={`w-12 text-right text-xs font-bold tabular-nums ${e.texto}`}>
                      {rent.foodCostPorc != null ? fmtPorc(rent.foodCostPorc) : "—"}
                    </span>
                  </div>
                  {open && (
                    <div className="mt-1.5 mb-1 ml-4 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-cacao-soft">
                      <div className="flex items-center gap-1.5">
                        Con IVA
                        <InlinePrecio
                          etiqueta={`Precio con IVA de ${receta.nombre}`}
                          ancho="w-[4.5rem]"
                          valor={rent.precioVentaUsd !== null ? precioConIva(rent.precioVentaUsd, config.ivaPorc) : null}
                          onSave={(v) => handlePrecioChange(receta.id, v === null ? null : precioSinIva(v, config.ivaPorc))}
                          placeholder={textoInputDecimal(rent.precioSugeridoAlObjetivoConIva)}
                        />
                      </div>
                      <div className="flex items-center justify-end gap-1.5 tabular-nums">
                        Al {config.foodCostObjetivoPorc}%: {fmtUsd(rent.precioSugeridoAlObjetivo)}
                        <button
                          type="button"
                          onClick={() =>
                            handlePrecioChange(receta.id, Math.round(rent.precioSugeridoAlObjetivo * 100) / 100)
                          }
                          className="rounded ring-1 ring-cacao px-1.5 py-0.5 text-[10px] font-bold text-cacao hover:bg-marfil-soft"
                        >
                          Usar
                        </button>
                      </div>
                      <div className="tabular-nums">
                        Margen {fmtPorc(rent.margenBrutoPorc)}
                        {config.gastosOperativosPorc > 0 && <> · neto {fmtPorc(rent.margenNetoPorc)}</>}
                      </div>
                      <div className="text-right">
                        <Link href={`/cocina/recetas/${receta.id}`} className="font-bold text-cacao hover:underline">
                          {receta.categoria ? `${categoriaRecetaLabel(receta.categoria)} · ` : ""}Ver receta →
                        </Link>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <div className="rounded-2xl bg-white ring-1 ring-marfil p-6 text-center text-sm text-cacao-soft italic font-serif">
          {todas.length === 0 ? (
            <>
              Aún no tienes recetas para costear.{" "}
              <Link href="/cocina/recetas/nuevo" className="not-italic font-semibold underline hover:text-terracotta">
                Crear la primera receta
              </Link>
            </>
          ) : (
            "Sin resultados con los filtros actuales."
          )}
        </div>
      )}

      <Parametros config={config} historial={historial} saving={savingConfig} onSave={handleSaveConfig} />
    </div>
  );
}

/** Input inline — usa onBlur + Enter para guardar, Escape para cancelar. */
function InlinePrecio({
  valor,
  onSave,
  placeholder,
  etiqueta,
  ancho = "w-14",
}: {
  valor: number | null;
  onSave: (v: number | null) => void;
  placeholder?: string;
  etiqueta: string;
  ancho?: string;
}) {
  const [text, setText] = useState(textoInputDecimal(valor));
  const [editing, setEditing] = useState(false);

  // Si cambia el valor desde afuera (y no estás editando), sincronizar el
  // campo. Se ajusta DURANTE el render —patrón recomendado por React— en vez
  // de en un efecto, que dispararía renders en cascada.
  const [prevValor, setPrevValor] = useState(valor);
  if (valor !== prevValor) {
    setPrevValor(valor);
    if (!editing) {
      setText(textoInputDecimal(valor));
    }
  }

  function commit() {
    setEditing(false);
    const trimmed = text.trim();
    const mostrado = textoInputDecimal(valor);
    // Si el texto es igual a lo que se mostró, no hubo cambio real → no guardar.
    // (Antes comparaba el "8.62" mostrado contra el "8.62068" real y "guardaba"
    //  la versión truncada con solo enfocar/desenfocar el campo.)
    if (trimmed === mostrado) return;
    if (trimmed === "") {
      if (valor !== null) onSave(null);
      return;
    }
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0) {
      setText(mostrado);
      return;
    }
    onSave(n);
  }

  function cancel() {
    setEditing(false);
    setText(textoInputDecimal(valor));
  }

  return (
    <div className="flex items-center justify-end">
      <input
        inputMode="decimal"
        aria-label={etiqueta}
        placeholder={placeholder ?? "0.00"}
        value={text}
        onFocus={() => setEditing(true)}
        onChange={(e) => setText(limpiarDecimal(e.target.value))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            cancel();
            e.currentTarget.blur();
          }
        }}
        className={`${ancho} rounded-lg ring-1 ring-marfil bg-marfil-soft px-1.5 py-1 text-sm font-bold text-cacao text-right tabular-nums focus:ring-cacao focus:outline-none transition-colors`}
      />
    </div>
  );
}


