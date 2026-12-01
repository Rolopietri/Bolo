"use client";

// Piezas del Historial que se usan en la pantalla (resumen de cada día) y en el
// reporte (vista previa del PDF): comparativa «contra el promedio», totales y el
// día completo con el dibujo del Panel de cocina.
//
// Orden del flujo (y por qué): Compras → Platos → Insumos → Ventas → Mermas.
// Lo comprado entra al almacén; con eso se preparan las subrecetas y se
// emplatan los platos (Platos junta las dos cosas: es lo que la cocina hizo);
// los platos consumen insumos (Insumos explica de dónde salió el gasto); las
// ventas son lo que se cobró por esos platos; y las mermas cierran con lo que
// se perdió por el camino.

import { type ReactNode } from "react";
import Link from "next/link";
import { type Insumo } from "@/lib/types";
import {
  SECCIONES,
  compararDia,
  mermaProduccion,
  type Comparacion,
  type DiaHistorial,
  type Filtro,
  type Semantica,
  type SeccionHistorial,
} from "@/lib/historial";
import { restarDiasISO } from "@/lib/stock-liviano";
import { fmtUsd } from "@/lib/moneda";
import { fmtDec } from "@/lib/decimal";
import { displayCantidad } from "@/lib/units";
import { NARANJA } from "../insumos/AroPanel";
import { ArosCaja, Camino, Papelera, Vacio, Zona, type AroDato } from "../insumos/PanelClient";
import {
  BarraSimple,
  BarraVsPromedio,
  BarrasPeriodo,
  ChipComparacion,
  ROJO,
  TONOS,
} from "./_Graficos";
import type { FilaInsumo } from "./_datos";

export const MAX_FILAS = 8;

/** Etiqueta de la flecha que llega a cada parte del flujo. */
const HACIA: Record<SeccionHistorial, string> = {
  compras: "Entra",
  platos: "Se prepara",
  insumos: "Se usa",
  ventas: "Se vende",
  mermas: "Lo que se perdió",
};

export const cant = (n: number, u: string) => displayCantidad(n, u).replace(/ unidad$/, " unid");

export function fechaLarga(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-VE", { weekday: "short", day: "numeric", month: "short" });
}

/** "Hoy", "Ayer" o "jue 20 nov". */
export function fDia(iso: string, hoy: string): string {
  if (iso === hoy) return "Hoy";
  if (iso === restarDiasISO(hoy, 1)) return "Ayer";
  return fechaLarga(iso);
}

export const diaCorto = (iso: string) => String(Number(iso.slice(8, 10)));

/** 9 → "9"; 2,5 → "2,50". */
export const fmtN = (n: number) => (Number.isInteger(n) ? n.toLocaleString("es-VE") : fmtDec(n));

export const ver = (filtro: Filtro, s: SeccionHistorial) => filtro.length === 0 || filtro.includes(s);

// ─── Comparaciones del día contra el promedio del período ───────────

export type ComparacionesDia = {
  ventas: Comparacion;
  platos: Comparacion;
  compras: Comparacion;
  mermas: Comparacion;
};

export function comparacionesDelDia(dias: DiaHistorial[]): Map<string, ComparacionesDia> {
  const col = (f: (d: DiaHistorial) => number) => dias.map(f);
  const merma = (d: DiaHistorial) => mermaProduccion(d.produccion).porc ?? 0;
  const out = new Map<string, ComparacionesDia>();
  for (const d of dias) {
    out.set(d.fecha, {
      ventas: compararDia(d.ventasUsd, col((x) => x.ventasUsd)),
      platos: compararDia(d.platos, col((x) => x.platos)),
      compras: compararDia(d.comprasUsd, col((x) => x.comprasUsd)),
      mermas: compararDia(merma(d), col(merma)),
    });
  }
  return out;
}

