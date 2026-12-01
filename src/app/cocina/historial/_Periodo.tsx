"use client";

// Reporte compacto del Historial, «una sola página»: cifras clave arriba, un
// gráfico por día con su leyenda, listas cortas (lo demás, en «Ver todo») y, en
// un período, la lista de días. Es la misma pieza para la pantalla, la vista
// previa y el PDF; con `modo="dia"` muestra un solo día contra el promedio del
// período del que vino.

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { type Insumo } from "@/lib/types";
import {
  compararDia,
  consolidarCompras,
  consolidarInsumos,
  consolidarMermas,
  consolidarPlatos,
  gananciaBruta,
  mermaProduccion,
  textoGanancia,
  tonoComparacion,
  verGanancia,
  type Comparacion,
  type DiaHistorial,
  type Filtro,
  type Semantica,
  type SeccionHistorial,
} from "@/lib/historial";
import { fmtUsd } from "@/lib/moneda";
import { fmtDec } from "@/lib/decimal";
import { displayCantidad } from "@/lib/units";
import { BarraSimple, ROJO, TONOS, tonoDeValor } from "./_Graficos";
import { GraficoDia, cant, comparacionesDelDia, fDia, fechaLarga, fmtN, metricaDe, ver } from "./_Reporte";
import type { FilaInsumo } from "./_datos";

const usd0 = (n: number) => fmtUsd(Math.round(n)).replace(/\.00$/, "");
const SIN_VER = 3;

/** «+33 % vs prom.», con el color de la comparación; null si no hay con qué comparar. */
function corta(c: Comparacion | undefined, sem: Semantica): { texto: string; color: string } | null {
  if (!c || c.estado === "sin_promedio" || c.estado === "sin_dato" || c.variacion == null) return null;
  const p = Math.round(c.variacion * 100);
  return {
    texto: p === 0 ? "igual al prom." : `${p > 0 ? "+" : "−"}${Math.abs(p)} % vs prom.`,
    color: TONOS[tonoComparacion(c, sem)].texto,
  };
}

type Tile = { t: string; v: string; s: ReactNode; title?: string };

function Cifras({ tiles }: { tiles: Tile[] }) {
  return (
    <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 border-y border-marfil py-2.5 break-inside-avoid">
      {tiles.map((x) => (
        <div key={x.t} className="min-w-0" title={x.title}>
          <div className="truncate text-[10px] uppercase tracking-wide text-cacao-mute">{x.t}</div>
          <div className="font-cinzel text-[17px] leading-tight tabular-nums text-cacao">{x.v}</div>
          <div className="text-[10px] leading-snug text-cacao-mute">{x.s}</div>
        </div>
      ))}
    </div>
  );
}

type Fila = { key: string; izq: ReactNode; der: ReactNode; abajo?: ReactNode };

/** Lista corta: las primeras filas a la vista, el resto tras «Ver todo» (en el PDF sale completo). */
function Lista({ titulo, nota, filas, vacio, max = SIN_VER }: { titulo: string; nota?: ReactNode; filas: Fila[]; vacio: string; max?: number }) {
  const [todo, setTodo] = useState(false);
  const resto = filas.length - max;
  return (
    <section className="break-inside-avoid">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-cinzel text-base leading-tight text-cacao">{titulo}</h3>
        {nota ? <span className="text-[11px] tabular-nums text-cacao-mute">{nota}</span> : null}
      </div>
      {filas.length === 0 ? (
        <p className="mt-1 text-[13px] text-cacao-mute">{vacio}</p>
      ) : (
        <ul className="mt-1 space-y-1.5">
          {filas.map((f, i) => (
            <li key={f.key} className={i >= max && !todo ? "hidden print:block" : ""}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="min-w-0 truncate text-cacao">{f.izq}</span>
                <span className="shrink-0 tabular-nums text-cacao-soft">{f.der}</span>
              </div>
              {f.abajo}
            </li>
          ))}
        </ul>
      )}
      {resto > 0 ? (
        <button
          type="button"
          onClick={() => setTodo(!todo)}
          aria-expanded={todo}
          className="mt-1.5 text-[12px] font-semibold text-terracotta-deep underline print:hidden"
        >
          {todo ? "Ver menos" : `Ver todo (${filas.length})`}
        </button>
      ) : null}
    </section>
  );
}

