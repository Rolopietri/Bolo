"use client";

// Inventario como una sola pantalla: arriba "¿cómo estoy?" (tablero) y abajo
// "¿qué hago?" (la lista de insumos). Lo de cada insumo vive en su Detalle; las
// vistas de todos los insumos (uso diario, pérdidas, cambios) se abren desde
// "Más" y vuelven con "← Volver al inventario". Arriba, dos pestañas: «Todo lo
// creado» (el inventario de siempre, la predeterminada) y «En uso» (el tablero
// de lo que está listo en la estación). La vista abierta se refleja en ?vista=
// para que los enlaces viejos sigan funcionando.
import { useState } from "react";
import { InsumosClient } from "./InsumosClient";
import { MermasClient } from "./MermasClient";
import { AuditoriaClient } from "./AuditoriaClient";
import { UsoDiarioClient } from "./UsoDiarioClient";
import { EnUsoClient } from "./EnUsoClient";

/** "alertas" ya no es una vista aparte: abre la lista filtrada en "Para pedir". */
export type Vista = "catalogo" | "en-uso" | "uso" | "alertas" | "mermas" | "auditoria";
type VistaGeneral = "uso" | "mermas" | "auditoria";

const TITULOS: Record<VistaGeneral, string> = {
  uso: "Uso diario de todos los insumos",
  mermas: "Pérdidas de todos los insumos",
  auditoria: "Cambios de stock de todos los insumos",
};

export function InsumosTabs({
  vistaInicial,
  insumoInicial = null,
}: {
  vistaInicial: Vista;
  /** Con vista "uso", abre el uso diario de este insumo; si no, su fila. */
  insumoInicial?: string | null;
}) {
  const [vista, setVista] = useState<Vista>(vistaInicial === "alertas" ? "catalogo" : vistaInicial);

  function ir(v: "catalogo" | "en-uso" | VistaGeneral) {
    setVista(v);
    try {
      const url = new URL(window.location.href);
      if (v === "catalogo") url.searchParams.delete("vista");
      else url.searchParams.set("vista", v);
      url.searchParams.delete("insumo");
      window.history.replaceState(null, "", url);
    } catch {
      // sin URL no pasa nada: la vista ya cambió
    }
    window.scrollTo({ top: 0 });
  }

  if (vista === "uso" || vista === "mermas" || vista === "auditoria") {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-marfil pb-3">
          <h2 className="font-cinzel text-xl text-cacao">{TITULOS[vista]}</h2>
          <button
            type="button"
            onClick={() => ir("catalogo")}
            className="text-xs uppercase tracking-widest text-cacao-soft hover:text-cacao"
          >
            ← Volver al inventario
          </button>
        </div>
        {vista === "uso" && (
          <UsoDiarioClient insumoInicial={vistaInicial === "uso" ? insumoInicial : null} />
        )}
        {vista === "mermas" && <MermasClient />}
        {vista === "auditoria" && <AuditoriaClient />}
      </div>
    );
  }

  const pestanas: { id: "catalogo" | "en-uso"; label: string }[] = [
    { id: "catalogo", label: "Todo lo creado" },
    { id: "en-uso", label: "En uso" },
  ];

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Insumos" className="flex gap-6 border-b border-marfil">
        {pestanas.map((p) => {
          const activa = vista === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={activa}
              onClick={() => ir(p.id)}
              className={`-mb-px min-h-[40px] border-b-2 px-0.5 text-xs font-bold uppercase tracking-widest ${
                activa ? "border-cacao text-cacao" : "border-transparent text-cacao-soft hover:text-cacao"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      {vista === "en-uso" ? (
        <EnUsoClient />
      ) : (
        <InsumosClient
          insumoInicial={vistaInicial === "catalogo" ? insumoInicial : null}
          filtroInicial={vistaInicial === "alertas" ? "pedir" : null}
          onVerGeneral={ir}
        />
      )}
    </div>
  );
}
