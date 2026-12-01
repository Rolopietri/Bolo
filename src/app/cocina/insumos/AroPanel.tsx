"use client";

// Aro del Panel: un círculo con trazo en uno o dos tonos, y nombre y cantidad
// SIEMPRE dentro. El texto se mide, se parte en líneas y se achica según el
// diámetro (ver `ajustarTextoAro`); el nombre completo va en title y aria-label.

import { ajustarTextoAro } from "@/lib/tablero-en-uso";

export const TURQUESA = "#57B98F";
export const VERDE_OSCURO = "#2F7A49";
export const NARANJA = "#F15A24";
const ANILLO = "#EFECE4";
const R = 54;
const SW = 10;
const C = 2 * Math.PI * R;

export type Tramo = { fraccion: number; color: string };

export function AroPanel({
  nombre,
  cantidad,
  size,
  tramos,
  sinNombre,
  colorCantidad = VERDE_OSCURO,
}: {
  nombre: string;
  cantidad: string;
  size: number;
  /** Trazo en orden, desde las 12 en punto. Las fracciones suman como máximo 1. */
  tramos: Tramo[];
  /** Detalle grande: solo la cantidad adentro, el nombre va al lado. */
  sinNombre?: boolean;
  colorCantidad?: string;
}) {
  const s = Math.max(40, size);
  const texto = ajustarTextoAro(nombre, cantidad, s, !sinNombre);
  const titulo = `${nombre}: ${cantidad}`;
  const visibles = tramos.filter((t) => t.fraccion > 0.0001);
  const cap = visibles.length > 1 ? "butt" : "round";
  // Dónde empieza cada tramo (fracción acumulada de los anteriores).
  const inicios = visibles.map((_, i) => visibles.slice(0, i).reduce((a, t) => a + t.fraccion, 0));
  return (
    <div title={titulo} className="min-w-0 max-w-full" style={{ width: s, flex: `0 0 ${s}px` }}>
      <svg viewBox="0 0 140 140" width={s} height={s} className="block max-w-full" role="img" aria-label={titulo}>
        <circle cx={70} cy={70} r={R} fill="#fff" stroke={ANILLO} strokeWidth={SW} />
        {visibles.map((t, i) => {
          const giro = -90 + inicios[i] * 360;
          return (
            <circle
              key={i}
              cx={70}
              cy={70}
              r={R}
              fill="none"
              stroke={t.color}
              strokeWidth={SW}
              strokeLinecap={cap}
              strokeDasharray={`${C * Math.min(1, t.fraccion)} ${C}`}
              transform={`rotate(${giro} 70 70)`}
            />
          );
        })}
        {texto.nombre.map((l, j) => (
          <text
            key={j}
            x={70}
            y={texto.yNombre[j]}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#1d1d1b"
            style={{ fontSize: texto.fsNombre, fontWeight: 700 }}
          >
            {l}
          </text>
        ))}
        <text
          x={70}
          y={texto.yCantidad}
          textAnchor="middle"
          dominantBaseline="central"
          fill={colorCantidad}
          style={{ fontSize: texto.fsCantidad, fontWeight: 700 }}
        >
          {texto.cantidad}
        </text>
      </svg>
    </div>
  );
}