export function ReporteCompacto({
  modo,
  dias,
  fecha,
  filtro,
  hoy,
  rangoTexto,
  insumosPorDia,
  insumosUsd,
  insumoPorId,
  hrefDia,
}: {
  modo: "periodo" | "dia";
  /** Todos los días del período (del más nuevo al más viejo): de ahí sale el promedio. */
  dias: DiaHistorial[];
  /** Solo en modo «dia». */
  fecha?: string;
  filtro: Filtro;
  hoy: string;
  rangoTexto: string;
  insumosPorDia: Map<string, FilaInsumo[]>;
  insumosUsd: (fecha: string) => number;
  insumoPorId: Map<string, Insumo>;
  /** Con enlace, cada día de la lista abre su reporte; sin él (PDF) es solo texto. */
  hrefDia?: (fecha: string) => string;
}) {
  const esDia = modo === "dia" && !!fecha;
  const v = (s: SeccionHistorial) => ver(filtro, s);
  const cmps = useMemo(() => comparacionesDelDia(dias), [dias]);
  const sel = esDia ? dias.filter((d) => d.fecha === fecha) : dias;
  const referencia = esDia ? fecha! : (dias[0]?.fecha ?? hoy);
  const cmp = esDia ? cmps.get(fecha!) : undefined;
  const nombre = (id: string) => insumoPorId.get(id)?.nombre ?? "Insumo borrado";
  const unidad = (id: string) => insumoPorId.get(id)?.unidadBase ?? "";

  // ── Cifras
  const ventas = sel.reduce((s, d) => s + d.ventasUsd, 0);
  const platos = sel.reduce((s, d) => s + d.platos, 0);
  const costos = sel.reduce((s, d) => s + insumosUsd(d.fecha), 0);
  const compras = sel.reduce((s, d) => s + d.comprasUsd, 0);
  const merma = mermaProduccion(sel.flatMap((d) => d.produccion));
  const filasSel = sel.flatMap((d) => insumosPorDia.get(d.fecha) ?? []);
  const g = gananciaBruta(ventas, filasSel.map((f) => f.usd));
  const promDe = (f: (d: DiaHistorial) => number) => compararDia(0, dias.map(f)).promedio;
  const diasConCostos = sel.filter((d) => insumosUsd(d.fecha) > 0).length;
  const recetas = new Set(sel.flatMap((d) => d.porPlato.map((p) => p.nombre))).size;
  const gris = (t: string) => <span>{t}</span>;
  const vs = (c: Comparacion | undefined, sem: Semantica, otro: string) => {
    const x = corta(c, sem);
    return x ? <span style={{ color: x.color }}>{x.texto}</span> : gris(otro);
  };
  const tiles: Tile[] = [];
  if (v("ventas"))
    tiles.push({
      t: "Ventas",
      v: usd0(ventas),
      s: esDia ? vs(cmp?.ventas, "mas_mejor", platos > 0 ? "sin comparar" : "sin ventas") : gris(`prom. ${usd0(promDe((d) => d.ventasUsd))} al día`),
    });
  if (v("costos"))
    tiles.push({
      t: "Costos",
      v: usd0(costos),
      s: esDia ? gris(filasSel.length ? `${filasSel.length} insumo${filasSel.length === 1 ? "" : "s"}` : "sin costos") : gris(diasConCostos ? `prom. ${usd0(costos / diasConCostos)} al día` : "sin costos"),
    });
  if (verGanancia(filtro))
    tiles.push({ t: "Ganancia bruta", v: g.ganancia != null ? usd0(g.ganancia) : "—", s: gris(textoGanancia(g)), title: textoGanancia(g) });
  if (v("compras"))
    tiles.push({
      t: "Compras",
      v: usd0(compras),
      s: esDia ? (sel[0]?.compras.length ? gris(`${sel[0].compras.length} insumo${sel[0].compras.length === 1 ? "" : "s"}`) : gris("sin compras")) : gris(`${consolidarCompras(sel).length} insumos`),
    });
  if (v("platos"))
    tiles.push({
      t: "Platos",
      v: fmtN(platos),
      s: esDia ? vs(cmp?.platos, "mas_mejor", platos > 0 ? "sin comparar" : "sin platos") : gris(`${recetas} receta${recetas === 1 ? "" : "s"}`),
    });
  if (v("mermas"))
    tiles.push({
      t: "Merma",
      v: merma.porc == null ? "—" : `${fmtDec(merma.porc)} %`,
      s: merma.porc == null ? gris("nada procesado") : esDia ? vs(cmp?.mermas, "mas_peor", `${displayCantidad(merma.merma, "g")} al procesar`) : gris(`${displayCantidad(merma.merma, "g")} al procesar`),
    });

  // ── Gráfico
  const m = metricaDe(filtro, insumosUsd);
  const valores = dias.map((d) => m.valor(d));
  const dRef = dias.find((d) => d.fecha === referencia);
  const cRef = compararDia(dRef ? m.valor(dRef) : 0, valores);
  const promedio = cRef.estado === "sin_promedio" ? null : cRef.promedio;

  // ── Listas
  const platosL = consolidarPlatos(sel);
  const maxPlato = Math.max(1e-9, ...platosL.map((p) => p.unidades));
  const filasPlatos: Fila[] = platosL.map((p) => ({
    key: p.nombre,
    izq: (
      <>
        <span className="tabular-nums text-cacao-soft">{fmtN(p.unidades)} ×</span> {p.nombre}
      </>
    ),
    der: <b className="text-cacao">{fmtUsd(p.usd)}</b>,
    abajo: <BarraSimple fraccion={p.unidades / maxPlato} color={TONOS.normal.barra} />,
  }));

  const insumosL = consolidarInsumos(sel.map((d) => (insumosPorDia.get(d.fecha) ?? []).map((f) => ({ insumoId: f.insumo.id, usado: f.usado, usd: f.usd }))));
  const maxCosto = Math.max(1e-9, ...insumosL.map((i) => i.usd ?? 0));
  const cPorInsumo = new Map(filasSel.map((f) => [f.insumo.id, f.c]));
  const filasCostos: Fila[] = insumosL.map((i) => {
    const u = unidad(i.insumoId);
    const c = esDia ? cPorInsumo.get(i.insumoId) : undefined;
    return {
      key: i.insumoId,
      izq: nombre(i.insumoId),
      der: (
        <>
          {cant(i.usado, u)}
          {i.usd != null ? <b className="text-cacao"> · {fmtUsd(i.usd)}</b> : null}
        </>
      ),
      abajo: esDia ? (
        <BarraSimple fraccion={(i.usd ?? 0) / maxCosto} color={TONOS[c ? tonoComparacion(c, "neutra") : "normal"].barra} />
      ) : (
        <div className="text-[10px] tabular-nums text-cacao-mute">≈ {cant(i.promedioDiario, u)} al día</div>
      ),
    };
  });

  const comprasL = consolidarCompras(sel);
  const mermasL = consolidarMermas(sel);
  const filasMermas: Fila[] = [
    ...mermasL.produccion.filter((p) => p.merma > 0).map((p) => ({ key: `p-${p.insumoId}`, izq: <>{nombre(p.insumoId)} <span className="text-cacao-mute">· al procesar</span></>, der: cant(p.merma, unidad(p.insumoId)) })),
    ...mermasL.mermasReceta.map((r) => ({ key: `r-${r.nombre}`, izq: <>{r.nombre} <span className="text-cacao-mute">· merma de receta</span></>, der: fmtN(r.unidades) })),
    ...mermasL.perdidas.map((p) => ({ key: `l-${p.insumoId}`, izq: <>{nombre(p.insumoId)} <span className="text-cacao-mute">· pérdida</span></>, der: cant(p.cantidad, unidad(p.insumoId)) })),
  ];

  // Con «todo», lo que no tuvo datos se resume en una línea; con una selección, cada parte pedida sale.
  const hay: Record<string, boolean> = { platos: filasPlatos.length > 0, costos: filasCostos.length > 0, compras: comprasL.length > 0, mermas: filasMermas.length > 0 };
  const quiere = (s: string) => (s === "platos" ? v("platos") || v("ventas") : v(s as SeccionHistorial));
  const todos = filtro.length === 0;
  const mostrar = (s: string) => quiere(s) && (!todos || hay[s]);
  const sinDatos = todos ? (["platos", "costos", "compras", "mermas"] as const).filter((s) => !hay[s]).map((s) => (s === "platos" ? "platos" : s)) : [];
  const nada = (txt: string) => `Sin ${txt} ${esDia ? "este día" : "en el período"}.`;

  return (
    <div className="space-y-3.5">
      <Cifras tiles={tiles} />

      <section className="break-inside-avoid">
        <h2 className="font-cinzel text-base leading-tight text-cacao">{m.titulo}</h2>
        <div className="mt-1">
          <GraficoDia dias={dias} m={m} promedio={promedio} referencia={referencia} hoy={hoy} alto={esDia ? 120 : 150} />
        </div>
        {promedio == null ? (
          <p className="mt-1 text-[12px] text-cacao-mute">
            {dias.length < 2 ? "Con un solo día no hay promedio para comparar." : `Para comparar hacen falta al menos 2 días ${m.queDias} en ${rangoTexto}.`}
          </p>
        ) : null}
      </section>

      <div className="space-y-3.5 md:grid md:grid-cols-2 md:items-start md:gap-x-8 md:gap-y-4 md:space-y-0 print:grid print:grid-cols-2 print:items-start print:gap-x-5 print:gap-y-3 print:space-y-0">
        {mostrar("platos") ? (
          <Lista titulo={esDia ? "Platos del día" : "Platos más vendidos"} nota={platosL.length ? `${platosL.length} receta${platosL.length === 1 ? "" : "s"}` : undefined} filas={filasPlatos} vacio={nada("platos vendidos")} />
        ) : null}
        {mostrar("costos") ? (
          <Lista titulo="Costos" nota={insumosL.length ? `${usd0(costos)} · ${insumosL.length} insumo${insumosL.length === 1 ? "" : "s"}` : undefined} filas={filasCostos} vacio={nada("costos")} />
        ) : null}
        {mostrar("compras") ? (
          <section className="break-inside-avoid">
            <TablaCompras
              filas={comprasL.map((c) => ({ id: c.insumoId, nombre: nombre(c.insumoId), cant: cant(c.cantidad, unidad(c.insumoId)), usd: c.usd }))}
              total={compras}
              vacio={nada("compras")}
            />
          </section>
        ) : null}
        {mostrar("mermas") ? (
          <Lista
            titulo="Mermas"
            nota={merma.porc != null ? <span style={{ color: ROJO }}>{fmtDec(merma.porc)} % al procesar</span> : undefined}
            filas={filasMermas}
            vacio={nada("mermas ni pérdidas")}
          />
        ) : null}
      </div>
      {sinDatos.length > 0 ? (
        <p className="text-[13px] text-cacao-mute">
          Sin {sinDatos.length > 1 ? `${sinDatos.slice(0, -1).join(", ")} ni ${sinDatos[sinDatos.length - 1]}` : sinDatos[0]} {esDia ? "este día" : "en el período"}.
        </p>
      ) : null}

      {esDia ? null : (
        <ListaDias dias={dias} filtro={filtro} hoy={hoy} insumosPorDia={insumosPorDia} insumosUsd={insumosUsd} hrefDia={hrefDia} />
      )}
    </div>
  );
}

