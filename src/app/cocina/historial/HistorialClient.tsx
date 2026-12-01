"use client";

// Historial (antes «Uso diario»): un resumen por día. Cada día es una sección
// plegable con sus cifras clave y un botón «Ver reporte del día», que abre la
// vista previa del PDF (el reporte gráfico completo, con el dibujo del Panel de
// cocina) para decidir ahí si se imprime o se guarda.
//
// Período: 7 / 14 / 30 días o un rango libre «Desde – Hasta». Qué ver: una
// selección múltiple de partes (sin marcar = todo).
// La comparativa: cada día contra el promedio de los días con movimiento del
// período; los colores y el umbral (±25 %) viven en src/lib/historial.ts.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useJornadaHoy } from "@/components/JornadaProvider";
import { ErrorCarga } from "@/components/ErrorCarga";
import { ChevronIcon, DownloadIcon } from "@/components/icons";
import { restarDiasISO } from "@/lib/stock-liviano";
import {
  PERIODOS,
  SECCIONES,
  queryHistorial,
  textoRango,
  validarRango,
  type Filtro,
  type Periodo,
  type Rango,
  type SeccionHistorial,
} from "@/lib/historial";
import { pillClass } from "@/lib/ui";
import { fmtUsd } from "@/lib/moneda";
import { ChipComparacion } from "./_Graficos";
import { useDatosHistorial } from "./_datos";
import {
  Comparativa,
  ResumenDia,
  TotalesPeriodo,
  comparacionesDelDia,
  fDia,
  fechaLarga,
  fmtN,
} from "./_Reporte";

