"use client";

// Datos del Historial: se leen y se arman una sola vez para la pantalla y para
// el reporte (vista previa del PDF). Las mismas tablas de siempre, sin SQL nuevo.

import { useEffect, useMemo, useState } from "react";
import { TIPOS_PERDIDA, type Insumo } from "@/lib/types";
import { listInsumos, listComprasRango } from "@/lib/data/cocina";
import { listRecetas } from "@/lib/data/recetas";
import { calcularConsumoReceta, listVentasRango } from "@/lib/data/ventas";
import { listMovimientosSalida } from "@/lib/data/stock-liviano";
import { listVentasUso } from "@/lib/data/uso-diario";
import { listProcesamientosRango } from "@/lib/data/procesamientos";
import { extractError } from "@/lib/data/error";
import { costoPorUnidadBase, esTransformacionCrudo } from "@/lib/stock-liviano";
import { armarHistorial, fechasDelPeriodo, usoTotalDia, type HistorialInsumo } from "@/lib/uso-diario";
import {
  armarDias,
  armarSubrecetas,
  compararDia,
  type Comparacion,
  type CompraHist,
  type DiaHistorial,
  type PerdidaHist,
  type ProcHist,
  type VentaHist,
} from "@/lib/historial";
import { convertirParaCosto } from "@/lib/units";
import { montoVenta } from "@/lib/semana";

const TIPOS_PERDIDA_SET = new Set<string>(TIPOS_PERDIDA.map((t) => t.value));

type Datos = {
  insumos: Insumo[];
  ventas: VentaHist[];
  compras: CompraHist[];
  procesamientos: ProcHist[];
  perdidas: PerdidaHist[];
  historial: Map<string, HistorialInsumo>;
  subrecetas: ReturnType<typeof armarSubrecetas>;
};

export type FilaInsumo = { insumo: Insumo; usado: number; usd: number | null; c: Comparacion };

export type DatosHistorial = {
  cargando: boolean;
  error: string | null;
  reintentar: () => void;
  insumoPorId: Map<string, Insumo>;
  dias: DiaHistorial[];
  insumosPorDia: Map<string, FilaInsumo[]>;
  insumosUsd: (fecha: string) => number;
};

const convertir = (c: number, d: string, h: string) => convertirParaCosto(c, d, h)?.resultado ?? null;