function TablaCompras({ filas, total, vacio }: { filas: { id: string; nombre: string; cant: string; usd: number }[]; total: number; vacio: string }) {
  const [todo, setTodo] = useState(false);
  const resto = filas.length - SIN_VER;
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-cinzel text-base leading-tight text-cacao">Compras</h3>
        {filas.length ? <span className="text-[11px] tabular-nums text-cacao-mute">{fmtUsd(total)}</span> : null}
      </div>
      {filas.length === 0 ? (
        <p className="mt-1 text-[13px] text-cacao-mute">{vacio}</p>
      ) : (
        <table className="mt-1 w-full table-fixed text-[13px]">
          <colgroup>
            <col className="w-[44%]" />
            <col className="w-[28%]" />
            <col className="w-[28%]" />
          </colgroup>
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-widest text-cacao-mute">
              <th className="py-0.5 font-normal">Insumo</th>
              <th className="py-0.5 text-right font-normal">Cantidad</th>
              <th className="py-0.5 text-right font-normal">Total</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={f.id} className={`border-t border-marfil ${i >= SIN_VER && !todo ? "hidden print:table-row" : ""}`}>
                <td className="truncate py-1 pr-2 text-cacao">{f.nombre}</td>
                <td className="whitespace-nowrap py-1 pr-2 text-right tabular-nums text-cacao-soft">{f.cant}</td>
                <td className="whitespace-nowrap py-1 text-right font-bold tabular-nums text-cacao">{fmtUsd(f.usd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {resto > 0 ? (
        <button type="button" onClick={() => setTodo(!todo)} aria-expanded={todo} className="mt-1.5 text-[12px] font-semibold text-terracotta-deep underline print:hidden">
          {todo ? "Ver menos" : `Ver todo (${filas.length})`}
        </button>
      ) : null}
    </>
  );
}

const DIAS_VISIBLES = 7;

/** Una fila por día: fecha, cifras y el color contra el promedio. Toca para abrir el reporte del día. */
function ListaDias({
  dias,
  filtro,
  hoy,
  insumosPorDia,
  insumosUsd,
  hrefDia,
}: {
  dias: DiaHistorial[];
  filtro: Filtro;
  hoy: string;
  insumosPorDia: Map<string, FilaInsumo[]>;
  insumosUsd: (fecha: string) => number;
  hrefDia?: (fecha: string) => string;
}) {
  const [todo, setTodo] = useState(false);
  const m = metricaDe(filtro, insumosUsd);
  const prom = compararDia(0, dias.map((d) => m.valor(d))).promedio;
  const todos = filtro.length === 0;
  const v = (s: SeccionHistorial) => todos || filtro.includes(s);
  type Col = { t: string; f: (d: DiaHistorial) => string };
  const cols: Col[] = [];
  if (v("ventas")) cols.push({ t: "Ventas", f: (d) => (d.ventasUsd > 0 ? usd0(d.ventasUsd) : "—") });
  if (v("costos")) cols.push({ t: "Costos", f: (d) => (insumosUsd(d.fecha) > 0 ? usd0(insumosUsd(d.fecha)) : "—") });
  if (verGanancia(filtro))
    cols.push({
      t: "Ganancia",
      f: (d) => {
        const g = gananciaBruta(d.ventasUsd, (insumosPorDia.get(d.fecha) ?? []).map((x) => x.usd));
        return g.ganancia != null && (d.ventasUsd > 0 || insumosUsd(d.fecha) > 0) ? usd0(g.ganancia) : "—";
      },
    });
  if (v("platos")) cols.push({ t: "Platos", f: (d) => (d.platos > 0 ? fmtN(d.platos) : "—") });
  if (!todos && v("compras")) cols.push({ t: "Compras", f: (d) => (d.comprasUsd > 0 ? usd0(d.comprasUsd) : "—") });
  if (!todos && v("mermas")) cols.push({ t: "Merma", f: (d) => { const p = mermaProduccion(d.produccion).porc; return p == null ? "—" : `${fmtDec(p)} %`; } });

  // Solo los días que tienen algo en las columnas que se ven.
  const conMov = dias.filter((d) => cols.some((c) => c.f(d) !== "—"));
  const sinMov = dias.length - conMov.length;
  const grid = { gridTemplateColumns: `minmax(0,1.25fr) ${cols.map(() => "minmax(0,1fr)").join(" ")} 12px` };

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-cinzel text-base leading-tight text-cacao">Día por día</h3>
        <span className="text-[11px] text-cacao-mute print:hidden">{hrefDia ? "Toca un día para ver su reporte" : ""}</span>
      </div>
      <div className="mt-1 grid items-end gap-x-2 border-b border-marfil pb-1 text-[10px] uppercase tracking-widest text-cacao-mute" style={grid}>
        <span>Día</span>
        {cols.map((c) => (
          <span key={c.t} className="text-right">{c.t}</span>
        ))}
        <span />
      </div>
      <ul>
        {conMov.map((d, i) => {
          const valor = m.valor(d);
          const color = valor > 0 ? TONOS[tonoDeValor(valor, dias.filter((x) => m.valor(x) > 0).length >= 2 ? prom : null, m.sem)].barra : "#C9C3B5";
          const fila = (
            <div className="grid items-center gap-x-2 py-1.5 text-[12px] tabular-nums text-cacao" style={grid}>
              <span className="truncate text-[12px] font-semibold first-letter:uppercase">{d.fecha === hoy ? "Hoy" : fechaLarga(d.fecha).replace(".", "")}</span>
              {cols.map((c) => (
                <span key={c.t} className="text-right">{c.f(d)}</span>
              ))}
              <span className="size-2.5 justify-self-end rounded-full" style={{ background: color }} title="Color contra el promedio" />
            </div>
          );
          return (
            <li key={d.fecha} className={`border-b border-marfil/70 ${i >= DIAS_VISIBLES && !todo ? "hidden print:block" : ""}`}>
              {hrefDia ? (
                <Link href={hrefDia(d.fecha)} className="block rounded-lg px-0 hover:bg-marfil-soft/60" aria-label={`Ver el reporte de ${fDia(d.fecha, hoy)}`}>
                  {fila}
                </Link>
              ) : (
                fila
              )}
            </li>
          );
        })}
      </ul>
      {conMov.length > DIAS_VISIBLES ? (
        <button type="button" onClick={() => setTodo(!todo)} aria-expanded={todo} className="mt-1.5 text-[12px] font-semibold text-terracotta-deep underline print:hidden">
          {todo ? "Ver menos días" : `Ver los ${conMov.length} días`}
        </button>
      ) : null}
      {sinMov > 0 ? <p className="mt-1 text-[11px] text-cacao-mute">{sinMov} día{sinMov === 1 ? "" : "s"} sin movimientos</p> : null}
    </section>
  );
}
