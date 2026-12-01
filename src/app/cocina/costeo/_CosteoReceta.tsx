"use client";

import { useState } from "react";
import { fmtPorc, limpiarDecimal, textoInputDecimal } from "@/lib/decimal";
import { fmtUsd } from "@/lib/moneda";
import { precioConIva, precioSinIva, type CocinaConfig, type Receta } from "@/lib/types";
import { foodCostDePrecio, probarFoodCost } from "@/lib/costeo-receta";

/**
 * Cambiar el costeo de UNA receta, viniendo de su calculadora: el precio al
 * food cost elegido ya viene puesto, así que basta con «Guardar precio». Se
 * puede retocar (con o sin IVA) y el food cost se recalcula mientras escribes.
 */
export function CosteoReceta({
  receta,
  costoPorPorcion,
  foodCostPorc,
  config,
  onGuardar,
}: {
  receta: Receta;
  costoPorPorcion: number;
  foodCostPorc: number;
  config: CocinaConfig;
  onGuardar: (precioSinIvaUsd: number) => Promise<boolean>;
}) {
  const inicial = probarFoodCost(costoPorPorcion, foodCostPorc, config)?.precio ?? null;
  const [texto, setTexto] = useState(textoInputDecimal(inicial));
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const precio = Number(texto);
  const valido = Number.isFinite(precio) && precio > 0;
  const fc = valido ? foodCostDePrecio(costoPorPorcion, precio) : null;
  const actual = receta.precioSugeridoUsd && receta.precioSugeridoUsd > 0 ? receta.precioSugeridoUsd : null;

  async function guardar() {
    if (!valido) return;
    setGuardando(true);
    const ok = await onGuardar(Math.round(precio * 100) / 100);
    setGuardando(false);
    if (ok) setGuardado(true);
  }

  return (
    <section className="rounded-2xl bg-white ring-1 ring-cacao p-4" aria-label={`Costeo de ${receta.nombre}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="min-w-0 truncate font-medium text-cacao">{receta.nombre}</h2>
        <span className="shrink-0 text-xs text-cacao-soft tabular-nums">Costo {fmtUsd(costoPorPorcion)}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-[10px] uppercase tracking-widest text-cacao-mute">Precio sin IVA</span>
          <input
            inputMode="decimal"
            value={texto}
            onChange={(e) => {
              setGuardado(false);
              setTexto(limpiarDecimal(e.target.value));
            }}
            className="mt-1 w-full rounded-lg ring-1 ring-marfil px-3 py-2 text-lg font-bold text-cacao tabular-nums focus:ring-cacao focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[10px] uppercase tracking-widest text-cacao-mute">Con IVA {config.ivaPorc}%</span>
          <input
            inputMode="decimal"
            value={valido ? textoInputDecimal(precioConIva(precio, config.ivaPorc)) : ""}
            onChange={(e) => {
              setGuardado(false);
              const c = Number(limpiarDecimal(e.target.value));
              setTexto(Number.isFinite(c) && c > 0 ? textoInputDecimal(precioSinIva(c, config.ivaPorc)) : "");
            }}
            className="mt-1 w-full rounded-lg ring-1 ring-marfil px-3 py-2 text-lg text-cacao tabular-nums focus:ring-cacao focus:outline-none"
          />
        </label>
      </div>
      <p className="mt-2 text-xs text-cacao-soft tabular-nums">
        Food cost {fmtPorc(fc)}
        {valido && <> · ganas {fmtUsd(precio - costoPorPorcion)} por plato</>}
        {actual != null && <> · antes {fmtUsd(actual)}</>}
      </p>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          disabled={!valido || guardando || guardado}
          onClick={guardar}
          className="rounded-lg bg-cacao text-white px-4 py-2 text-sm font-medium hover:bg-terracotta disabled:opacity-60"
        >
          {guardando ? "Guardando..." : guardado ? "Guardado ✓" : "Guardar precio"}
        </button>
      </div>
    </section>
  );
}
