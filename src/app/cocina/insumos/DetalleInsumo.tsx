"use client";

// Detalle de un insumo en una sola página: arriba, el resumen de uso (cuánto se
// usa por día); debajo, si el insumo se procesa, cada procesamiento con su
// merma contada en palabras. Sin números de dinero: esta área es para entender
// el movimiento del insumo, no su costo.

import { useEffect } from "react";
import { stockFisicoTotal, type Insumo } from "@/lib/types";
import { displayCantidad } from "@/lib/units";
import { UsoDiarioClient } from "./UsoDiarioClient";
import { ProcesamientosClient } from "./ProcesamientosClient";
import { EnUsoMovimientos } from "./EnUsoMovimientos";
import { SustitutosSugeridos } from "./SustitutosSugeridos";

export function DetalleInsumo({
  insumo,
  onClose,
  onDesactivar,
  onEliminar,
}: {
  insumo: Insumo;
  onClose: () => void;
  /** Oculta el insumo del inventario sin borrarlo (se puede reactivar). */
  onDesactivar?: () => void;
  /** Abre el diálogo de eliminar: borra si no tiene uso; si lo tiene, ofrece desactivar. */
  onEliminar?: () => void;
}) {
  // Escape cierra; el fondo no se desplaza mientras está abierto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle de ${insumo.nombre}`}
      className="fixed inset-0 z-50 flex justify-center bg-cacao/40 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-3xl flex-col overflow-hidden bg-white shadow-xl sm:rounded-2xl"
      >
        <header className="border-b border-marfil px-5 pt-5 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-cinzel text-xl text-cacao truncate">{insumo.nombre}</h2>
              <p className="text-xs text-cacao-soft">
                {insumo.seProcesa ? (
                  <>
                    Crudo {displayCantidad(insumo.stockTotal, insumo.unidadBase)}
                    {" · "}
                    procesado {displayCantidad(insumo.stockProcesado ?? 0, insumo.unidadBase)}
                    {" · "}
                    total {displayCantidad(stockFisicoTotal(insumo), insumo.unidadBase)}
                  </>
                ) : insumo.seUsaPorLotes || (insumo.stockProcesado ?? 0) > 0 ? (
                  <>
                    Almacén {displayCantidad(insumo.stockTotal, insumo.unidadBase)}
                    {" · "}
                    en uso {displayCantidad(insumo.stockProcesado ?? 0, insumo.unidadBase)}
                    {" · "}
                    total {displayCantidad(stockFisicoTotal(insumo), insumo.unidadBase)}
                  </>
                ) : (
                  <>
                    {insumo.unidadCompra} · stock {displayCantidad(insumo.stockTotal, insumo.unidadBase)}
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="grid size-10 shrink-0 place-items-center rounded-full text-cacao-soft hover:bg-marfil-soft hover:text-cacao"
            >
              ✕
            </button>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Explicación de la merma, arriba del todo y discreta (solo si se procesa). */}
          {insumo.seProcesa && (
            <p className="-mt-1 text-[11px] leading-relaxed text-cacao-mute">
              Cada vez que procesas {insumo.nombre}, una parte se reduce: eso es
              la merma.
              {insumo.mermaCoccionPorc != null ? (
                <> Lo normal en tu caso es una merma de {insumo.mermaCoccionPorc}%.</>
              ) : null}
            </p>
          )}

          {/* Si se acabó o no alcanza: sugerencia de reemplazo, opcional. */}
          <SustitutosSugeridos soloInsumoId={insumo.id} />

          {/* Resumen de uso (sin dinero en la ficha). */}
          <section>
            <h3 className="mb-3 font-display text-xs uppercase tracking-[0.3em] text-cacao-mute">
              Historial
            </h3>
            <UsoDiarioClient insumoInicial={insumo.id} fijo />
          </section>

          {(insumo.seUsaPorLotes || (insumo.stockProcesado ?? 0) > 0) && !insumo.seProcesa && (
            <EnUsoMovimientos insumoId={insumo.id} unidadBase={insumo.unidadBase} />
          )}

          {/* Procesamientos y merma, solo si el insumo se procesa. */}
          {insumo.seProcesa && (
            <section>
              <h3 className="mb-3 font-display text-xs uppercase tracking-[0.3em] text-cacao-mute">
                Procesamientos
              </h3>
              <ProcesamientosClient insumo={insumo} />
            </section>
          )}

          {(onDesactivar || onEliminar) && (
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-marfil pt-3">
              {onDesactivar ? (
                <button
                  type="button"
                  onClick={onDesactivar}
                  className="min-h-10 text-[11px] uppercase tracking-widest text-cacao-soft hover:text-cacao"
                  title="Ocultarlo del inventario sin borrar su historial. Se puede reactivar desde Más → Ver inactivos."
                >
                  Desactivar
                </button>
              ) : (
                <span />
              )}
              {onEliminar && (
                <button
                  type="button"
                  onClick={onEliminar}
                  className="min-h-10 rounded-lg px-3 text-[11px] font-medium uppercase tracking-widest text-terracotta ring-1 ring-terracotta/40 hover:bg-terracotta/10"
                  title="Borrarlo del todo si no tiene historial; si lo tiene, te dice dónde se usa"
                >
                  Eliminar insumo
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