/** Qué mide el gráfico de arriba: la primera de ventas, platos, insumos, compras o mermas que se esté viendo. */
function metricaDe(filtro: Filtro, insumosUsd: (f: string) => number) {
  const mide = (s: SeccionHistorial) => ver(filtro, s);
  const platos = (n: number) => `${fmtN(Math.round(n * 10) / 10)} platos`;
  if (mide("ventas"))
    return { titulo: "Ventas por día", sem: "mas_mejor" as Semantica, queDias: "con ventas", nada: "sin ventas", valor: (d: DiaHistorial) => d.ventasUsd, fmt: fmtUsd };
  if (mide("platos"))
    return { titulo: "Platos vendidos por día", sem: "mas_mejor" as Semantica, queDias: "con ventas", nada: "sin ventas", valor: (d: DiaHistorial) => d.platos, fmt: platos };
  if (mide("insumos"))
    return { titulo: "Insumos usados por día", sem: "neutra" as Semantica, queDias: "con uso", nada: "sin uso", valor: (d: DiaHistorial) => insumosUsd(d.fecha), fmt: fmtUsd };
  if (mide("compras"))
    return { titulo: "Compras por día", sem: "neutra" as Semantica, queDias: "con compras", nada: "sin compras", valor: (d: DiaHistorial) => d.comprasUsd, fmt: fmtUsd };
  return {
    titulo: "Merma de producción por día",
    sem: "mas_peor" as Semantica,
    queDias: "con producción",
    nada: "sin producción",
    valor: (d: DiaHistorial) => mermaProduccion(d.produccion).porc ?? 0,
    fmt: (n: number) => `${fmtDec(n)} %`,
  };
}

/** Frase gris que explica el gráfico y sus colores, en pocas palabras. */
function explicacion(sem: Semantica, dias: number, queDias: string, rango: string): ReactNode {
  const base = `Línea punteada: promedio de los ${dias} días ${queDias} de ${rango} (los días sin movimiento no cuentan). Azul: normal (±25 %). `;
  if (sem === "mas_mejor") return `${base}Verde: por encima. Rojo: flojo.`;
  if (sem === "mas_peor") return `${base}Rojo: más de lo común. Verde: menos.`;
  return `${base}Ámbar: fuera de lo común, para más o para menos.`;
}

/** Arriba: el día de referencia contra el promedio, con barras por día. */
export function Comparativa({
  dias,
  filtro,
  hoy,
  referencia,
  rangoTexto,
  insumosUsd,
  onElegir,
}: {
  dias: DiaHistorial[];
  filtro: Filtro;
  hoy: string;
  /** Día que se compara con el promedio y va marcado: hoy, o el último del rango. */
  referencia: string;
  /** «los últimos 14 días» / «del 3 al 10 de nov.». */
  rangoTexto: string;
  insumosUsd: (fecha: string) => number;
  onElegir?: (fecha: string) => void;
}) {
  const m = metricaDe(filtro, insumosUsd);
  const serie = [...dias].reverse().map((d) => ({ fecha: d.fecha, valor: m.valor(d) }));
  const valorRef = serie.find((s) => s.fecha === referencia)?.valor ?? 0;
  const c = compararDia(valorRef, serie.map((s) => s.valor));
  const sinPromedio = c.estado === "sin_promedio";
  const etiqueta = fDia(referencia, hoy);

  return (
    <section className="break-inside-avoid rounded-2xl border border-marfil bg-white p-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">{etiqueta} vs promedio</div>
          <h2 className="font-cinzel text-xl leading-tight text-cacao">{m.titulo}</h2>
        </div>
        <div className="flex items-end gap-5">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-cacao-mute">{etiqueta}</div>
            <div className="font-cinzel text-lg tabular-nums text-cacao">{valorRef > 0 ? m.fmt(valorRef) : m.nada}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-cacao-mute">Promedio</div>
            <div className="font-cinzel text-lg tabular-nums text-cacao">{c.dias > 0 ? m.fmt(c.promedio) : "—"}</div>
          </div>
          {!sinPromedio && valorRef > 0 ? <ChipComparacion c={c} sem={m.sem} /> : null}
        </div>
      </div>
      <div className="mt-2">
        <BarrasPeriodo
          dias={serie}
          promedio={sinPromedio ? null : c.promedio}
          marcado={referencia}
          sem={m.sem}
          etiqueta={diaCorto}
          formato={m.fmt}
          onElegir={onElegir}
        />
      </div>
      {sinPromedio ? (
        <p className="mt-2 rounded-xl bg-marfil-soft px-3 py-2 text-[12px] leading-relaxed text-cacao-soft">
          Para comparar hacen falta al menos 2 días {m.queDias} en {rangoTexto}; por ahora
          {c.dias === 1 ? " hay 1" : ` hay ${c.dias}`}. Cuando registres o importes las ventas de cada día,
          aquí verás si se vendió y se usó más o menos de lo normal.{" "}
          <Link href="/cocina/ventas" className="font-semibold underline print:hidden hover:text-terracotta">
            Ir a Ventas
          </Link>
        </p>
      ) : (
        <p className="mt-2 text-[12px] leading-relaxed text-cacao-mute">{explicacion(m.sem, c.dias, m.queDias, rangoTexto)}</p>
      )}
    </section>
  );
}

