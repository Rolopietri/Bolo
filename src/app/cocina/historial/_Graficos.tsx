"use client";

// Gráficos del Historial: barras por día con ejes, leyenda y la línea del
// promedio rotulada. SVG y CSS, sin librerías, para que se vean igual en
// pantalla y al imprimir.

import { useEffect, useRef, useState } from "react";
import {
  UMBRAL_COMPARACION,
  ejeY,
  tonoComparacion,
  type Semantica,
  type Tono,
} from "@/lib/historial";
import { TURQUESA } from "../insumos/AroPanel";

export const ROJO = "#D64534";
const VERDE = "#2F9E6A";
const AZUL = "#5B8DB8";
const AMBAR = "#E0A526";
const SIN_DATO = "#C9C3B5";
const PISTA = "#EFECE4";

/**
 * Colores de la comparativa contra el promedio (umbral ±25 %):
 *  azul = normal · verde = bueno · rojo = malo · ámbar = atención (desvío sin
 *  «bueno» ni «malo», p. ej. usar más o menos insumo). Qué es bueno o malo lo
 *  decide `Semantica` (ver src/lib/historial.ts).
 */
export const TONOS: Record<Tono, { barra: string; texto: string; fondo: string }> = {
  normal: { barra: AZUL, texto: "#3E6A99", fondo: "#E8EFF7" },
  bueno: { barra: VERDE, texto: "#1F7A4D", fondo: "#E4F3EA" },
  malo: { barra: ROJO, texto: "#C23B2B", fondo: "#F9EBE7" },
  atencion: { barra: AMBAR, texto: "#8A5A00", fondo: "#FCF1D6" },
  ninguno: { barra: AZUL, texto: "#8A8478", fondo: "#F1EEE7" },
};

