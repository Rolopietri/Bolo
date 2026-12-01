"use client";

// Piezas compartidas del Historial: el gráfico por día con su leyenda, la
// medida que se grafica según el filtro, las comparaciones de cada día contra
// el promedio y los formatos de fecha y cantidad. El reporte (período y día)
// vive en _Periodo.tsx.

import {
  compararDia,
  mermaProduccion,
  usdCompacto,
  type Comparacion,
  type DiaHistorial,
  type Filtro,
  type Semantica,
  type SeccionHistorial,
} from "@/lib/historial";
import { restarDiasISO } from "@/lib/stock-liviano";
import { fmtUsd } from "@/lib/moneda";
import { fmtDec } from "@/lib/decimal";
import { displayCantidad } from "@/lib/units";
import {
  BarrasPeriodo,
  LeyendaGrafico,
  TONOS,
  leyendaBarras,
  type ItemLeyenda,
  type SerieLinea,
} from "./_Graficos";

export const cant = (n: number, u: string) => displayCantidad(n, u).replace(/ unidad$/, " unid");

export function fechaLarga(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-VE", { weekday: "short", day: "numeric", month: "short" });
}

/** "Hoy", "Ayer" o "jue 20 nov". */
export function fDia(iso: string, hoy: string): string {
  if (iso === hoy) return "Hoy";
  if (iso === restarDiasISO(hoy, 1)) return "Ayer";
  return fechaLarga(iso);
}

export const diaCorto = (iso: string) => String(Number(iso.slice(8, 10)));

/** 9 → "9"; 2,5 → "2,50". */
export const fmtN = (n: number) => (Number.isInteger(n) ? n.toLocaleString("es-VE") : fmtDec(n));

export const ver = (filtro: Filtro, s: SeccionHistorial) => filtro.length === 0 || filtro.includes(s);

// ─── Comparaciones del día contra el promedio del período ───────────

export type ComparacionesDia = {
  ventas: Comparacion;
  platos: Comparacion;
  compras: Comparacion;
  mermas: Comparacion;
};

export function comparacionesDelDia(dias: DiaHistorial[]): Map<string, ComparacionesDia> {
  const col = (f: (d: DiaHistorial) => number) => dias.map(f);
  const merma = (d: DiaHistorial) => mermaProduccion(d.produccion).porc ?? 0;
  const out = new Map<string, ComparacionesDia>();
  for (const d of dias) {
    out.set(d.fecha, {
      ventas: compararDia(d.ventasUsd, col((x) => x.ventasUsd)),
      platos: compararDia(d.platos, col((x) => x.platos)),
      compras: compararDia(d.comprasUsd, col((x) => x.comprasUsd)),
      mermas: compararDia(merma(d), col(merma)),
    });
  }
  return out;
}

export type Metrica = {
  titulo: string;
  sem: Semantica;
  queDias: string;
  nada: string;
  valor: (d: DiaHistorial) => number;
  fmt: (n: number) => string;
  eje: (n: number) => string;
  /** Segunda serie en línea (costos) sobre las barras de ventas. */
  linea: SerieLinea | null;
};

/** Qué mide el gráfico de arriba: la primera de ventas, platos, costos, compras o mermas que se esté viendo. */
export function metricaDe(filtro: Filtro, insumosUsd: (f: string) => number): Metrica {
  const mide = (s: SeccionHistorial) => ver(filtro, s);
  const platos = (n: number) => `${fmtN(Math.round(n * 10) / 10)} platos`;
  const entero = (n: number) => String(Math.round(n));
  if (mide("ventas"))
    return {
      titulo: mide("costos") ? "Ventas y costos por día" : "Ventas por día",
      sem: "mas_mejor",
      queDias: "con ventas",
      nada: "sin ventas",
      valor: (d) => d.ventasUsd,
      fmt: fmtUsd,
      eje: usdCompacto,
      linea: mide("costos") ? { nombre: "Costos", color: TONOS.atencion.barra, valor: insumosUsd } : null,
    };
  if (mide("platos"))
    return { titulo: "Platos vendidos por día", sem: "mas_mejor", queDias: "con ventas", nada: "sin ventas", valor: (d) => d.platos, fmt: platos, eje: entero, linea: null };
  if (mide("costos"))
    return { titulo: "Costos por día", sem: "neutra", queDias: "con costos", nada: "sin costos", valor: (d) => insumosUsd(d.fecha), fmt: fmtUsd, eje: usdCompacto, linea: null };
  if (mide("compras"))
    return { titulo: "Compras por día", sem: "neutra", queDias: "con compras", nada: "sin compras", valor: (d) => d.comprasUsd, fmt: fmtUsd, eje: usdCompacto, linea: null };
  return {
    titulo: "Merma de producción por día",
    sem: "mas_peor",
    queDias: "con producción",
    nada: "sin producción",
    valor: (d) => mermaProduccion(d.produccion).porc ?? 0,
    fmt: (n) => `${fmtDec(n)} %`,
    eje: (n) => `${Math.round(n * 10) / 10} %`.replace(".", ","),
    linea: null,
  };
}

/** Gráfico por día con su leyenda: cada color, la línea punteada y el día marcado, a la vista. */
export function GraficoDia({
  dias,
  m,
  promedio,
  referencia,
  hoy,
  alto,
  onElegir,
}: {
  dias: DiaHistorial[];
  m: Metrica;
  promedio: number | null;
  referencia: string;
  hoy: string;
  alto?: number;
  onElegir?: (fecha: string) => void;
}) {
  const serie = [...dias].reverse().map((d) => ({ fecha: d.fecha, valor: m.valor(d) }));
  const porFecha = new Map(dias.map((d) => [d.fecha, d]));
  const detalle = (f: string) => {
    const d = porFecha.get(f);
    const base = `${fDia(f, hoy)}: ${m.fmt(d ? m.valor(d) : 0)}`;
    if (!m.linea || !d) return base;
    const c = m.linea.valor(f);
    return `${base} · ${m.linea.nombre.toLowerCase()} ${fmtUsd(c)} · ganancia ${fmtUsd(d.ventasUsd - c)}`;
  };
  const items: ItemLeyenda[] = [
    ...leyendaBarras(m.sem),
    ...(m.linea ? [{ tipo: "linea", color: m.linea.color, texto: m.linea.nombre } as ItemLeyenda] : []),
    ...(promedio != null ? [{ tipo: "punteada", texto: `Promedio ${m.fmt(promedio)}` } as ItemLeyenda] : []),
    { tipo: "dia", texto: referencia === hoy ? "Hoy" : `Día ${diaCorto(referencia)}` },
  ];
  return (
    <>
      <BarrasPeriodo
        dias={serie}
        promedio={promedio}
        marcado={referencia}
        sem={m.sem}
        etiqueta={diaCorto}
        formato={m.fmt}
        eje={m.eje}
        linea={m.linea ?? undefined}
        detalle={detalle}
        alto={alto}
        onElegir={onElegir}
      />
      <LeyendaGrafico items={items} />
    </>
  );
}