export function TotalesPeriodo({
  dias,
  insumosUsd,
  filtro,
}: {
  dias: DiaHistorial[];
  insumosUsd: (f: string) => number;
  filtro: Filtro;
}) {
  const v = (s: SeccionHistorial) => ver(filtro, s);
  const ventas = dias.reduce((s, d) => s + d.ventasUsd, 0);
  const platos = dias.reduce((s, d) => s + d.platos, 0);
  const usados = dias.reduce((s, d) => s + insumosUsd(d.fecha), 0);
  const compras = dias.reduce((s, d) => s + d.comprasUsd, 0);
  const merma = mermaProduccion(dias.flatMap((d) => d.produccion));
  const tiles = [
    v("compras") && { t: "Compras", v: fmtUsd(compras), s: null },
    v("platos") && { t: "Platos vendidos", v: fmtN(platos), s: `${dias.reduce((s, d) => s + d.subrecetas.length, 0)} subrecetas usadas` },
    v("insumos") && { t: "Insumos usados", v: fmtUsd(usados), s: "costo de lo que salió" },
    v("ventas") && { t: "Ventas", v: fmtUsd(ventas), s: `${fmtN(platos)} platos` },
    v("mermas") && {
      t: "Merma de producción",
      v: merma.porc == null ? "—" : `${fmtDec(merma.porc)} %`,
      s: merma.porc == null ? "nada procesado" : `${displayCantidad(merma.merma, "g")} de ${displayCantidad(merma.crudo, "g")}`,
    },
  ].filter(Boolean) as { t: string; v: string; s: string | null }[];
  return (
    <div className="grid grid-cols-2 gap-x-4 border-y border-marfil sm:grid-cols-3 break-inside-avoid">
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

/** Cuántos insumos distintos salieron, etc.: pocas cifras para el día plegado. */
export function ResumenDia({
  dia,
  filasInsumo,
  cmp,
  filtro,
}: {
  dia: DiaHistorial;
  filasInsumo: FilaInsumo[];
  cmp: ComparacionesDia;
  filtro: Filtro;
}) {
  const v = (s: SeccionHistorial) => ver(filtro, s);
  const m = mermaProduccion(dia.produccion);
  const usadoUsd = filasInsumo.reduce((s, f) => s + (f.usd ?? 0), 0);
  const tiles: { id: string; t: string; v: string; s?: string; chip?: ReactNode }[] = [];
  if (v("compras"))
    tiles.push({
      id: "compras",
      t: "Compras",
      v: dia.compras.length ? fmtUsd(dia.comprasUsd) : "—",
      s: dia.compras.length ? `${dia.compras.length} insumo${dia.compras.length === 1 ? "" : "s"}` : "sin compras",
      chip: dia.compras.length ? <ChipComparacion c={cmp.compras} sem="neutra" /> : null,
    });
  if (v("platos"))
    tiles.push({
      id: "platos",
      t: "Platos",
      v: dia.platos > 0 ? fmtN(dia.platos) : "—",
      s:
        dia.subrecetas.length > 0
          ? `${dia.subrecetas.length} subreceta${dia.subrecetas.length === 1 ? "" : "s"}`
          : dia.platos > 0
            ? `${dia.porPlato.length} distinto${dia.porPlato.length === 1 ? "" : "s"}`
            : "sin platos",
      chip: dia.platos > 0 ? <ChipComparacion c={cmp.platos} sem="mas_mejor" /> : null,
    });
  if (v("insumos"))
    tiles.push({
      id: "insumos",
      t: "Insumos usados",
      v: usadoUsd > 0 ? fmtUsd(usadoUsd) : filasInsumo.length ? `${filasInsumo.length}` : "—",
      s: filasInsumo.length ? `${filasInsumo.length} insumo${filasInsumo.length === 1 ? "" : "s"}` : "sin uso",
    });
  if (v("ventas"))
    tiles.push({
      id: "ventas",
      t: "Ventas",
      v: dia.platos > 0 ? fmtUsd(dia.ventasUsd) : "—",
      s: dia.platos > 0 ? `${fmtN(dia.platos)} platos` : "sin ventas",
      chip: dia.platos > 0 ? <ChipComparacion c={cmp.ventas} sem="mas_mejor" /> : null,
    });
  if (v("mermas")) {
    const hayMerma = m.porc != null || dia.mermasReceta.length > 0 || dia.perdidas.length > 0;
    tiles.push({
      id: "mermas",
      t: "Mermas",
      v: m.porc != null ? `${fmtDec(m.porc)} %` : hayMerma ? `${dia.mermasReceta.length + dia.perdidas.length}` : "—",
      s: m.porc != null ? `${displayCantidad(m.merma, "g")} al procesar` : hayMerma ? "pérdidas anotadas" : "sin mermas",
      chip: m.porc != null ? <ChipComparacion c={cmp.mermas} sem="mas_peor" /> : null,
    });
  }
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
      {tiles.map((x) => (
        <div key={x.id} className="min-w-0">
          <div className="text-[10px] uppercase tracking-widest text-cacao-mute">{x.t}</div>
          <div className="font-cinzel text-lg tabular-nums text-cacao">{x.v}</div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-cacao-mute">
            {x.s ? <span>{x.s}</span> : null}
            {x.chip}
          </div>
        </div>
      ))}
    </div>
  );
}

/** El día completo, con el dibujo del Panel. Es lo que va en el reporte. */
export function ContenidoDia({
  dia,
  filasInsumo,
  cmp,
  insumoPorId,
  filtro,
  enlaces = true,
}: {
  dia: DiaHistorial;
  filasInsumo: FilaInsumo[];
  cmp: ComparacionesDia;
  insumoPorId: Map<string, Insumo>;
  filtro: Filtro;
  enlaces?: boolean;
}) {
  const flujo = filtro.length === 0;
  const nombre = (id: string) => insumoPorId.get(id)?.nombre ?? "Insumo borrado";
  const unidad = (id: string) => insumoPorId.get(id)?.unidadBase ?? "";
  const bloques: { id: SeccionHistorial; vacio: boolean; nodo: ReactNode }[] = [];

  if (ver(filtro, "compras")) {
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-cinzel text-lg tabular-nums text-cacao">{fmtUsd(dia.comprasUsd)}</span>
                <ChipComparacion c={cmp.compras} sem="neutra" />
              </div>
              <ul className="space-y-2">
                {dia.compras.slice(0, MAX_FILAS).map((c) => (
                  <li key={c.insumoId} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-cacao">{nombre(c.insumoId)}</span>
                      <span className="shrink-0 tabular-nums text-cacao-soft">
                        {cant(c.cantidad, unidad(c.insumoId))} · <b className="text-cacao">{fmtUsd(c.usd)}</b>
                      </span>
                    </div>
                    <BarraSimple fraccion={c.usd / max} color={TONOS.normal.barra} />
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

  if (ver(filtro, "platos")) {
    const maxPlato = Math.max(1e-9, ...dia.porPlato.map((p) => p.unidades));
    const platos: AroDato[] = dia.porPlato.slice(0, MAX_FILAS).map((p) => ({
      key: p.nombre,
      nombre: p.nombre,
      cantidad: fmtN(p.unidades),
      tramos: [{ fraccion: p.unidades / maxPlato, color: TONOS.normal.barra }],
      colorCantidad: TONOS.normal.texto,
    }));
    bloques.push({
      id: "platos",
      vacio: platos.length === 0 && dia.subrecetas.length === 0,
      nodo: (
        <Zona eyebrow="Cocina" titulo="Platos">
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">Subrecetas que se prepararon</div>
            {dia.subrecetas.length === 0 ? (
              <Vacio>Las ventas de este día no pidieron subrecetas.</Vacio>
            ) : (
              <ul className="space-y-2">
                {dia.subrecetas.map((s) => (
                  <li key={s.recetaId} className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-cacao">{s.nombre}</span>
                      <b className="shrink-0 tabular-nums text-cacao">
                        {s.tandas != null ? `${fmtN(Math.round(s.tandas * 100) / 100)} ${s.tandas === 1 ? "tanda" : "tandas"}` : cant(s.cantidad, s.unidad)}
                      </b>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-cacao-mute">
                      {s.tandas != null ? <span>{cant(s.cantidad, s.unidad)} pedidos por las ventas</span> : <span>la ficha no dice cuánto rinde</span>}
                      {s.mermaPorc != null ? (
                        <span style={{ color: ROJO }}>merma de preparación {fmtDec(s.mermaPorc)} %</span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">
              <span>Platos vendidos de cada receta</span>
              {dia.platos > 0 ? <ChipComparacion c={cmp.platos} sem="mas_mejor" /> : null}
            </div>
            {platos.length === 0 ? <Vacio>Sin platos vendidos.</Vacio> : <ArosCaja items={platos} />}
            {dia.porPlato.length > MAX_FILAS ? (
              <div className="text-[11px] text-cacao-mute">y {dia.porPlato.length - MAX_FILAS} más</div>
            ) : null}
          </div>
        </Zona>
      ),
    });
  }

  if (ver(filtro, "insumos")) {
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
                      {enlaces ? (
                        <Link
                          href={`/cocina/insumos?insumo=${f.insumo.id}`}
                          className="min-w-0 truncate text-cacao hover:text-terracotta hover:underline"
                        >
                          {f.insumo.nombre}
                        </Link>
                      ) : (
                        <span className="min-w-0 truncate text-cacao">{f.insumo.nombre}</span>
                      )}
                      <span className="shrink-0 tabular-nums">
                        <b className="text-cacao">{cant(f.usado, f.insumo.unidadBase)}</b>
                        {f.usd != null ? <span className="text-cacao-mute"> · {fmtUsd(f.usd)}</span> : null}
                      </span>
                    </div>
                    {/* Cada insumo en su propia escala (g, kg, unid no se mezclan). */}
                    <BarraVsPromedio valor={f.usado} c={f.c} sem="neutra" />
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-cacao-mute">
                      <ChipComparacion c={f.c} sem="neutra" />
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
                Raya negra: promedio diario de cada insumo. Azul: normal (±25 %). Ámbar: salió más o menos de
                lo común; usar más no es bueno ni malo por sí solo, mira si coincide con las ventas.
              </p>
            </>
          )}
        </Zona>
      ),
    });
  }

  if (ver(filtro, "ventas")) {
    const max = Math.max(1e-9, ...dia.porPlato.map((p) => p.usd));
    bloques.push({
      id: "ventas",
      vacio: dia.porPlato.length === 0,
      nodo: (
        <Zona eyebrow="Cobrado" titulo="Ventas">
          {dia.porPlato.length === 0 ? (
            <Vacio>Sin ventas registradas este día.</Vacio>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-cinzel text-lg tabular-nums text-cacao">{fmtUsd(dia.ventasUsd)}</span>
                <span className="text-xs text-cacao-soft">{fmtN(dia.platos)} platos</span>
                <ChipComparacion c={cmp.ventas} sem="mas_mejor" />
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
                    <BarraSimple fraccion={p.usd / max} color={TONOS.normal.barra} />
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

  if (ver(filtro, "mermas")) {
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
                      <div className="mt-1">
                        <ChipComparacion c={cmp.mermas} sem="mas_peor" />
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

  // En «todo», lo que el día no tuvo se resume en una línea para no llenar el
  // reporte de cajas vacías. Con una selección, cada caja pedida sale siempre.
  const visibles = flujo ? bloques.filter((b) => !b.vacio) : bloques;
  const faltan = flujo ? bloques.filter((b) => b.vacio).map((b) => SECCIONES.find((s) => s.id === b.id)?.label.toLowerCase()) : [];
  return (
    // Al imprimir, dos columnas sin flechas para que el PDF quede corto.
    <div className="flex min-w-0 flex-col print:grid print:grid-cols-2 print:items-start print:gap-2">
      {visibles.map((b, i) => (
        <div key={b.id} className="min-w-0 break-inside-avoid">
          {b.nodo}
          {flujo && i < visibles.length - 1 ? (
            <div className="print:hidden">
              <Camino
                etiqueta={HACIA[visibles[i + 1].id]}
                color={visibles[i + 1].id === "mermas" ? ROJO : NARANJA}
              />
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
