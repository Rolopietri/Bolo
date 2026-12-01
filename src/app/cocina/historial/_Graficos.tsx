"use client";

// Gráficos del Historial: barras por día con la línea del promedio y la
// barra de un día contra su promedio. SVG y CSS, sin librerías, para que se
// vean igual en pantalla y al imprimir.

import { useEffect, useRef, useState } from "react";
import type { Comparacion } from "@/lib/historial";
import { textoComparacion } from "@/lib/historial";
import { NARANJA, TURQUESA, VERDE_OSCURO } from "../insumos/AroPanel";

export const ROJO = "#D64534";
const GRIS_BAJO = "#7C8A99";
const PISTA = "#EFECE4";

export function colorEstado(c: Comparacion): string {
  if (c.estado === "alto") return ROJO;
  if (c.estado === "bajo") return GRIS_BAJO;
  return TURQUESA;
}

/** Pastilla «+33 % vs promedio». */
export function ChipComparacion({ c }: { c: Comparacion }) {
  const color = c.estado === "alto" ? ROJO : c.estado === "bajo" ? GRIS_BAJO : c.estado === "normal" ? VERDE_OSCURO : "#9A9A95";
  const fondo = c.estado === "alto" ? "#F9EBE7" : c.estado === "normal" ? "#E4F3EA" : "#F1EEE7";
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-px text-[10px] font-bold"
      style={{ color, background: fondo }}
    >
      {textoComparacion(c)}
    </span>
  );
}

/**
 * Barras verticales, una por día (del más viejo al más nuevo), con la línea
 * punteada del promedio. El día marcado va en naranja.
 */
export function BarrasPeriodo({
  dias,
  promedio,
  marcado,
  etiqueta,
  formato,
  onElegir,
}: {
  dias: { fecha: string; valor: number }[];
  promedio: number | null;
  marcado?: string | null;
  etiqueta: (fecha: string) => string;
  formato: (n: number) => string;
  onElegir?: (fecha: string) => void;
}) {
  // El ancho real en px (el alto es fijo): el texto queda del mismo tamaño
  // en el teléfono y en el escritorio.
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setW(Math.max(200, el.clientWidth));
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return () => ro.disconnect();
  }, []);
  const max = Math.max(1e-9, promedio ?? 0, ...dias.map((d) => d.valor)) * 1.12;
  const n = Math.max(1, dias.length);
  const H = 130;
  const base = H - 16;
  const paso = W / n;
  const ancho = Math.max(3, Math.min(30, paso * 0.66));
  const yProm = promedio != null && promedio > 0 ? base - (promedio / max) * (base - 8) : null;
  const cadaCuanto = Math.max(1, Math.ceil((n * 22) / W));
  return (
    <div ref={ref} className="w-full">
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label="Barras por día con el promedio">
      <line x1={0} x2={W} y1={base} y2={base} stroke="#D9D4C7" strokeWidth={1} />
      {dias.map((d, i) => {
        const h = d.valor > 0 ? Math.max(2, (d.valor / max) * (base - 8)) : 0;
        const x = i * paso + (paso - ancho) / 2;
        const es = d.fecha === marcado;
        const encima = promedio != null && promedio > 0 && d.valor > promedio * 1.25;
        return (
          <g
            key={d.fecha}
            onClick={onElegir ? () => onElegir(d.fecha) : undefined}
            style={onElegir ? { cursor: "pointer" } : undefined}
          >
            <title>{`${etiqueta(d.fecha)}: ${formato(d.valor)}`}</title>
            <rect x={i * paso} y={0} width={paso} height={H} fill="transparent" />
            {h > 0 ? (
              <rect x={x} y={base - h} width={ancho} height={h} rx={Math.min(4, ancho / 2)} fill={es ? NARANJA : encima ? ROJO : TURQUESA} />
            ) : (
              <circle cx={x + ancho / 2} cy={base - 2} r={1.6} fill="#C9C3B5" />
            )}
            {i % cadaCuanto === 0 || es ? (
              <text x={i * paso + paso / 2} y={H - 3} textAnchor="middle" fontSize={10} fill={es ? "#D4481A" : "#8A8478"} fontWeight={es ? 700 : 400}>
                {etiqueta(d.fecha)}
              </text>
            ) : null}
          </g>
        );
      })}
      {yProm != null ? (
        <>
          <line x1={0} x2={W} y1={yProm} y2={yProm} stroke="#1D1D1B" strokeWidth={1.2} strokeDasharray="4 3" />
          <text x={W - 2} y={yProm - 3} textAnchor="end" fontSize={10} fill="#1D1D1B" fontWeight={700}>
            promedio {formato(promedio ?? 0)}
          </text>
        </>
      ) : null}
    </svg>
    </div>
  );
}

/**
 * Lo de un día contra su promedio: la barra es el día y la raya negra el
 * promedio. Sin promedio (menos de 2 días con dato) va solo la barra.
 */
export function BarraVsPromedio({ valor, c, max }: { valor: number; c: Comparacion; max?: number }) {
  const tope = Math.max(1e-9, max ?? 0, valor, c.estado === "sin_promedio" ? 0 : c.promedio) * 1.15;
  const ancho = Math.min(100, (valor / tope) * 100);
  const marca = c.estado === "sin_promedio" || !(c.promedio > 0) ? null : Math.min(100, (c.promedio / tope) * 100);
  return (
    <div className="relative h-2.5 w-full rounded-full" style={{ background: PISTA }} aria-hidden="true">
      <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${ancho}%`, background: colorEstado(c) }} />
      {marca != null ? (
        <div className="absolute -top-1 -bottom-1 w-[2px] rounded bg-[#1D1D1B]" style={{ left: `calc(${marca}% - 1px)` }} />
      ) : null}
    </div>
  );
}

/** Barra simple de proporción (compras, platos). */
export function BarraSimple({ fraccion, color = TURQUESA }: { fraccion: number; color?: string }) {
  return (
    <div className="h-1.5 w-full rounded-full" style={{ background: PISTA }} aria-hidden="true">
      <div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, fraccion * 100))}%`, background: color }} />
    </div>
  );
}
