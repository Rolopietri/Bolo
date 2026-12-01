"use client";

// Eliminar un insumo sin perder historial. Al abrir se mira dónde se usa:
//  · sin uso → «Eliminar» lo borra de verdad (con confirmación clara);
//  · con uso → no se borra: dice dónde está (recetas incluidas, para quitarlo
//    de ahí primero si se quiere) y ofrece desactivarlo, que lo saca de listas
//    y selectores pero conserva el historial.
// Si no se puede comprobar el uso, tampoco se borra.

import { useEffect, useState } from "react";
import { deleteInsumo, usoInsumo } from "@/lib/data/cocina";
import { evaluarEliminar, type DecisionEliminar, type UsoInsumo } from "@/lib/insumo-eliminar";
import { displayCantidad } from "@/lib/units";
import { stockFisicoTotal, type Insumo } from "@/lib/types";

export function EliminarInsumoDialog({
  insumo,
  onClose,
  onEliminado,
  onDesactivar,
  /** Solo para pruebas visuales: uso ya conocido, sin consultar. */
  usoInicial,
}: {
  insumo: Insumo;
  onClose: () => void;
  onEliminado: (id: string) => void;
  onDesactivar: (id: string) => void;
  usoInicial?: UsoInsumo | null;
}) {
  const [uso, setUso] = useState<UsoInsumo | null>(usoInicial ?? null);
  const [cargando, setCargando] = useState(usoInicial === undefined);
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (usoInicial !== undefined) return;
    let vivo = true;
    usoInsumo(insumo.id)
      .then((u) => vivo && setUso(u))
      .catch(() => vivo && setUso(null))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [insumo.id, usoInicial]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !borrando && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, borrando]);

  const decision: DecisionEliminar | null = cargando ? null : evaluarEliminar(uso);
  const stock = stockFisicoTotal(insumo);

  async function borrar() {
    setBorrando(true);
    setError(null);
    try {
      await deleteInsumo(insumo.id);
      onEliminado(insumo.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo eliminar");
      setBorrando(false);
    }
  }

  const boton = "inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-medium";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Eliminar ${insumo.nombre}`}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-cacao/40 p-3 backdrop-blur-sm sm:items-center"
      onClick={() => !borrando && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl ring-1 ring-marfil"
      >
        <h2 className="font-cinzel text-lg tracking-[0.06em] text-cacao">
          {decision?.estado === "con_uso"
            ? `${insumo.nombre} tiene historial`
            : `¿Eliminar ${insumo.nombre}?`}
        </h2>

        {cargando && <p className="mt-3 text-sm text-cacao-soft">Mirando dónde se usa…</p>}

        {decision?.estado === "libre" && (
          <div className="mt-3 space-y-2 text-sm text-cacao-soft">
            <p>
              No está en ninguna receta ni tiene compras, procesamientos ni ventas.
              Se <strong className="text-cacao">borra del todo</strong> y no se puede deshacer.
            </p>
            {stock > 0 && (
              <p className="text-xs">
                Tiene {displayCantidad(stock, insumo.unidadBase)} en stock: salen del inventario con él.
              </p>
            )}
          </div>
        )}

        {decision?.estado === "con_uso" && (
          <div className="mt-3 space-y-2 text-sm text-cacao-soft">
            <p>No se borra, para no perder lo que ya pasó. Se usa en:</p>
            <ul className="space-y-1 rounded-xl bg-marfil-soft px-3 py-2 text-cacao">
              {decision.bloqueos.map((b) => (
                <li key={b.clave} className="text-[13px]">
                  {b.texto}
                </li>
              ))}
            </ul>
            <p className="text-xs">
              {decision.bloqueos.some((b) => b.clave === "recetas")
                ? "Si quieres borrarlo de verdad, quítalo primero de esas recetas. "
                : ""}
              {insumo.activo ? (
                <>
                  Mientras, <strong className="text-cacao">desactívalo</strong>: no sale en listas
                  ni selectores, y el historial lo sigue mostrando. Lo reactivas cuando quieras.
                </>
              ) : (
                "Ya está desactivado: no sale en listas ni selectores y el historial lo conserva."
              )}
            </p>
          </div>
        )}

        {decision?.estado === "desconocido" && (
          <p className="mt-3 text-sm text-cacao-soft">
            No pude comprobar si tiene historial, así que no lo borro.
            {insumo.activo && (
              <>
                {" "}Puedes <strong className="text-cacao">desactivarlo</strong>: se oculta y no se
                pierde nada.
              </>
            )}
          </p>
        )}

        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-terracotta/10 px-3 py-2 text-xs text-terracotta">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={borrando}
            className={`${boton} text-cacao ring-1 ring-marfil hover:bg-marfil-soft`}
          >
            Cancelar
          </button>
          {decision && decision.estado !== "libre" && insumo.activo && (
            <button
              type="button"
              onClick={() => onDesactivar(insumo.id)}
              className={`${boton} bg-cacao text-white hover:bg-terracotta`}
            >
              Desactivar
            </button>
          )}
          {decision?.estado === "libre" && (
            <button
              type="button"
              onClick={borrar}
              disabled={borrando}
              className={`${boton} bg-terracotta text-white hover:opacity-90 disabled:opacity-50`}
            >
              {borrando ? "Eliminando…" : "Sí, eliminar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
