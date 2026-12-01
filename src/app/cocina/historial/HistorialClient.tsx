"use client";

// Historial (antes «Uso diario»): un resumen por día, con el mismo dibujo del
// Panel de cocina —Compras → Producción → Insumos → Ventas, y las Mermas—.
// Cada día es una sección plegable; el más reciente abre solo. Se puede ver
// todo junto o una sola parte, y descargar en PDF (vista de impresión del
// navegador: «Guardar como PDF»).
//
// La comparativa: cada día contra el promedio de los días con ventas del
// período elegido. Antes solo aparecía una etiqueta cuando un insumo se
// desviaba ±50 %, así que con días parecidos nunca se veía; ahora siempre
// hay barras con la línea del promedio y el % de diferencia.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useJornadaHoy } from "@/components/JornadaProvider";
import { ErrorCarga } from "@/components/ErrorCarga";
import { ChevronIcon, DownloadIcon } from "@/components/icons";
import { TIPOS_PERDIDA, type Insumo } from "@/lib/types";
import { listInsumos, listComprasRango } from "@/lib/data/cocina";
import { listRecetas } from "@/lib/data/recetas";
import { calcularConsumoReceta, listVentasRango } from "@/lib/data/ventas";
import { listMovimientosSalida } from "@/lib/data/stock-liviano";
import { listVentasUso } from "@/lib/data/uso-diario";
import { listProcesamientosRango } from "@/lib/data/procesamientos";
import { extractError } from "@/lib/data/error";
import { costoPorUnidadBase, esTransformacionCrudo, restarDiasISO } from "@/lib/stock-liviano";
import { armarHistorial, fechasDelPeriodo, usoTotalDia, type HistorialInsumo } from "@/lib/uso-diario";
import {
  PERIODOS,
  SECCIONES,
  armarDias,
  compararDia,
  mermaProduccion,
  type Comparacion,
  type CompraHist,
  type DiaHistorial,
  type Filtro,
  type Periodo,
  type PerdidaHist,
  type ProcHist,
  type SeccionHistorial,
  type VentaHist,
} from "@/lib/historial";
import { montoVenta } from "@/lib/semana";
import { fmtUsd } from "@/lib/moneda";
import { fmtDec } from "@/lib/decimal";
import { displayCantidad } from "@/lib/units";
import { pillClass } from "@/lib/ui";
import { NARANJA, TURQUESA, VERDE_OSCURO } from "../insumos/AroPanel";
import { ArosCaja, Camino, Papelera, Vacio, Zona, type AroDato } from "../insumos/PanelClient";
import { BarraSimple, BarraVsPromedio, BarrasPeriodo, ChipComparacion, ROJO } from "./_Graficos";


const TIPOS_PERDIDA_SET = new Set<string>(TIPOS_PERDIDA.map((t) => t.value));
const MAX_FILAS = 8;

/** Etiqueta de la flecha que llega a cada parte del flujo. */
const HACIA: Record<SeccionHistorial, string> = {
  compras: "Entra",
  recetas: "Se prepara",
  insumos: "Se usa",
  ventas: "Se vende",
  mermas: "Lo que se perdió",
};

type Datos = {
  insumos: Insumo[];
  ventas: VentaHist[];
  compras: CompraHist[];
  procesamientos: ProcHist[];
  perdidas: PerdidaHist[];
  historial: Map<string, HistorialInsumo>;
};

type FilaInsumo = { insumo: Insumo; usado: number; usd: number | null; c: Comparacion };

const cant = (n: number, u: string) => displayCantidad(n, u).replace(/ unidad$/, " unid");

function fechaLarga(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-VE", { weekday: "short", day: "numeric", month: "short" });
}

/** "Hoy", "Ayer" o "jue 20 nov". */
function fDia(iso: string, hoy: string): string {
  if (iso === hoy) return "Hoy";
  if (iso === restarDiasISO(hoy, 1)) return "Ayer";
  return fechaLarga(iso);
}

