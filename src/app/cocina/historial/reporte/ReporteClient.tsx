"use client";

// Vista previa tipo PDF del Historial. Es la misma hoja que se imprime: con
// «Imprimir / Guardar PDF» el navegador abre su diálogo (destino «Guardar como
// PDF» para el archivo). Sin librerías: @media print + window.print().

import { useMemo } from "react";
import Link from "next/link";
import { useJornadaHoy } from "@/components/JornadaProvider";
import { ErrorCarga } from "@/components/ErrorCarga";
import { restarDiasISO } from "@/lib/stock-liviano";
import {
  queryHistorial,
  textoRango,
  textoSecciones,
  validarRango,
  type Filtro,
  type Periodo,
  type Rango,
} from "@/lib/historial";
import { useDatosHistorial } from "../_datos";
import {
  Comparativa,
  ContenidoDia,
  ResumenDia,
  TotalesPeriodo,
  comparacionesDelDia,
  fDia,
  fechaLarga,
} from "../_Reporte";

export function ReporteClient({
  fecha,
  periodoInicial,
  desde,
  hasta,
  filtro,
}: {
  fecha?: string;
  periodoInicial: Periodo;
  desde?: string;
  hasta?: string;
  filtro: Filtro;
}) {
  const hoy = useJornadaHoy();
  const libre = desde && hasta && validarRango(desde, hasta, hoy) === null ? { desde, hasta } : null;
  const periodo: Periodo | null = libre ? null : periodoInicial;
  const rango: Rango = libre ?? { desde: restarDiasISO(hoy, periodoInicial - 1), hasta: hoy };
  // El reporte de un día compara contra el promedio del período del que vino:
  // si el día quedó fuera de ese período, se amplía para incluirlo.
  const contexto: Rango = fecha
    ? { desde: fecha < rango.desde ? fecha : rango.desde, hasta: fecha > rango.hasta ? fecha : rango.hasta }
    : rango;
  const { cargando, error, reintentar, insumoPorId, dias, insumosPorDia, insumosUsd } = useDatosHistorial(
    contexto.desde,
    contexto.hasta,
  );
  const cmps = useMemo(() => comparacionesDelDia(dias), [dias]);
  const rangoTexto = textoRango(contexto, periodo && contexto.desde === rango.desde ? periodo : null);
  const volver = `/cocina/historial${queryHistorial({ periodo, rango, filtro })}`;
  const titulo = fecha ? `Reporte del día · ${fDia(fecha, hoy)}${fecha === hoy ? ` ${fechaLarga(fecha)}` : ""}` : `Reporte · ${rangoTexto}`;

  function imprimir() {
    const antes = document.title;
    document.title = fecha ? `Historial ${fecha}` : `Historial ${contexto.desde} a ${contexto.hasta}`;
    window.print();
    document.title = antes;
  }

  if (error) return <ErrorCarga que="el reporte" detalle={error} onReintentar={reintentar} />;

  const diasMostrar = fecha ? dias.filter((d) => d.fecha === fecha) : dias;

  return (
    <div>
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          body { background: #fff !important; }
          body > *:not(main) { display: none !important; }
          main { max-width: none !important; padding: 0 !important; }
          .hoja-reporte * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link
          href={volver}
          className="inline-flex items-center rounded-full px-4 py-1.5 text-xs font-semibold text-cacao ring-1 ring-marfil hover:bg-marfil-soft"
        >
          ← Volver
        </Link>
        <button
          type="button"
          onClick={imprimir}
          disabled={cargando}
          className="inline-flex items-center rounded-full bg-terracotta px-4 py-1.5 text-xs font-semibold text-white hover:bg-terracotta-deep disabled:opacity-50"
        >
          Imprimir / Guardar PDF
        </button>
        <p className="w-full text-[11px] text-cacao-mute">
          Para guardar el archivo, en el diálogo de impresión elige «Guardar como PDF» como destino.
        </p>
      </div>

      <article className="hoja-reporte space-y-5 rounded-2xl bg-white p-3 ring-1 ring-marfil sm:p-5 print:rounded-none print:p-0 print:ring-0">
        <header>
          <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">Historial de cocina</div>
          <h1 className="font-cinzel text-2xl leading-tight text-cacao first-letter:uppercase">{titulo}</h1>
          <p className="text-xs text-cacao-soft">
            {fecha ? `Comparado con ${rangoTexto}` : rangoTexto.replace(/^(\w)/, (m) => m.toUpperCase())} · {textoSecciones(filtro)}
          </p>
        </header>

        {cargando ? (
          <p className="py-10 text-center text-cacao-soft">Cargando…</p>
        ) : (
          <>
            <Comparativa
              dias={dias}
              filtro={filtro}
              hoy={hoy}
              referencia={fecha ?? contexto.hasta}
              rangoTexto={rangoTexto}
              insumosUsd={insumosUsd}
            />
            {fecha ? null : <TotalesPeriodo dias={dias} insumosUsd={insumosUsd} insumosPorDia={insumosPorDia} filtro={filtro} />}
            <div className="space-y-4">
              {diasMostrar.map((d) => {
                const filasInsumo = insumosPorDia.get(d.fecha) ?? [];
                const vacio = !d.hayMovimiento && filasInsumo.length === 0;
                const cmp = cmps.get(d.fecha);
                return (
                  <section key={d.fecha} className="space-y-2">
                    {fecha ? null : (
                      <h2 className="break-after-avoid border-b border-marfil pb-1 font-cinzel text-lg text-cacao first-letter:uppercase">
                        {fDia(d.fecha, hoy)}
                        {vacio ? <span className="ml-3 font-sans text-xs text-cacao-mute">sin movimientos</span> : null}
                      </h2>
                    )}
                    {fecha && cmp ? (
                      <ResumenDia dia={d} filasInsumo={filasInsumo} cmp={cmp} filtro={filtro} />
                    ) : null}
                    {vacio && !fecha ? null : (
                      <ContenidoDia
                        dia={d}
                        filasInsumo={filasInsumo}
                        cmp={cmps.get(d.fecha)!}
                        insumoPorId={insumoPorId}
                        filtro={filtro}
                        enlaces={false}
                      />
                    )}
                  </section>
                );
              })}
            </div>
          </>
        )}
      </article>
    </div>
  );
}