/** Tono de un valor frente al promedio, sin armar una Comparacion. */
export function tonoDeValor(valor: number, promedio: number | null, sem: Semantica): Tono {
  if (promedio == null || !(promedio > 0) || !(valor > 0)) return "ninguno";
  const v = valor / promedio - 1;
  const estado = v >= UMBRAL_COMPARACION ? "alto" : v <= -UMBRAL_COMPARACION ? "bajo" : "normal";
  return tonoComparacion({ estado, variacion: v, promedio, dias: 2 }, sem);
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const TINTA = "#1D1D1B";
const GRIS = "#6B665B";

export type SerieLinea = { nombre: string; color: string; valor: (fecha: string) => number };

/**
 * Barras verticales, una por día (del más viejo al más nuevo):
 *  • eje con montos a la izquierda y fechas legibles (día y mes) abajo;
 *  • cada barra con el color de su comparación con el promedio;
 *  • la línea punteada del promedio, con su valor escrito al lado;
 *  • opcional: una segunda serie en línea (p. ej. costos) sobre la misma escala;
 *  • el día de referencia con borde negro y su fecha resaltada.
 * La leyenda va aparte (`LeyendaGrafico`), justo debajo.
 */
export function BarrasPeriodo({
  dias,
  promedio,
  marcado,
  sem,
  etiqueta,
  formato,
  eje,
  linea,
  detalle,
  alto = 180,
  onElegir,
}: {
  dias: { fecha: string; valor: number }[];
  promedio: number | null;
  marcado?: string | null;
  sem: Semantica;
  /** Número del día («20»). */
  etiqueta: (fecha: string) => string;
  /** Monto completo, para el promedio y el texto al tocar. */
  formato: (n: number) => string;
  /** Monto corto para el eje y las barras («$1.2k»). */
  eje?: (n: number) => string;
  linea?: SerieLinea;
  /** Texto al pasar el dedo o el mouse por un día. */
  detalle?: (fecha: string) => string;
  alto?: number;
  onElegir?: (fecha: string) => void;
}) {
  // El ancho real en px (el alto es fijo): el texto queda del mismo tamaño
  // en el teléfono y en el escritorio.
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setW(Math.max(240, el.clientWidth));
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return () => ro.disconnect();
  }, []);
  const corto = eje ?? ((n: number) => String(Math.round(n * 10) / 10).replace(".", ","));
  const valoresLinea = linea ? dias.map((d) => linea.valor(d.fecha)) : [];
  const { tope, marcas } = ejeY(Math.max(1e-9, promedio ?? 0, ...dias.map((d) => d.valor), ...valoresLinea));
  const n = Math.max(1, dias.length);
  const mi = 40; // margen izquierdo (montos del eje)
  const md = 6;
  const arriba = 16; // aire para el monto de la barra más alta
  const abajo = 34; // día y mes
  const H = alto;
  const base = H - abajo;
  const plotW = W - mi - md;
  const paso = plotW / n;
  const ancho = Math.max(3, Math.min(28, paso * 0.68));
  const yDe = (v: number) => base - (v / tope) * (base - arriba);
  const yProm = promedio != null && promedio > 0 ? yDe(promedio) : null;
  const cadaCuanto = Math.max(1, Math.ceil((n * 20) / plotW));
  const conMontos = paso >= 30; // caben los montos sobre todas las barras
  const mayor = dias.reduce((m, d) => (d.valor > m.valor ? d : m), dias[0] ?? { fecha: "", valor: 0 });
  const cx = (i: number) => mi + i * paso + paso / 2;
  const etiquetaProm = promedio != null ? `Promedio ${formato(promedio)}` : "";
  const anchoEtiq = etiquetaProm.length * 6.1 + 12;

  // Línea de la segunda serie: se corta donde un día no tuvo valor.
  let trazo = "";
  let previo = false;
  dias.forEach((d, i) => {
    const v = linea ? linea.valor(d.fecha) : 0;
    if (!(v > 0)) {
      previo = false;
      return;
    }
    trazo += `${previo ? "L" : "M"}${cx(i).toFixed(1)} ${yDe(v).toFixed(1)} `;
    previo = true;
  });

  return (
    <div ref={ref} className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label="Gráfico por día con el promedio">
        {marcas.map((m) => (
          <g key={m}>
            <line x1={mi} x2={W - md} y1={yDe(m)} y2={yDe(m)} stroke={m === 0 ? "#CFC9BA" : PISTA} strokeWidth={1} />
            <text x={mi - 6} y={yDe(m) + 3.5} textAnchor="end" fontSize={10.5} fill={GRIS} className="tabular-nums">
              {m === 0 ? "0" : corto(m)}
            </text>
          </g>
        ))}
        {dias.map((d, i) => {
          const h = d.valor > 0 ? Math.max(2, (d.valor / tope) * (base - arriba)) : 0;
          const x = cx(i) - ancho / 2;
          const es = d.fecha === marcado;
          const mes = Number(d.fecha.slice(5, 7)) - 1;
          const cambiaMes = i === 0 || d.fecha.slice(5, 7) !== dias[i - 1].fecha.slice(5, 7);
          const muestraDia = i % cadaCuanto === 0 || es;
          const muestraMonto = d.valor > 0 && (conMontos || es || (d.fecha === mayor.fecha && mayor.valor > 0));
          return (
            <g
              key={d.fecha}
              onClick={onElegir ? () => onElegir(d.fecha) : undefined}
              style={onElegir ? { cursor: "pointer" } : undefined}
            >
              <title>{detalle ? detalle(d.fecha) : `${etiqueta(d.fecha)} ${MESES[mes]}: ${formato(d.valor)}`}</title>
              <rect x={mi + i * paso} y={0} width={paso} height={H} fill="transparent" />
              {h > 0 ? (
                <rect
                  x={x}
                  y={base - h}
                  width={ancho}
                  height={h}
                  rx={Math.min(4, ancho / 2)}
                  fill={TONOS[tonoDeValor(d.valor, promedio, sem)].barra}
                  stroke={es ? TINTA : "none"}
                  strokeWidth={es ? 2 : 0}
                />
              ) : (
                <circle cx={cx(i)} cy={base - 2} r={1.8} fill={SIN_DATO} />
              )}
              {muestraMonto ? (
                <text x={cx(i)} y={base - h - 4} textAnchor="middle" fontSize={es ? 10.5 : 10} fill={TINTA} fontWeight={es ? 800 : 600} stroke="#fff" strokeWidth={3} paintOrder="stroke" className="tabular-nums">
                  {corto(d.valor)}
                </text>
              ) : null}
              {muestraDia ? (
                es ? (
                  <>
                    <rect x={cx(i) - 10} y={base + 5} width={20} height={16} rx={8} fill={TINTA} />
                    <text x={cx(i)} y={base + 17} textAnchor="middle" fontSize={11} fill="#fff" fontWeight={800}>
                      {etiqueta(d.fecha)}
                    </text>
                  </>
                ) : (
                  <text x={cx(i)} y={base + 17} textAnchor="middle" fontSize={11} fill="#3B3A35">
                    {etiqueta(d.fecha)}
                  </text>
                )
              ) : null}
              {cambiaMes ? (
                <text x={cx(i)} y={base + 30} textAnchor="middle" fontSize={10} fill={GRIS} fontWeight={700}>
                  {MESES[mes]}
                </text>
              ) : null}
            </g>
          );
        })}
        {linea && trazo ? (
          <g pointerEvents="none">
            <path d={trazo} fill="none" stroke={linea.color} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
            {dias.map((d, i) => {
              const v = linea.valor(d.fecha);
              return v > 0 ? <circle key={d.fecha} cx={cx(i)} cy={yDe(v)} r={3} fill="#fff" stroke={linea.color} strokeWidth={2} /> : null;
            })}
          </g>
        ) : null}
        {yProm != null ? (
          <g pointerEvents="none">
            <line x1={mi} x2={W - md} y1={yProm} y2={yProm} stroke={TINTA} strokeWidth={2} strokeDasharray="7 4" />
            <rect x={W - md - anchoEtiq} y={yProm - 20} width={anchoEtiq} height={16} rx={8} fill="#fff" fillOpacity={0.94} stroke={TINTA} strokeWidth={1} />
            <text x={W - md - anchoEtiq / 2} y={yProm - 8.5} textAnchor="middle" fontSize={10.5} fill={TINTA} fontWeight={700} className="tabular-nums">
              {etiquetaProm}
            </text>
          </g>
        ) : null}
      </svg>
    </div>
  );
}