const diaCorto = (iso: string) => String(Number(iso.slice(8, 10)));

/** 9 → "9"; 2,5 → "2,50". */
const fmtN = (n: number) => (Number.isInteger(n) ? n.toLocaleString("es-VE") : fmtDec(n));

export function HistorialClient({
  periodoInicial = 14,
  filtroInicial = "todo",
}: {
  periodoInicial?: Periodo;
  filtroInicial?: Filtro;
}) {
  const hoy = useJornadaHoy();
  const [periodo, setPeriodo] = useState<Periodo>(periodoInicial);
  const [filtro, setFiltro] = useState<Filtro>(filtroInicial);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [abiertos, setAbiertos] = useState<Record<string, boolean> | null>(null);
  const [imprimiendo, setImprimiendo] = useState(false);
  const desde = restarDiasISO(hoy, periodo - 1);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [insumos, recetas, ventasUso, ventas, compras, salidas, procs] = await Promise.all([
          listInsumos(),
          listRecetas(),
          listVentasUso(desde, hoy),
          listVentasRango(desde, hoy),
          listComprasRango(desde, hoy),
          listMovimientosSalida(desde, hoy),
          // Sin la tabla de procesamientos (migración pendiente) no hay producción.
          listProcesamientosRango(desde, hoy).catch(() => []),
        ]);
        if (!vivo) return;
        const porId = new Map(insumos.map((i) => [i.id, i]));
        // La merma de "Procesamiento" es el paso crudo → útil: ya está en procesamientos.
        const perdidas = salidas
          .filter((m) => TIPOS_PERDIDA_SET.has(m.tipo) && !esTransformacionCrudo(m.motivo))
          .map((m) => ({ insumoId: m.insumoId, fecha: m.fecha, cantidad: m.cantidad }));
        // La compra guarda unidades de compra: se pasan a unidad base.
        const comprasBase = compras.map((c) => ({
          insumoId: c.insumoId,
          fecha: String(c.fecha).slice(0, 10),
          cantidad: c.cantidad * (porId.get(c.insumoId)?.cantidadPorCompra || 1),
          usd: Number(c.precioTotalUsd) || 0,
        }));
        const historial = armarHistorial({
          desde,
          hasta: hoy,
          ventas: ventasUso,
          perdidas,
          compras: comprasBase,
          expandir: (id, raciones) => calcularConsumoReceta(id, raciones, recetas, insumos),
        });
        setDatos({
          insumos,
          historial,
          perdidas,
          compras: comprasBase.map((c) => ({ fecha: c.fecha, insumoId: c.insumoId, cantidadBase: c.cantidad, usd: c.usd })),
          ventas: [
            ...ventas.map((v) => ({
              fecha: String(v.fecha).slice(0, 10),
              producto: (v.recetaNombre ?? "").trim() || "Venta sin nombre",
              cantidad: v.cantidad,
              usd: montoVenta(v),
              esMerma: false,
            })),
            ...ventasUso
              .filter((v) => v.esMerma)
              .map((v) => ({ fecha: v.fecha, producto: v.producto, cantidad: v.cantidad, usd: 0, esMerma: true })),
          ],
          procesamientos: procs.map((p) => ({
            fecha: String(p.fecha).slice(0, 10),
            insumoId: p.insumoId,
            crudo: p.crudo,
            procesado: p.procesado,
          })),
        });
      } catch (e) {
        if (vivo) setErrorCarga(extractError(e, "Error cargando el historial"));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [desde, hoy, intento]);

  // Imprimir: abre todos los días antes de que el navegador arme las páginas.
  useEffect(() => {
    const antes = () => flushSync(() => setImprimiendo(true));
    const despues = () => setImprimiendo(false);
    window.addEventListener("beforeprint", antes);
    window.addEventListener("afterprint", despues);
    return () => {
      window.removeEventListener("beforeprint", antes);
      window.removeEventListener("afterprint", despues);
    };
  }, []);

  const insumoPorId = useMemo(() => new Map((datos?.insumos ?? []).map((i) => [i.id, i])), [datos]);

  const dias = useMemo<DiaHistorial[]>(() => {
    if (!datos) return [];
    return armarDias({
      fechas: fechasDelPeriodo(desde, hoy),
      ventas: datos.ventas,
      compras: datos.compras,
      procesamientos: datos.procesamientos,
      perdidas: datos.perdidas,
    });
  }, [datos, desde, hoy]);

  /** Insumos usados por día, cada uno comparado con su propio promedio. */
  const insumosPorDia = useMemo(() => {
    const out = new Map<string, FilaInsumo[]>();
    if (!datos) return out;
    for (const h of datos.historial.values()) {
      const insumo = insumoPorId.get(h.insumoId);
      if (!insumo) continue;
      const valores = h.dias.map(usoTotalDia);
      const costo = costoPorUnidadBase(insumo);
      for (const d of h.dias) {
        const usado = usoTotalDia(d);
        if (!(usado > 1e-9)) continue;
        const arr = out.get(d.fecha) ?? [];
        arr.push({ insumo, usado, usd: costo != null ? usado * costo : null, c: compararDia(usado, valores) });
        out.set(d.fecha, arr);
      }
    }
    for (const arr of out.values()) {
      arr.sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0) || a.insumo.nombre.localeCompare(b.insumo.nombre, "es"));
    }
    return out;
  }, [datos, insumoPorId]);

  const insumosUsd = useCallback(
    (fecha: string) => (insumosPorDia.get(fecha) ?? []).reduce((s, f) => s + (f.usd ?? 0), 0),
    [insumosPorDia],
  );

  // Abiertos por defecto: hoy y el último día con ventas (ahí está la comparativa).
  const abiertosEf = useMemo(() => {
    if (abiertos) return abiertos;
    const ultimo = dias.find((d) => d.platos > 0);
    return { [hoy]: true, ...(ultimo ? { [ultimo.fecha]: true } : {}) } as Record<string, boolean>;
  }, [abiertos, dias, hoy]);

  function cambiarUrl(p: Periodo, f: Filtro) {
    try {
      const url = new URL(window.location.href);
      if (p === 14) url.searchParams.delete("dias");
      else url.searchParams.set("dias", String(p));
      if (f === "todo") url.searchParams.delete("seccion");
      else url.searchParams.set("seccion", f);
      window.history.replaceState(null, "", url);
    } catch {
      // sin URL no pasa nada
    }
  }

  function cambiarPeriodo(p: Periodo) {
    if (p === periodo) return;
    setDatos(null);
    setErrorCarga(null);
    setAbiertos(null);
    setPeriodo(p);
    cambiarUrl(p, filtro);
  }

  function cambiarFiltro(f: Filtro) {
    setFiltro(f);
    cambiarUrl(periodo, f);
  }

  function imprimir() {
    const titulo = document.title;
    document.title = `Historial ${desde} a ${hoy}`;
    flushSync(() => setImprimiendo(true));
    // Un respiro para que los aros midan su ancho con todo abierto.
    window.setTimeout(() => {
      window.print();
      document.title = titulo;
    }, 350);
  }

  const toggle = (f: string) => setAbiertos({ ...abiertosEf, [f]: !abiertosEf[f] });

  if (errorCarga) {
    return (
      <ErrorCarga
        que="el historial"
        detalle={errorCarga}
        onReintentar={() => {
          setErrorCarga(null);
          setIntento((n) => n + 1);
        }}
      />
    );
  }

  const loading = datos === null;
  const ver = (s: SeccionHistorial) => filtro === "todo" || filtro === s;
  const etiquetaFiltro = filtro === "todo" ? "Todo" : SECCIONES.find((s) => s.id === filtro)?.label;

  return (
    <div className="hoja-historial space-y-6">
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          body { background: #fff !important; }
          body > *:not(main) { display: none !important; }
          main { max-width: none !important; padding: 0 !important; }
          main > section:first-child a { display: none !important; }
          .hoja-historial * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .hoja-historial .dia-historial { break-inside: auto; }
        }
      `}</style>

      <p className="hidden text-sm text-cacao print:block">
        Del {fechaLarga(desde)} al {fechaLarga(hoy)} · {etiquetaFiltro}
      </p>

      <p className="text-[12px] leading-relaxed text-cacao-mute print:hidden">
        El resumen de cada día: lo que se compró, se produjo, se usó de cada insumo, se vendió y se
        perdió. Toca un día para abrirlo.
      </p>

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div role="group" aria-label="Qué ver" className="flex flex-wrap gap-1">
          {([{ id: "todo", label: "Todo" }, ...SECCIONES] as { id: Filtro; label: string }[]).map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={filtro === s.id}
              onClick={() => cambiarFiltro(s.id)}
              className={`px-3 py-1 rounded-full text-[11px] uppercase tracking-widest ring-1 ${pillClass(filtro === s.id)}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {PERIODOS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={p === periodo}
              onClick={() => cambiarPeriodo(p)}
              className={`px-3 py-1 rounded-full text-[11px] uppercase tracking-widest ring-1 ${pillClass(p === periodo)}`}
            >
              {p} días
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={imprimir}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-terracotta px-4 py-1.5 text-xs font-semibold text-white hover:bg-terracotta-deep disabled:opacity-50"
        >
          <DownloadIcon className="size-4" />
          Descargar PDF
        </button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-cacao-soft">Cargando…</p>
      ) : (
        <>
          <Comparativa
            dias={dias}
            filtro={filtro}
            hoy={hoy}
            periodo={periodo}
            insumosUsd={insumosUsd}
            onElegir={(f) => {
              setAbiertos({ ...abiertosEf, [f]: true });
              document.getElementById(`dia-${f}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
          <TotalesPeriodo dias={dias} insumosUsd={insumosUsd} ver={ver} />

          <div className="space-y-3">
            {dias.map((d) => {
              const filasInsumo = insumosPorDia.get(d.fecha) ?? [];
              const vacio = !d.hayMovimiento && filasInsumo.length === 0;
              if (vacio) {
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
              const abierto = imprimiendo || !!abiertosEf[d.fecha];
              const cVentas = compararDia(d.ventasUsd, dias.map((x) => x.ventasUsd));
              return (
                <section key={d.fecha} id={`dia-${d.fecha}`} className="dia-historial scroll-mt-20 rounded-2xl ring-1 ring-marfil">
                  <button
                    type="button"
                    onClick={() => toggle(d.fecha)}
                    aria-expanded={abierto}
                    className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-left"
                  >
                    <ChevronIcon className={`size-4 shrink-0 text-cacao-mute transition-transform print:hidden ${abierto ? "rotate-90" : ""}`} />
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
                      {d.platos > 0 ? <ChipComparacion c={cVentas} /> : null}
                    </span>
                  </button>
                  {abierto ? (
                    <div className="border-t border-marfil p-2 sm:p-3">
                      <ContenidoDia
                        dia={d}
                        filasInsumo={filasInsumo}
                        cVentas={cVentas}
                        insumoPorId={insumoPorId}
                        ver={ver}
                        flujo={filtro === "todo"}
                      />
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

/** Cabecera: el día de hoy contra el promedio, con barras por día. */
function Comparativa({
  dias,
  filtro,
  hoy,
  periodo,
  insumosUsd,
  onElegir,
}: {
  dias: DiaHistorial[];
  filtro: Filtro;
  hoy: string;
  periodo: Periodo;
  insumosUsd: (fecha: string) => number;
  onElegir: (fecha: string) => void;
}) {
  const metrica =
    filtro === "compras"
      ? { titulo: "Compras por día", valor: (d: DiaHistorial) => d.comprasUsd, nada: "sin compras" }
      : filtro === "insumos"
        ? { titulo: "Insumos usados por día", valor: (d: DiaHistorial) => insumosUsd(d.fecha), nada: "sin uso" }
        : { titulo: "Ventas por día", valor: (d: DiaHistorial) => d.ventasUsd, nada: "sin ventas" };
  const serie = [...dias].reverse().map((d) => ({ fecha: d.fecha, valor: metrica.valor(d) }));
  const valorHoy = serie.find((s) => s.fecha === hoy)?.valor ?? 0;
  const c = compararDia(valorHoy, serie.map((s) => s.valor));
  const sinPromedio = c.estado === "sin_promedio";
  const queDias = filtro === "compras" ? "con compras" : filtro === "insumos" ? "con uso" : "con ventas";

  return (
    <section className="break-inside-avoid rounded-2xl border border-marfil bg-white p-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">Hoy vs promedio</div>
          <h2 className="font-cinzel text-xl leading-tight text-cacao">{metrica.titulo}</h2>
        </div>
        <div className="flex items-end gap-5">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-cacao-mute">Hoy</div>
            <div className="font-cinzel text-lg tabular-nums" style={{ color: "#D4481A" }}>
              {valorHoy > 0 ? fmtUsd(valorHoy) : metrica.nada}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-cacao-mute">Promedio</div>
            <div className="font-cinzel text-lg tabular-nums text-cacao">{c.dias > 0 ? fmtUsd(c.promedio) : "—"}</div>
          </div>
          {!sinPromedio && valorHoy > 0 ? <ChipComparacion c={c} /> : null}
        </div>
      </div>
      <div className="mt-2">
        <BarrasPeriodo
          dias={serie}
          promedio={sinPromedio ? null : c.promedio}
          marcado={hoy}
          etiqueta={diaCorto}
          formato={fmtUsd}
          onElegir={onElegir}
        />
      </div>
      {sinPromedio ? (
        <p className="mt-2 rounded-xl bg-marfil-soft px-3 py-2 text-[12px] leading-relaxed text-cacao-soft">
          Para comparar hacen falta al menos 2 días {queDias} en los últimos {periodo} días; por ahora
          {c.dias === 1 ? " hay 1" : ` hay ${c.dias}`}. Cuando registres o importes las ventas de cada día,
          aquí verás si se vendió y se usó más o menos de lo normal.{" "}
          <Link href="/cocina/ventas" className="font-semibold underline hover:text-terracotta">
            Ir a Ventas
          </Link>
        </p>
      ) : (
        <p className="mt-2 text-[12px] leading-relaxed text-cacao-mute">
          Cada barra es un día; la naranja es hoy. La línea punteada es el promedio de los {c.dias} días{" "}
          {queDias} de los últimos {periodo} (los días sin movimiento no cuentan). En rojo, los días que
          pasaron el promedio por más de 25 %.
        </p>
      )}
    </section>
  );
}

function TotalesPeriodo({
  dias,
  insumosUsd,
  ver,
}: {
  dias: DiaHistorial[];
  insumosUsd: (f: string) => number;
  ver: (s: SeccionHistorial) => boolean;
}) {
  const ventas = dias.reduce((s, d) => s + d.ventasUsd, 0);
  const platos = dias.reduce((s, d) => s + d.platos, 0);
  const usados = dias.reduce((s, d) => s + insumosUsd(d.fecha), 0);
  const compras = dias.reduce((s, d) => s + d.comprasUsd, 0);
  const merma = mermaProduccion(dias.flatMap((d) => d.produccion));
  const tiles = [
    ver("ventas") && { t: "Ventas", v: fmtUsd(ventas), s: `${fmtN(platos)} platos` },
    ver("insumos") && { t: "Insumos usados", v: fmtUsd(usados), s: "costo de lo que salió" },
    ver("compras") && { t: "Compras", v: fmtUsd(compras), s: null },
    (ver("mermas") || ver("recetas")) && {
      t: "Merma de producción",
      v: merma.porc == null ? "—" : `${fmtDec(merma.porc)} %`,
      s: merma.porc == null ? "nada procesado" : `${displayCantidad(merma.merma, "g")} de ${displayCantidad(merma.crudo, "g")}`,
    },
  ].filter(Boolean) as { t: string; v: string; s: string | null }[];
  return (
    <div className="grid grid-cols-2 gap-x-4 border-y border-marfil sm:grid-cols-4 break-inside-avoid">
      {tiles.map((x) => (
        <div key={x.t} className="py-3">
          <div className="text-[10px] uppercase tracking-widest text-cacao-mute">{x.t}</div>
          <div className="mt-1 font-cinzel text-lg tabular-nums text-cacao">{x.v}</div>
          {x.s ? <div className="text-[11px] text-cacao-mute">{x.s}</div> : null}
        </div>
      ))}
    </div>
  );
}

function ContenidoDia({
  dia,
  filasInsumo,
  cVentas,
  insumoPorId,
  ver,
  flujo,
}: {
  dia: DiaHistorial;
  filasInsumo: FilaInsumo[];
  cVentas: Comparacion;
  insumoPorId: Map<string, Insumo>;
  ver: (s: SeccionHistorial) => boolean;
  flujo: boolean;
}) {
  const nombre = (id: string) => insumoPorId.get(id)?.nombre ?? "Insumo borrado";
  const unidad = (id: string) => insumoPorId.get(id)?.unidadBase ?? "";
  const bloques: { id: SeccionHistorial; vacio: boolean; nodo: ReactNode }[] = [];

  if (ver("compras")) {
    const max = Math.max(1e-9, ...dia.compras.map((c) => c.usd));
    bloques.push({
      id: "compras",
      vacio: dia.compras.length === 0,
      nodo: (
        <Zona eyebrow="Entró" titulo="Compras">
          {dia.compras.length === 0 ? (
            <Vacio>Sin compras este día.</Vacio>
          ) : (
            <>
              <div className="font-cinzel text-lg tabular-nums text-cacao">{fmtUsd(dia.comprasUsd)}</div>
              <ul className="space-y-2">
                {dia.compras.slice(0, MAX_FILAS).map((c) => (
                  <li key={c.insumoId} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-cacao">{nombre(c.insumoId)}</span>
                      <span className="shrink-0 tabular-nums text-cacao-soft">
                        {cant(c.cantidad, unidad(c.insumoId))} · <b className="text-cacao">{fmtUsd(c.usd)}</b>
                      </span>
                    </div>
                    <BarraSimple fraccion={c.usd / max} color={VERDE_OSCURO} />
                  </li>
                ))}
              </ul>
              {dia.compras.length > MAX_FILAS ? (
                <div className="text-[11px] text-cacao-mute">y {dia.compras.length - MAX_FILAS} más</div>
              ) : null}
            </>
          )}
        </Zona>
      ),
    });
  }

  if (ver("recetas")) {
    const maxPlato = Math.max(1e-9, ...dia.porPlato.map((p) => p.unidades));
    const platos: AroDato[] = dia.porPlato.slice(0, MAX_FILAS).map((p) => ({
      key: p.nombre,
      nombre: p.nombre,
      cantidad: fmtN(p.unidades),
      tramos: [{ fraccion: p.unidades / maxPlato, color: TURQUESA }],
    }));
    const lotes: AroDato[] = dia.produccion.map((l) => ({
      key: l.insumoId,
      nombre: nombre(l.insumoId),
      cantidad: cant(l.procesado, unidad(l.insumoId)),
      // Naranja: lo útil; rojo: lo que se fue en merma.
      tramos: [
        { fraccion: l.crudo > 0 ? l.procesado / l.crudo : 1, color: NARANJA },
        { fraccion: l.crudo > 0 ? Math.max(0, l.crudo - l.procesado) / l.crudo : 0, color: ROJO },
      ],
      colorCantidad: "#D4481A",
    }));
    bloques.push({
      id: "recetas",
      vacio: lotes.length === 0 && platos.length === 0,
      nodo: (
        <Zona eyebrow="Cocina" titulo="Recetas">
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">Producción · útil de lo procesado</div>
            {lotes.length === 0 ? <Vacio>No se procesó nada.</Vacio> : <ArosCaja items={lotes} />}
          </div>
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">Platos que salieron</div>
            {platos.length === 0 ? <Vacio>Sin platos vendidos.</Vacio> : <ArosCaja items={platos} />}
            {dia.porPlato.length > MAX_FILAS ? (
              <div className="text-[11px] text-cacao-mute">y {dia.porPlato.length - MAX_FILAS} más</div>
            ) : null}
          </div>
        </Zona>
      ),
    });
  }

  if (ver("insumos")) {
    bloques.push({
      id: "insumos",
      vacio: filasInsumo.length === 0,
      nodo: (
        <Zona eyebrow="Salió" titulo="Insumos">
          {filasInsumo.length === 0 ? (
            <Vacio>No salió ningún insumo: sin ventas, mermas ni pérdidas este día.</Vacio>
          ) : (
            <>
              <ul className="space-y-3">
                {filasInsumo.map((f) => (
                  <li key={f.insumo.id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <Link
                        href={`/cocina/insumos?insumo=${f.insumo.id}`}
                        className="min-w-0 truncate text-cacao hover:text-terracotta hover:underline"
                      >
                        {f.insumo.nombre}
                      </Link>
                      <span className="shrink-0 tabular-nums">
                        <b className="text-cacao">{cant(f.usado, f.insumo.unidadBase)}</b>
                        {f.usd != null ? <span className="text-cacao-mute"> · {fmtUsd(f.usd)}</span> : null}
                      </span>
                    </div>
                    {/* Cada insumo en su propia escala (g, kg, unid no se mezclan). */}
                    <BarraVsPromedio valor={f.usado} c={f.c} />
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-cacao-mute">
                      <ChipComparacion c={f.c} />
                      {f.c.estado !== "sin_promedio" ? (
                        <span>promedio {cant(f.c.promedio, f.insumo.unidadBase)} por día</span>
                      ) : (
                        <span>hace falta otro día con uso para comparar</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] leading-relaxed text-cacao-mute">
                La raya negra es el promedio diario de cada insumo en el período. Si la barra la pasa
                en rojo, ese día salió bastante más de lo normal: revisa porciones, mermas o ventas mal
                anotadas.
              </p>
            </>
          )}
        </Zona>
      ),
    });
  }

  if (ver("ventas")) {
    const max = Math.max(1e-9, ...dia.porPlato.map((p) => p.usd));
    bloques.push({
      id: "ventas",
      vacio: dia.porPlato.length === 0,
      nodo: (
        <Zona eyebrow="Salió" titulo="Ventas">
          {dia.porPlato.length === 0 ? (
            <Vacio>Sin ventas registradas este día.</Vacio>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-cinzel text-lg tabular-nums text-cacao">{fmtUsd(dia.ventasUsd)}</span>
                <span className="text-xs text-cacao-soft">{fmtN(dia.platos)} platos</span>
                <ChipComparacion c={cVentas} />
              </div>
              <ul className="space-y-2">
                {dia.porPlato.slice(0, MAX_FILAS).map((p) => (
                  <li key={p.nombre} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-cacao">
                        <span className="tabular-nums text-cacao-soft">{fmtN(p.unidades)} ×</span> {p.nombre}
                      </span>
                      <b className="shrink-0 tabular-nums text-cacao">{fmtUsd(p.usd)}</b>
                    </div>
                    <BarraSimple fraccion={p.usd / max} />
                  </li>
                ))}
              </ul>
              {dia.porPlato.length > MAX_FILAS ? (
                <div className="text-[11px] text-cacao-mute">y {dia.porPlato.length - MAX_FILAS} más</div>
              ) : null}
            </>
          )}
        </Zona>
      ),
    });
  }

  if (ver("mermas")) {
    const m = mermaProduccion(dia.produccion);
    const nada = m.porc == null && dia.mermasReceta.length === 0 && dia.perdidas.length === 0;
    bloques.push({
      id: "mermas",
      vacio: nada,
      nodo: (
        <Zona eyebrow="Se perdió" titulo="Mermas">
          {nada ? (
            <Vacio>Sin mermas ni pérdidas este día.</Vacio>
          ) : (
            <div className="grid min-w-0 gap-3 sm:grid-cols-[180px_minmax(0,1fr)] print:grid-cols-1">
              <div className="flex min-w-0 items-center gap-2.5 rounded-xl bg-marfil-soft p-2">
                <Papelera fill={m.porc == null ? 0 : m.porc / 100} />
                <div className="min-w-0">
                  <div className="font-cinzel text-base leading-tight text-cacao">Producción</div>
                  {m.porc == null ? (
                    <div className="text-xs text-cacao-mute">Nada procesado</div>
                  ) : (
                    <>
                      <div className="text-sm font-bold" style={{ color: ROJO }}>{displayCantidad(m.merma, "g")}</div>
                      <div className="mt-0.5 inline-block rounded-full bg-[#F9EBE7] px-2 py-px text-[10px] font-bold" style={{ color: ROJO }}>
                        {fmtDec(m.porc)} % de lo procesado
                      </div>
                    </>
                  )}
                </div>
              </div>
              <ul className="space-y-1.5 text-sm">
                {dia.produccion.map((l) => (
                  <li key={`p-${l.insumoId}`} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate text-cacao">{nombre(l.insumoId)} <span className="text-cacao-mute">· al procesar</span></span>
                    <span className="shrink-0 tabular-nums text-cacao-soft">{cant(Math.max(0, l.crudo - l.procesado), unidad(l.insumoId))}</span>
                  </li>
                ))}
                {dia.mermasReceta.map((r) => (
                  <li key={`r-${r.nombre}`} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate text-cacao">{r.nombre} <span className="text-cacao-mute">· merma de receta</span></span>
                    <span className="shrink-0 tabular-nums text-cacao-soft">{fmtN(r.unidades)}</span>
                  </li>
                ))}
                {dia.perdidas.map((p) => (
                  <li key={`l-${p.insumoId}`} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate text-cacao">{nombre(p.insumoId)} <span className="text-cacao-mute">· pérdida anotada</span></span>
                    <span className="shrink-0 tabular-nums text-cacao-soft">{cant(p.cantidad, unidad(p.insumoId))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Zona>
      ),
    });
  }

  // En «Todo», lo que el día no tuvo se resume en una línea para que el
  // reporte (y el PDF) no se llene de cajas vacías. Viendo una sola parte,
  // su caja sale siempre, con su estado vacío.
  const visibles = flujo ? bloques.filter((b) => !b.vacio) : bloques;
  const faltan = flujo ? bloques.filter((b) => b.vacio).map((b) => SECCIONES.find((s) => s.id === b.id)?.label.toLowerCase()) : [];
  return (
    // Al imprimir, dos columnas sin flechas para que el PDF quede corto.
    <div className="flex min-w-0 flex-col print:grid print:grid-cols-2 print:items-start print:gap-2">
      {visibles.map((b, i) => (
        <div key={b.id} className="min-w-0">
          {b.nodo}
          {flujo && i < visibles.length - 1 ? (
            <div className="print:hidden">
            <Camino etiqueta={HACIA[visibles[i + 1].id]} color={visibles[i + 1].id === "mermas" ? ROJO : b.id === "compras" ? TURQUESA : NARANJA} />
            </div>
          ) : null}
          {!flujo && i < visibles.length - 1 ? <div className="h-3 print:hidden" /> : null}
        </div>
      ))}
      {faltan.length > 0 ? (
        <p className={`${visibles.length > 0 ? "mt-2" : ""} px-1 text-[12px] text-cacao-mute print:col-span-2`}>
          Sin {faltan.length > 1 ? `${faltan.slice(0, -1).join(", ")} ni ${faltan[faltan.length - 1]}` : faltan[0]} este día.
        </p>
      ) : null}
    </div>
  );
}