/** Lee el período [desde, hasta] y arma los días (del más nuevo al más viejo). */
export function useDatosHistorial(desde: string, hasta: string, activo = true): DatosHistorial {
  const [cargado, setCargado] = useState<{ clave: string; datos: Datos } | null>(null);
  const [fallo, setFallo] = useState<{ clave: string; msg: string } | null>(null);
  const [intento, setIntento] = useState(0);
  const clave = `${desde}|${hasta}|${intento}`;

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    (async () => {
      try {
        const [insumos, recetas, ventasUso, ventas, compras, salidas, procs] = await Promise.all([
          listInsumos(),
          listRecetas(),
          listVentasUso(desde, hasta),
          listVentasRango(desde, hasta),
          listComprasRango(desde, hasta),
          listMovimientosSalida(desde, hasta),
          // Sin la tabla de procesamientos (migración pendiente) no hay producción.
          listProcesamientosRango(desde, hasta).catch(() => []),
        ]);
        if (!vivo) return;
        const porId = new Map(insumos.map((i) => [i.id, i]));
        // La merma de "Procesamiento" es el paso crudo → útil: ya está en procesamientos.
        const perdidas = salidas
          .filter((m) => TIPOS_PERDIDA_SET.has(m.tipo) && !esTransformacionCrudo(m.motivo))
          .map((m) => ({ insumoId: m.insumoId, fecha: m.fecha, cantidad: m.cantidad }));
        // La compra guarda unidades de compra: se pasan a unidad base.
        const comprasBase = compras.map((c) => ({
          insumoId: c.insumoId,
          fecha: String(c.fecha).slice(0, 10),
          cantidad: c.cantidad * (porId.get(c.insumoId)?.cantidadPorCompra || 1),
          usd: Number(c.precioTotalUsd) || 0,
        }));
        const historial = armarHistorial({
          desde,
          hasta,
          ventas: ventasUso,
          perdidas,
          compras: comprasBase,
          expandir: (id, raciones) => calcularConsumoReceta(id, raciones, recetas, insumos),
        });
        const ventasHist: VentaHist[] = ventas.map((v) => ({
          fecha: String(v.fecha).slice(0, 10),
          producto: (v.recetaNombre ?? "").trim() || "Venta sin nombre",
          recetaId: v.recetaId,
          cantidad: v.cantidad,
          usd: montoVenta(v),
          esMerma: false,
        }));
        const procesamientos = procs.map((p) => ({
          fecha: String(p.fecha).slice(0, 10),
          insumoId: p.insumoId,
          crudo: p.crudo,
          procesado: p.procesado,
        }));
        setCargado({
          clave,
          datos: {
            insumos,
            historial,
            perdidas,
            compras: comprasBase.map((c) => ({ fecha: c.fecha, insumoId: c.insumoId, cantidadBase: c.cantidad, usd: c.usd })),
            ventas: [
              ...ventasHist,
              ...ventasUso
                .filter((v) => v.esMerma)
                .map((v) => ({ fecha: v.fecha, producto: v.producto, cantidad: v.cantidad, usd: 0, esMerma: true })),
            ],
            procesamientos,
            subrecetas: armarSubrecetas({
              fechas: fechasDelPeriodo(desde, hasta),
              ventas: ventasHist,
              recetas,
              procesamientos,
              convertir,
            }),
          },
        });
      } catch (e) {
        if (vivo) setFallo({ clave, msg: extractError(e, "Error cargando el historial") });
      }
    })();
    return () => {
      vivo = false;
    };
  }, [desde, hasta, activo, clave]);

  // Los datos son de este rango solo si su clave coincide: al cambiar de rango
  // se vuelve a «cargando» sin borrar estado dentro del efecto.
  const datos = cargado && cargado.clave === clave ? cargado.datos : null;
  const error = fallo && fallo.clave === clave ? fallo.msg : null;

  const insumoPorId = useMemo(() => new Map((datos?.insumos ?? []).map((i) => [i.id, i])), [datos]);

  const dias = useMemo<DiaHistorial[]>(() => {
    if (!datos) return [];
    return armarDias({
      fechas: fechasDelPeriodo(desde, hasta),
      ventas: datos.ventas,
      compras: datos.compras,
      procesamientos: datos.procesamientos,
      perdidas: datos.perdidas,
      subrecetas: datos.subrecetas,
    });
  }, [datos, desde, hasta]);

  /** Insumos usados por día, cada uno comparado con su propio promedio. */
  const insumosPorDia = useMemo(() => {
    const out = new Map<string, FilaInsumo[]>();
    if (!datos) return out;
    for (const h of datos.historial.values()) {
      const insumo = insumoPorId.get(h.insumoId);
      if (!insumo) continue;
      const valores = h.dias.map(usoTotalDia);
      const costo = costoPorUnidadBase(insumo);
      for (const d of h.dias) {
        const usado = usoTotalDia(d);
        if (!(usado > 1e-9)) continue;
        const arr = out.get(d.fecha) ?? [];
        arr.push({ insumo, usado, usd: costo != null ? usado * costo : null, c: compararDia(usado, valores) });
        out.set(d.fecha, arr);
      }
    }
    for (const arr of out.values()) {
      arr.sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0) || a.insumo.nombre.localeCompare(b.insumo.nombre, "es"));
    }
    return out;
  }, [datos, insumoPorId]);

  const insumosUsd = useMemo(
    () => (fecha: string) => (insumosPorDia.get(fecha) ?? []).reduce((s, f) => s + (f.usd ?? 0), 0),
    [insumosPorDia],
  );

  return {
    cargando: activo && datos === null && error === null,
    error,
    reintentar: () => setIntento((n) => n + 1),
    insumoPorId,
    dias,
    insumosPorDia,
    insumosUsd,
  };
}