export type ItemLeyenda =
  | { tipo: "barra"; color: string; texto: string }
  | { tipo: "linea"; color: string; texto: string }
  | { tipo: "punteada"; texto: string }
  | { tipo: "dia"; texto: string };

/** Muestras reales (mismos colores y trazos que el gráfico) con su significado. */
export function LeyendaGrafico({ items }: { items: ItemLeyenda[] }) {
  return (
    <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] leading-none text-cacao-soft">
      {items.map((it) => (
        <li key={it.texto} className="inline-flex items-center gap-1.5">
          <svg width={18} height={12} viewBox="0 0 18 12" aria-hidden="true" className="shrink-0">
            {it.tipo === "barra" ? <rect x={3} y={1} width={12} height={10} rx={3} fill={it.color} /> : null}
            {it.tipo === "linea" ? (
              <>
                <line x1={0} x2={18} y1={6} y2={6} stroke={it.color} strokeWidth={2.4} strokeLinecap="round" />
                <circle cx={9} cy={6} r={3} fill="#fff" stroke={it.color} strokeWidth={2} />
              </>
            ) : null}
            {it.tipo === "punteada" ? <line x1={0} x2={18} y1={6} y2={6} stroke={TINTA} strokeWidth={2} strokeDasharray="5 3" /> : null}
            {it.tipo === "dia" ? <rect x={1} y={1} width={16} height={10} rx={5} fill={TINTA} /> : null}
          </svg>
          <span>{it.texto}</span>
        </li>
      ))}
    </ul>
  );
}

/** Leyenda de los colores de las barras según lo que significa «más» en esa medida. */
export function leyendaBarras(sem: Semantica): ItemLeyenda[] {
  const n: ItemLeyenda = { tipo: "barra", color: TONOS.normal.barra, texto: "Normal" };
  if (sem === "mas_mejor")
    return [n, { tipo: "barra", color: TONOS.bueno.barra, texto: "Alto (+25 %)" }, { tipo: "barra", color: TONOS.malo.barra, texto: "Flojo (−25 %)" }];
  if (sem === "mas_peor")
    return [n, { tipo: "barra", color: TONOS.malo.barra, texto: "Alto (+25 %)" }, { tipo: "barra", color: TONOS.bueno.barra, texto: "Bajo (−25 %)" }];
  return [n, { tipo: "barra", color: TONOS.atencion.barra, texto: "Fuera de lo común (±25 %)" }];
}

/** Barra simple de proporción (compras, platos). */
export function BarraSimple({ fraccion, color = TURQUESA }: { fraccion: number; color?: string }) {
  return (
    <div className="h-1.5 w-full rounded-full" style={{ background: PISTA }} aria-hidden="true">
      <div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, fraccion * 100))}%`, background: color }} />
    </div>
  );
}
