"use client";

// Inventario como una sola pantalla: arriba "¿cómo estoy?" (tablero) y abajo
// "¿qué hago?" (la lista de insumos). Lo de cada insumo vive en su Detalle; las
// vistas de todos los insumos (pérdidas, cambios) se abren desde "Más" y
// vuelven con "← Volver al inventario". El uso diario de todos ahora es la
// pantalla Historial (/cocina/historial). Arriba, dos pestañas: «Panel»
// primero (el tablero, ?vista=panel) y «Insumos» (el inventario de siempre,
// la predeterminada, sin ?vista). La vista abierta se refleja en ?vista=
// para que los enlaces viejos sigan funcionando.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { InsumosClient } from "./InsumosClient";
import { MermasClient } from "./MermasClient";
import { AuditoriaClient } from "./AuditoriaClient";
import { PanelClient } from "./PanelClient";

/** "alertas" ya no es una vista aparte: abre la lista filtrada en "Para pedir". */
export type Vista = "catalogo" | "panel" | "alertas" | "mermas" | "auditoria";
type VistaGeneral = "mermas" | "auditoria";

const TITULOS: Record<VistaGeneral, string> = {
  mermas: "Pérdidas",
  auditoria: "Cambios de stock",
};

export function InsumosTabs({
  vistaInicial,
  insumoInicial = null,
}: {
  vistaInicial: Vista;
  /** Abre la ficha de este insumo. */
  insumoInicial?: string | null;
}) {
  const router = useRouter();
  const [vista, setVista] = useState<Vista>(vistaInicial === "alertas" ? "catalogo" : vistaInicial);

  function ir(v: "catalogo" | "panel" | "uso" | VistaGeneral) {
    if (v === "uso") {
      router.push("/cocina/historial");
      return;
    }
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

  if (vista === "mermas" || vista === "auditoria") {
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
        {vista === "mermas" && <MermasClient />}
        {vista === "auditoria" && <AuditoriaClient />}
      </div>
    );
  }

  const pestanas: { id: "catalogo" | "panel"; label: string }[] = [
    { id: "panel", label: "Panel" },
    { id: "catalogo", label: "Insumos" },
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
      {vista === "panel" ? (
        <PanelClient />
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
