"use client";

import { useMemo, useState } from "react";
import { fmtPorc, textoInputDecimal } from "@/lib/decimal";
import { fmtUsd } from "@/lib/moneda";
import type { CocinaConfig } from "@/lib/types";
import { CAMPO_LABELS, type ConfigHistorialEntry } from "@/lib/data/cocinaConfigHistorial";

/**
 * Parámetros del costeo, uno solo para toda la pantalla (antes estaban en
 * Costeo y otra vez en Rentabilidad). Plegado: una línea con los valores; al
 * abrirlo, el editor, la calculadora de gastos y el historial de cambios.
 */
/** «recupera IVA» es sí/no (se guarda 1/0); los demás campos son %. */
function valorHistorial(campo: string, v: number | null): string | null {
  if (v === null) return null;
  if (campo === "recupera_iva_compras") return v ? "Sí" : "No";
  return `${v}%`;
}

export function Parametros({
  config,
  historial,
  saving,
  onSave,
}: {
  config: CocinaConfig;
  historial: ConfigHistorialEntry[];
  saving: boolean;
  onSave: (patch: Partial<CocinaConfig>) => Promise<boolean>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [verHistorial, setVerHistorial] = useState(false);
  const resumen = [
    `food cost ${config.foodCostObjetivoPorc}%`,
    `IVA ${config.ivaPorc}%`,
    `verde ≥ ${config.margenVerdeMin}%`,
    `amarillo ≥ ${config.margenAmarilloMin}%`,
    `gastos ${config.gastosOperativosPorc}%`,
  ].join(" · ");
  return (
    <section className="rounded-2xl bg-white ring-1 ring-marfil">
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="min-w-0">
          <span className="block font-display text-[10px] tracking-[0.3em] uppercase text-cacao-mute">
            Parámetros
          </span>
          <span className="block text-xs text-cacao-soft truncate">{resumen}</span>
        </span>
        <span className={`text-cacao-soft text-lg transition-transform ${abierto ? "rotate-180" : ""}`}>⌄</span>
      </button>
      {abierto && (
        <div className="border-t border-marfil p-4 space-y-4">
          <ConfigEditor
            initial={config}
            saving={saving}
            onSave={async (patch) => {
              if (await onSave(patch)) setAbierto(false);
            }}
          />
          {historial.length > 0 && (
            <div className="pt-3 border-t border-marfil">
              <button
                type="button"
                onClick={() => setVerHistorial((v) => !v)}
                className="text-xs uppercase tracking-widest text-cacao-soft hover:text-cacao"
              >
                {verHistorial ? "▼" : "▶"} Historial de cambios ({historial.length})
              </button>
              {verHistorial && (
                <ul className="mt-2 divide-y divide-marfil text-xs">
                  {historial.map((h) => (
                    <li key={h.id} className="py-1.5 grid grid-cols-12 gap-2 items-baseline">
                      <span className="col-span-4 text-cacao-mute">
                        {new Date(h.changedAt).toLocaleDateString("es-VE", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <span className="col-span-4 text-cacao">{CAMPO_LABELS[h.campo] ?? h.campo}</span>
                      <span className="col-span-4 text-cacao-soft text-right">
                        {valorHistorial(h.campo, h.valorAnterior) != null ? `${valorHistorial(h.campo, h.valorAnterior)} → ` : "→ "}
                        <strong className="text-cacao">{valorHistorial(h.campo, h.valorNuevo)}</strong>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ConfigEditor({
  initial,
  saving,
  onSave,
}: {
  initial: CocinaConfig;
  saving: boolean;
  onSave: (patch: Partial<CocinaConfig>) => void;
}) {
  const [foodCost, setFoodCost] = useState(String(initial.foodCostObjetivoPorc));
  const [gastos, setGastos] = useState(String(initial.gastosOperativosPorc));
  const [verde, setVerde] = useState(String(initial.margenVerdeMin));
  const [amarillo, setAmarillo] = useState(String(initial.margenAmarilloMin));
  const [iva, setIva] = useState(String(initial.ivaPorc));
  const [recuperaIva, setRecuperaIva] = useState(initial.recuperaIvaCompras);

  // El semáforo pinta: margen ≥ verde → verde; ≥ amarillo → amarillo; resto → rojo.
  // Para que la franja amarilla sea alcanzable, verde tiene que ser ≥ amarillo.
  // Si se guardaran al revés, "amarillo" nunca se mostraría.
  const verdeN = Number(verde);
  const amarilloN = Number(amarillo);
  const ordenInvalido =
    Number.isFinite(verdeN) &&
    Number.isFinite(amarilloN) &&
    verdeN < amarilloN;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <label className="text-sm text-cacao">
          Food cost objetivo %
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={foodCost}
            onChange={(e) => setFoodCost(e.target.value)}
            className="mt-1 w-full rounded-lg ring-1 ring-marfil px-3 py-2"
          />
          <span className="text-[10px] text-cacao-mute">
            Define el precio sugerido (costo / target).
          </span>
        </label>
        <label className="text-sm text-cacao">
          Gastos operativos %
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={gastos}
            onChange={(e) => setGastos(e.target.value)}
            className="mt-1 w-full rounded-lg ring-1 ring-marfil px-3 py-2"
          />
          <span className="text-[10px] text-cacao-mute">
            Para calcular utilidad neta.
          </span>
        </label>
        <label className="text-sm text-cacao">
          Verde · margen ≥ %
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={verde}
            onChange={(e) => setVerde(e.target.value)}
            className="mt-1 w-full rounded-lg ring-1 ring-marfil px-3 py-2"
          />
        </label>
        <label className="text-sm text-cacao">
          Amarillo · margen ≥ %
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={amarillo}
            onChange={(e) => setAmarillo(e.target.value)}
            className={`mt-1 w-full rounded-lg px-3 py-2 ring-1 ${
              ordenInvalido ? "ring-terracotta" : "ring-marfil"
            }`}
          />
          {ordenInvalido && (
            <span className="text-[10px] text-terracotta block mt-1">
              El amarillo no puede ser mayor que el verde.
            </span>
          )}
        </label>
        <label className="text-sm text-cacao">
          IVA carta %
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={iva}
            onChange={(e) => setIva(e.target.value)}
            className="mt-1 w-full rounded-lg ring-1 ring-marfil px-3 py-2"
          />
          <span className="text-[10px] text-cacao-mute">
            Aplicado al precio de carta. Default 16% (Venezuela).
          </span>
        </label>
      </div>
      <div className="text-sm text-cacao">
        ¿Recuperas el IVA de tus compras (contribuyente ordinario)?
        <div className="mt-1 flex gap-2">
          <button
            type="button"
            onClick={() => setRecuperaIva(true)}
            className={recuperaIva ? "rounded-lg bg-cacao text-white px-3 py-2 text-sm font-medium" : "rounded-lg ring-1 ring-marfil px-3 py-2 text-sm text-cacao"}
          >
            Sí
          </button>
          <button
            type="button"
            onClick={() => setRecuperaIva(false)}
            className={!recuperaIva ? "rounded-lg bg-cacao text-white px-3 py-2 text-sm font-medium" : "rounded-lg ring-1 ring-marfil px-3 py-2 text-sm text-cacao"}
          >
            No
          </button>
        </div>
        <span className="text-[10px] text-cacao-mute block mt-1">
          {recuperaIva
            ? "El costo de los insumos queda sin IVA, desde la próxima compra. Las ya guardadas no cambian. La base, el IVA y lo exento se anotan igual."
            : "El IVA entra en el costo del insumo, desde la próxima compra. Las ya guardadas no cambian. La base, el IVA y lo exento se anotan igual."}
        </span>
      </div>

      <GastosOperativosCalculator
        onAplicar={(porc) => setGastos(textoInputDecimal(porc))}
      />

      <div className="text-right">
        <button
          type="button"
          disabled={saving || ordenInvalido}
          onClick={() =>
            onSave({
              foodCostObjetivoPorc: Number(foodCost) || 0,
              gastosOperativosPorc: Number(gastos) || 0,
              margenVerdeMin: Number(verde) || 0,
              margenAmarilloMin: Number(amarillo) || 0,
              ivaPorc: Number(iva) || 0,
              recuperaIvaCompras: recuperaIva,
            })
          }
          className="rounded-lg bg-cacao text-white px-4 py-2 text-sm font-medium hover:bg-terracotta disabled:opacity-50"
        >
          {saving ? "Guardando..." : "Guardar parámetros"}
        </button>
      </div>
    </div>
  );
}

/**
 * Calculadora plegable para estimar el % de gastos operativos a partir de
 * los totales mensuales de gastos y ventas. Permite agregar varias líneas
 * de gastos (alquiler, sueldos, luz, etc.) y suma todo.
 */
function GastosOperativosCalculator({
  onAplicar,
}: {
  onAplicar: (porcentaje: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [lineas, setLineas] = useState<{ key: string; nombre: string; monto: string }[]>(
    [
      { key: "g1", nombre: "Alquiler", monto: "" },
      { key: "g2", nombre: "Sueldos", monto: "" },
      { key: "g3", nombre: "Luz / agua / gas", monto: "" },
    ],
  );
  const [ventasMensuales, setVentasMensuales] = useState("");

  const totalGastos = useMemo(
    () =>
      lineas.reduce((s, l) => {
        const n = Number(l.monto);
        return s + (Number.isFinite(n) && n > 0 ? n : 0);
      }, 0),
    [lineas],
  );
  const ventasNum = Number(ventasMensuales);
  const ventasValidas = Number.isFinite(ventasNum) && ventasNum > 0;
  const porcentaje =
    ventasValidas && totalGastos > 0 ? (totalGastos / ventasNum) * 100 : null;

  function addLinea() {
    setLineas((prev) => [
      ...prev,
      { key: Math.random().toString(36).slice(2, 8), nombre: "", monto: "" },
    ]);
  }
  function updateLinea(key: string, patch: Partial<{ nombre: string; monto: string }>) {
    setLineas((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    );
  }
  function removeLinea(key: string) {
    setLineas((prev) => prev.filter((l) => l.key !== key));
  }

  return (
    <section className="rounded-xl ring-1 ring-marfil bg-marfil-soft">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-3 p-3 text-left hover:bg-marfil transition-colors rounded-xl"
      >
        <div>
          <p className="font-display text-[10px] tracking-[0.3em] uppercase text-cacao-soft">
            Ayuda
          </p>
          <div className="text-sm font-medium text-cacao mt-0.5">
            Calcula tu % de gastos operativos
          </div>
          <p className="text-xs text-cacao-soft italic font-serif">
            Suma tus gastos fijos mensuales y divide entre tu venta promedio.
          </p>
        </div>
        <span
          className={`text-cacao-soft text-xl transition-transform ${
            open ? "rotate-180" : ""
          }`}
        >
          ⌄
        </span>
      </button>

      {open && (
        <div className="border-t border-marfil p-4 space-y-3">
          {/* Lista de gastos */}
          <div>
            <div className="font-display text-[10px] tracking-[0.3em] uppercase text-cacao-mute mb-2">
              Gastos mensuales (USD)
            </div>
            <div className="space-y-2">
              {lineas.map((l) => (
                <div key={l.key} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Concepto (ej: Alquiler)"
                    value={l.nombre}
                    onChange={(e) =>
                      updateLinea(l.key, { nombre: e.target.value })
                    }
                    className="col-span-7 rounded ring-1 ring-marfil px-3 py-1.5 text-sm bg-white"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={l.monto}
                    onChange={(e) =>
                      updateLinea(l.key, { monto: e.target.value })
                    }
                    className="col-span-4 rounded ring-1 ring-marfil px-3 py-1.5 text-sm text-right bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => removeLinea(l.key)}
                    className="col-span-1 text-cacao-soft hover:text-terracotta text-lg"
                    aria-label="Quitar"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addLinea}
              className="mt-2 text-[10px] uppercase tracking-widest text-cacao-soft hover:text-cacao"
            >
              + Agregar gasto
            </button>
            <div className="mt-2 text-right text-sm">
              <span className="text-cacao-mute">Total gastos: </span>
              <span className="text-cacao font-medium">
                {fmtUsd(totalGastos)}
              </span>
            </div>
          </div>

          {/* Ventas mensuales */}
          <label className="block">
            <div className="font-display text-[10px] tracking-[0.3em] uppercase text-cacao-mute mb-1">
              Ventas mensuales promedio (USD)
            </div>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Ej: 25000"
              value={ventasMensuales}
              onChange={(e) => setVentasMensuales(e.target.value)}
              className="w-full rounded ring-1 ring-marfil px-3 py-2 text-sm bg-white"
            />
            <span className="text-[10px] text-cacao-mute mt-1 block">
              Usa un promedio realista de los últimos 3 meses.
            </span>
          </label>

          {/* Resultado */}
          {porcentaje !== null ? (
            <div className="rounded-lg bg-white ring-1 ring-cacao p-3 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-cacao-mute">
                  Gastos operativos
                </div>
                <div className="text-2xl font-cinzel text-cacao">
                  {fmtPorc(porcentaje)}
                </div>
                <div className="text-[10px] text-cacao-soft italic font-serif mt-0.5">
                  {fmtUsd(totalGastos)} ÷ {fmtUsd(ventasNum)} × 100
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAplicar(porcentaje)}
                className="rounded-lg bg-cacao text-white px-4 py-2 text-sm font-medium hover:bg-terracotta"
              >
                Aplicar a gastos %
              </button>
            </div>
          ) : (
            <div className="text-xs text-cacao-mute italic font-serif">
              Ingresa los gastos y la venta mensual para ver el porcentaje.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
