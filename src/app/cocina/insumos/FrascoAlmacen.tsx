"use client";

// Frasco del Almacén: cuerpo de línea, sin sombra. El llenado sale de
// `llenadoFrasco` (lleno = 3 × referencia). La rayita marca esa referencia,
// a 1/3 de la altura. Por debajo, el mismo tono que «por pedir».
// El nombre se parte y se achica para quedar en el ancho; el completo va en
// title y aria-label.

import { useId } from "react";
import { ajustarTextoFrasco, llenadoFrasco } from "@/lib/tablero-en-uso";
import { TURQUESA, VERDE_OSCURO } from "./AroPanel";

/** El mismo rojo que el texto «n por pedir» de la categoría. */
export const ALERTA_PEDIR = "#D64534";

const TRAZO = "#1D1D1B";
const VB_W = 80;
const BODY_X = 8;
const BODY_Y = 22;
const BODY_W = 64;
const BODY_H = 68;
const BODY_BOTTOM = BODY_Y + BODY_H;
/** La referencia es 1/3 del frasco lleno. */
const LINEA_Y = BODY_BOTTOM - BODY_H / 3;

export function FrascoAlmacen({
  nombre,
  cantidad,
  stock,
  referencia,
  ancho,
}: {
  nombre: string;
  cantidad: string;
  stock: number;
  referencia: number | null;
  ancho: number;
}) {
  const clipId = `frasco-${useId().replace(/:/g, "")}`;
  const w = Math.max(64, ancho);
  const lleno = llenadoFrasco(stock, referencia);
  const texto = ajustarTextoFrasco(nombre, cantidad, w);
  const etiqueta = `${nombre}: ${cantidad}`;
  const fillH = BODY_H * lleno.fill;
  const colorFill = lleno.alerta ? ALERTA_PEDIR : TURQUESA;
  return (
    <div title={etiqueta} aria-label={etiqueta} role="img" className="min-w-0" style={{ width: w, flex: `0 0 ${w}px` }}>
      <svg viewBox={`0 0 ${VB_W} 96`} width={w} className="block max-w-full" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <rect x={BODY_X} y={BODY_Y} width={BODY_W} height={BODY_H} rx={10} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect x={BODY_X} y={BODY_Y} width={BODY_W} height={BODY_H} fill="#fff" />
          {lleno.fill > 0 ? (
            <rect x={BODY_X} y={BODY_BOTTOM - fillH} width={BODY_W} height={fillH + 0.5} fill={colorFill} />
          ) : null}
        </g>
        <rect x={22} y={8} width={36} height={7} rx={2} fill="none" stroke={TRAZO} strokeWidth={1.5} />
        <path d={`M26 15 V22 M54 15 V22`} fill="none" stroke={TRAZO} strokeWidth={1.5} />
        <rect x={BODY_X} y={BODY_Y} width={BODY_W} height={BODY_H} rx={10} fill="none" stroke={TRAZO} strokeWidth={1.5} />
        {lleno.marca ? (
          <line x1={BODY_X + 5} x2={BODY_X + BODY_W - 5} y1={LINEA_Y} y2={LINEA_Y} stroke={TRAZO} strokeWidth={1} />
        ) : null}
      </svg>
      <div aria-hidden="true" className="mt-0.5 text-center font-bold leading-tight text-cacao">
        {texto.nombre.map((l, j) => (
          <div key={j} className="whitespace-nowrap" style={{ fontSize: texto.fsNombre }}>
            {l}
          </div>
        ))}
        <div className="whitespace-nowrap" style={{ fontSize: texto.fsCantidad, color: lleno.alerta ? ALERTA_PEDIR : VERDE_OSCURO }}>
          {texto.cantidad}
        </div>
      </div>
    </div>
  );
}