export function HistorialClient({
  periodoInicial = 14,
  desdeInicial,
  hastaInicial,
  filtroInicial = [],
}: {
  periodoInicial?: Periodo;
  /** Rango libre que vino en la URL (?desde=&hasta=). Gana sobre el período. */
  desdeInicial?: string;
  hastaInicial?: string;
  filtroInicial?: Filtro;
}) {
  const hoy = useJornadaHoy();
  const libreInicial =
    desdeInicial && hastaInicial && validarRango(desdeInicial, hastaInicial, hoy) === null
      ? { desde: desdeInicial, hasta: hastaInicial }
      : null;
  const [periodo, setPeriodo] = useState<Periodo | null>(libreInicial ? null : periodoInicial);
  const [libre, setLibre] = useState<Rango>(libreInicial ?? { desde: restarDiasISO(hoy, 13), hasta: hoy });
  const [desdeTxt, setDesdeTxt] = useState(libre.desde);
  const [hastaTxt, setHastaTxt] = useState(libre.hasta);
  const [errorRango, setErrorRango] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>(filtroInicial);
  const [abiertos, setAbiertos] = useState<Record<string, boolean> | null>(null);

  const rango: Rango = periodo ? { desde: restarDiasISO(hoy, periodo - 1), hasta: hoy } : libre;
  const rangoTexto = textoRango(rango, periodo);
  const { cargando, error, reintentar, dias, insumosPorDia, insumosUsd } = useDatosHistorial(
    rango.desde,
    rango.hasta,
  );
  const cmps = useMemo(() => comparacionesDelDia(dias), [dias]);

  // Abiertos por defecto: el último día del rango y el último día con ventas.
  const abiertosEf = useMemo(() => {
    if (abiertos) return abiertos;
    const ultimo = dias.find((d) => d.platos > 0);
    return { [rango.hasta]: true, ...(ultimo ? { [ultimo.fecha]: true } : {}) } as Record<string, boolean>;
  }, [abiertos, dias, rango.hasta]);

  function cambiarUrl(p: Periodo | null, r: Rango, f: Filtro) {
    try {
      const url = new URL(window.location.href);
      for (const k of ["dias", "desde", "hasta", "seccion", "fecha"]) url.searchParams.delete(k);
      const q = new URLSearchParams(queryHistorial({ periodo: p, rango: r, filtro: f }));
      q.forEach((v, k) => url.searchParams.set(k, v));
      window.history.replaceState(null, "", url);
    } catch {
      // sin URL no pasa nada
    }
  }

  function elegirPeriodo(p: Periodo) {
    if (p === periodo) return;
    setAbiertos(null);
    setErrorRango(null);
    setPeriodo(p);
    cambiarUrl(p, rango, filtro);
  }

  function elegirRango() {
    if (periodo === null) return;
    // Parte del período que se estaba viendo.
    setLibre(rango);
    setDesdeTxt(rango.desde);
    setHastaTxt(rango.hasta);
    setErrorRango(null);
    setAbiertos(null);
    setPeriodo(null);
    cambiarUrl(null, rango, filtro);
  }

  function cambiarFecha(que: "desde" | "hasta", valor: string) {
    const d = que === "desde" ? valor : desdeTxt;
    const h = que === "hasta" ? valor : hastaTxt;
    setDesdeTxt(d);
    setHastaTxt(h);
    const err = validarRango(d, h, hoy);
    setErrorRango(err);
    if (err) return; // mientras no sea válido se queda el último rango bueno
    const r = { desde: d, hasta: h };
    setLibre(r);
    setAbiertos(null);
    cambiarUrl(null, r, filtro);
  }

  function alternar(s: SeccionHistorial) {
    const f = SECCIONES.map((x) => x.id).filter((id) => (id === s ? !filtro.includes(id) : filtro.includes(id)));
    setFiltro(f);
    cambiarUrl(periodo, rango, f);
  }

  function limpiarFiltro() {
    setFiltro([]);
    cambiarUrl(periodo, rango, []);
  }

  const toggle = (f: string) => setAbiertos({ ...abiertosEf, [f]: !abiertosEf[f] });
  const hrefReporte = (fecha?: string) => `/cocina/historial/reporte${queryHistorial({ periodo, rango, filtro, fecha })}`;

  if (error) {
    return <ErrorCarga que="el historial" detalle={error} onReintentar={reintentar} />;
  }

  return (
    <div className="space-y-6">
      <p className="text-[12px] leading-relaxed text-cacao-mute">
        El resumen de cada día: lo que se compró, los platos que salieron, lo que se usó de cada insumo, lo
        que se vendió y lo que se perdió. Toca un día para ver sus cifras clave.
      </p>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Período" className="flex flex-wrap gap-1">
            {PERIODOS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={p === periodo}
                onClick={() => elegirPeriodo(p)}
                className={`px-3 py-1 rounded-full text-[11px] uppercase tracking-widest ring-1 ${pillClass(p === periodo)}`}
              >
                {p} días
              </button>
            ))}
            <button
              type="button"
              aria-pressed={periodo === null}
              onClick={elegirRango}
              className={`px-3 py-1 rounded-full text-[11px] uppercase tracking-widest ring-1 ${pillClass(periodo === null)}`}
            >
              Rango
            </button>
          </div>
          <Link
            href={hrefReporte()}
            aria-disabled={cargando}
            className={`ml-auto inline-flex items-center gap-1.5 rounded-full bg-terracotta px-4 py-1.5 text-xs font-semibold text-white hover:bg-terracotta-deep ${cargando ? "pointer-events-none opacity-50" : ""}`}
          >
            <DownloadIcon className="size-4" />
            Descargar PDF
          </Link>
        </div>

        {periodo === null ? (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-cacao-soft">
              <label className="inline-flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-widest text-cacao-mute">Desde</span>
                <input
                  type="date"
                  value={desdeTxt}
                  max={hoy}
                  onChange={(e) => cambiarFecha("desde", e.target.value)}
                  className="rounded-lg bg-white px-2.5 py-1.5 text-sm ring-1 ring-marfil"
                />
              </label>
              <label className="inline-flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-widest text-cacao-mute">Hasta</span>
                <input
                  type="date"
                  value={hastaTxt}
                  max={hoy}
                  onChange={(e) => cambiarFecha("hasta", e.target.value)}
                  className="rounded-lg bg-white px-2.5 py-1.5 text-sm ring-1 ring-marfil"
                />
              </label>
            </div>
            {errorRango ? (
              <p role="alert" className="text-[12px] text-[#C23B2B]">
                {errorRango}
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <div role="group" aria-label="Qué ver" className="flex flex-wrap items-center gap-1">
            {SECCIONES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={filtro.includes(s.id)}
                onClick={() => alternar(s.id)}
                className={`px-3 py-1 rounded-full text-[11px] uppercase tracking-widest ring-1 ${pillClass(filtro.includes(s.id))}`}
              >
                {s.label}
              </button>
            ))}
            {filtro.length > 0 ? (
              <button
                type="button"
                onClick={limpiarFiltro}
                className="px-2 text-[11px] uppercase tracking-widest text-cacao-soft underline hover:text-cacao"
              >
                Ver todo
              </button>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-cacao-mute">
            Marca una o varias partes para verlas juntas; sin marcar se ve todo.
          </p>
        </div>
      </div>

      {cargando ? (
        <p className="py-10 text-center text-cacao-soft">Cargando…</p>
      ) : (
        <>
          <Comparativa
            dias={dias}
            filtro={filtro}
            hoy={hoy}
            referencia={rango.hasta}
            rangoTexto={rangoTexto}
            insumosUsd={insumosUsd}
            onElegir={(f) => {
              setAbiertos({ ...abiertosEf, [f]: true });
              document.getElementById(`dia-${f}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
          <TotalesPeriodo dias={dias} insumosUsd={insumosUsd} insumosPorDia={insumosPorDia} filtro={filtro} />

          <div className="space-y-3">
            {dias.map((d) => {
              const filasInsumo = insumosPorDia.get(d.fecha) ?? [];
              if (!d.hayMovimiento && filasInsumo.length === 0) {
                return (
                  <div
                    key={d.fecha}
                    id={`dia-${d.fecha}`}
                    className="flex items-baseline justify-between gap-3 border-b border-marfil px-1 pb-2 text-sm"
                  >
                    <span className="font-cinzel text-cacao-soft first-letter:uppercase">{fDia(d.fecha, hoy)}</span>
                    <span className="text-xs text-cacao-mute">sin movimientos</span>
                  </div>
                );
              }
              const abierto = !!abiertosEf[d.fecha];
              const cmp = cmps.get(d.fecha)!;
              return (
                <section key={d.fecha} id={`dia-${d.fecha}`} className="scroll-mt-20 rounded-2xl ring-1 ring-marfil">
                  <button
                    type="button"
                    onClick={() => toggle(d.fecha)}
                    aria-expanded={abierto}
                    className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-left"
                  >
                    <ChevronIcon className={`size-4 shrink-0 text-cacao-mute transition-transform ${abierto ? "rotate-90" : ""}`} />
                    <span className="font-cinzel text-lg text-cacao first-letter:uppercase">{fDia(d.fecha, hoy)}</span>
                    {d.fecha === hoy || d.fecha === restarDiasISO(hoy, 1) ? (
                      <span className="text-xs text-cacao-mute">{fechaLarga(d.fecha)}</span>
                    ) : null}
                    <span className="ml-auto flex flex-wrap items-center gap-2 text-xs text-cacao-soft">
                      {d.platos > 0 ? (
                        <span className="tabular-nums">
                          {fmtUsd(d.ventasUsd)} · {fmtN(d.platos)} platos
                        </span>
                      ) : (
                        <span>sin ventas</span>
                      )}
                      {d.platos > 0 ? <ChipComparacion c={cmp.ventas} sem="mas_mejor" /> : null}
                    </span>
                  </button>
                  {abierto ? (
                    <div className="space-y-3 border-t border-marfil px-3 py-3">
                      <ResumenDia dia={d} filasInsumo={filasInsumo} cmp={cmp} filtro={filtro} />
                      <Link
                        href={hrefReporte(d.fecha)}
                        className="inline-flex items-center rounded-full px-4 py-1.5 text-xs font-semibold text-terracotta-deep ring-1 ring-terracotta hover:bg-naranja-soft/40"
                      >
                        Ver reporte del día
                      </Link>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
