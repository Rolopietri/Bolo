"use client";

// Panel de cocina (boceto aprobado por Lucia): el flujo completo, siempre a la
// vista, de arriba abajo: Almacén → Producción → En uso → Ventas. Vertical y
// compacto para el teléfono, sin sombras. Lo que no hay se queda vacío, con un
// estado breve; nunca se muestran datos de ejemplo.
//
// Datos reales:
//  · Almacén    listInsumos() (stock_actual, stock_minimo, categoría) y, si no
//               hay mínimo, el umbral de «se acaba pronto» (mismo consumo
//               que Inventario: cargarConsumoYTasa)
//  · Producción lotes abiertos (procesamientos_abiertos) y merma de los
//               procesamientos desde que abrió la jornada
//  · En uso     cocina_tablero_en_uso() (viene de la jornada anterior / habilitado hoy)
//  · Ventas     ventas desde que abrió la jornada (sin mermas)
// Cada aro lleva solo nombre y cantidad, siempre dentro del círculo.

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ErrorCarga } from "@/components/ErrorCarga";
import { listInsumos } from "@/lib/data/cocina";
import { extractError } from "@/lib/data/error";
import { fechaCivilCaracas, listTableroEnUso } from "@/lib/data/jornada-cocina";
import { listLotesAbiertos, listProcesamientosRango } from "@/lib/data/procesamientos";
import { listRecetas } from "@/lib/data/recetas";
import { listVentasRango } from "@/lib/data/ventas";
import {
  armarAlmacen,
  armarItemsEnUso,
  armarMesa,
  categoriasEnUso,
  partirPorOrigen,
  resumenMerma,
  resumenVentas,
  tamanioAro,
  type CategoriaAlmacen,
  type ItemEnUso,
  type ItemMesa,
  type LineaAlmacen,
  type LineaVenta,
  type ResumenMerma,
} from "@/lib/tablero-en-uso";
import { displayCantidad } from "@/lib/units";
import { AroPanel, NARANJA, TURQUESA, VERDE_OSCURO, type Tramo } from "./AroPanel";
import { cargarConsumoYTasa } from "./TableroInventario";
import { ALERTA_PEDIR, FrascoAlmacen } from "./FrascoAlmacen";

const REFRESCO_MS = 30000;
const MAX_VENTAS = 8;

type Vista = "completo" | "categorias";

type Datos = {
  almacen: CategoriaAlmacen[];
  mesa: ItemMesa[];
  merma: ResumenMerma;
  /** null = falta la migración de jornadas. */
  enUso: ItemEnUso[] | null;
  ventas: LineaVenta[];
};

const fmtPct = (n: number) => `${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
const fmtNum = (n: number) => n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function tramosEnUso(it: ItemEnUso): Tramo[] {
  return [
    { fraccion: it.fillAnterior, color: VERDE_OSCURO },
    { fraccion: it.fillHoy, color: TURQUESA },
  ];
}

export type AroDato = { key: string; nombre: string; cantidad: string; tramos: Tramo[]; colorCantidad?: string };

export function ArosCaja({ items, minS }: { items: AroDato[]; minS?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(360);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAncho(Math.max(40, el.clientWidth));
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return () => ro.disconnect();
  }, []);
  const fino = ancho < 480;
  const gap = fino ? 4 : 6;
  const size = tamanioAro(ancho, items.length, fino ? 112 : 148, minS ?? (fino ? 76 : 84), gap);
  return (
    <div ref={ref} className="flex w-full min-w-0 flex-wrap items-start" style={{ gap }}>
      {items.map((it) => (
        <AroPanel key={it.key} nombre={it.nombre} cantidad={it.cantidad} size={size} tramos={it.tramos} colorCantidad={it.colorCantidad} />
      ))}
    </div>
  );
}

function Flecha({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 26" width={14} className="block" aria-hidden="true">
      <path d="M12 1 v16 M5 12 l7 12 7-12" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Un camino entre dos tarjetas. */
export function Camino({ etiqueta, color = NARANJA }: { etiqueta: string; color?: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 py-1" aria-hidden="true">
      <Flecha color={color} />
      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-cacao-soft">{etiqueta}</span>
    </div>
  );
}

/** Producción → En uso (subrecetas) y Almacén → En uso (materia prima). Siempre visibles. */
function DosCaminos() {
  return (
    <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 py-1" aria-hidden="true">
      <div className="flex flex-col items-center gap-0.5">
        <Flecha color={NARANJA} />
        <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-terracotta-deep">Desde Producción</span>
      </div>
      <div className="flex flex-col items-center gap-0.5">
        <Flecha color={TURQUESA} />
        <span className="text-[10px] font-bold uppercase tracking-[0.08em]" style={{ color: VERDE_OSCURO }}>Desde Almacén</span>
      </div>
    </div>
  );
}

export function Zona({ eyebrow, titulo, children }: { eyebrow: string; titulo: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 break-inside-avoid flex-col gap-3 rounded-2xl border border-marfil bg-white p-3">
      <div>
        <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">{eyebrow}</div>
        <h2 className="font-cinzel text-xl leading-tight text-cacao">{titulo}</h2>
      </div>
      {children}
    </section>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="text-sm text-cacao-mute">{children}</p>;
}

function FrascosCaja({ items }: { items: LineaAlmacen[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(360);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAncho(Math.max(64, el.clientWidth));
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return () => ro.disconnect();
  }, []);
  const fino = ancho < 480;
  const gap = fino ? 8 : 10;
  const size = tamanioAro(ancho, items.length, fino ? 96 : 108, fino ? 76 : 84, gap);
  return (
    <div ref={ref} className="flex w-full min-w-0 flex-wrap items-start" style={{ gap }} aria-label="Frascos del almacén">
      {items.map((l) => (
        <FrascoAlmacen
          key={l.insumoId}
          nombre={l.nombre}
          cantidad={displayCantidad(l.cantidad, l.unidadBase)}
          stock={l.cantidad}
          referencia={l.referencia}
          ancho={size}
        />
      ))}
    </div>
  );
}

function Almacen({ categorias }: { categorias: CategoriaAlmacen[] }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const elegida = categorias.find((c) => c.nombre === abierta) ?? null;
  return (
    <Zona eyebrow="Inventario" titulo="Almacén">
      {categorias.length === 0 ? (
        <Vacio>Todavía no hay insumos.</Vacio>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {categorias.map((c) => (
              <button
                key={c.nombre}
                type="button"
                aria-expanded={abierta === c.nombre}
                onClick={() => setAbierta(abierta === c.nombre ? null : c.nombre)}
                className={`min-w-0 rounded-xl bg-marfil-soft px-2.5 py-2 text-left ring-1 ${abierta === c.nombre ? "ring-terracotta" : "ring-marfil hover:ring-cacao-mute"}`}
              >
                <div className="truncate text-sm font-bold text-cacao">{c.nombre}</div>
                <div className="text-xs text-cacao-soft">
                  {c.n}
                  {c.porPedir > 0 ? <span className="font-bold" style={{ color: ALERTA_PEDIR }}> · {c.porPedir} por pedir</span> : null}
                </div>
              </button>
            ))}
          </div>
          {elegida ? <FrascosCaja items={elegida.items} /> : null}
        </>
      )}
    </Zona>
  );
}

export function Papelera({ fill }: { fill: number }) {
  const clipId = `papelera-${useId().replace(/:/g, "")}`;
  const f = Math.max(0, Math.min(1, fill));
  const T = { x: 48, y: 100 };
  const cuerpo = `M${T.x - 30},${T.y - 72} L${T.x + 30},${T.y - 72} L${T.x + 24},${T.y} Q${T.x},${T.y + 4} ${T.x - 24},${T.y} Z`;
  return (
    <svg viewBox="0 0 96 120" width="100%" className="block shrink-0" style={{ maxWidth: 44 }} aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d={cuerpo} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x={T.x - 34} y={T.y - 72} width={68} height={80} fill="#F1EEE7" />
        <rect x={T.x - 34} y={T.y - 72 * f} width={68} height={72 * f + 6} fill="#E15B4C" />
      </g>
      <path d={cuerpo} fill="none" stroke="#1D1D1B" strokeWidth={2.5} strokeLinejoin="round" />
      <rect x={T.x - 36} y={T.y - 84} width={72} height={8} rx={4} fill="#1D1D1B" />
      <rect x={T.x - 9} y={T.y - 91} width={18} height={6} rx={3} fill="#1D1D1B" />
    </svg>
  );
}

function Produccion({ mesa, merma }: { mesa: ItemMesa[]; merma: ResumenMerma }) {
  const aros: AroDato[] = mesa.map((m) => ({
    key: m.insumoId,
    nombre: m.nombre,
    cantidad: displayCantidad(m.cantidad, m.unidadBase),
    tramos: [{ fraccion: 1, color: NARANJA }],
    colorCantidad: "#D4481A",
  }));
  return (
    <Zona eyebrow="Cocina" titulo="Producción">
      <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-marfil-soft p-2">
          <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-cacao-mute">Mesa</div>
          {aros.length === 0 ? <Vacio>Nada en la mesa.</Vacio> : <ArosCaja items={aros} />}
        </div>
        <div className="flex min-w-0 items-center gap-2.5 rounded-xl bg-marfil-soft p-2">
          <Papelera fill={merma.porc == null ? 0 : merma.porc / 100} />
          <div className="min-w-0">
            <div className="font-cinzel text-base leading-tight text-cacao">Merma</div>
            {merma.porc == null ? (
              <div className="text-xs text-cacao-mute">Nada procesado</div>
            ) : (
              <>
                <div className="text-sm font-bold text-[#D64534]">{displayCantidad(merma.merma, "g")}</div>
                <div className="mt-0.5 inline-block rounded-full bg-[#F9EBE7] px-2 py-px text-[10px] font-bold text-[#D64534]">
                  {fmtPct(merma.porc)} de lo procesado
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </Zona>
  );
}

function Segmentado({ valor, onCambio }: { valor: Vista; onCambio: (v: Vista) => void }) {
  const opciones: { id: Vista; label: string }[] = [
    { id: "completo", label: "Completo" },
    { id: "categorias", label: "Por categorías" },
  ];
  return (
    <div role="group" aria-label="Vista de en uso" className="inline-flex max-w-full flex-wrap items-center gap-0.5 self-start rounded-full bg-marfil-soft p-0.5 ring-1 ring-marfil">
      {opciones.map((o) => {
        const activo = valor === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={activo}
            onClick={() => onCambio(o.id)}
            className={`min-h-[28px] rounded-full px-3 text-xs font-bold ${activo ? "bg-[#E4F3EA] text-[#2F7A49]" : "text-cacao-soft hover:text-cacao"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Chip({ label, activo, onClick }: { label: string; activo: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`min-h-[28px] rounded-full px-3 text-xs font-bold ring-1 ${activo ? "bg-[#E4F3EA] text-[#2F7A49] ring-[#57B98F]" : "bg-white text-cacao ring-marfil hover:bg-marfil-soft"}`}
    >
      {label}
    </button>
  );
}

function Punto({ color }: { color: string }) {
  return <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />;
}

const cantidadEnUso = (it: ItemEnUso, valor = it.cantidad) => displayCantidad(valor, it.unidadBase);

function Detalle({ items }: { items: ItemEnUso[] }) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-cacao-soft">
        <span className="inline-flex items-center gap-1.5"><Punto color={VERDE_OSCURO} />Jornada anterior</span>
        <span className="inline-flex items-center gap-1.5"><Punto color={TURQUESA} />Habilitado hoy</span>
      </div>
      {items.map((it) => (
        <div key={it.insumoId} className="flex min-w-0 flex-wrap items-center gap-3">
          <AroPanel nombre={it.nombre} cantidad={cantidadEnUso(it)} size={96} tramos={tramosEnUso(it)} sinNombre />
          <div className="min-w-0 flex-1" style={{ flexBasis: 140 }}>
            <div className="break-words font-cinzel text-lg leading-tight text-cacao">{it.nombre}</div>
            <div className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5" style={{ color: VERDE_OSCURO }} title="Jornada anterior">
                <Punto color={VERDE_OSCURO} />{cantidadEnUso(it, it.anterior)}
              </span>
              <span className="inline-flex items-center gap-1.5" style={{ color: TURQUESA }} title="Habilitado hoy">
                <Punto color={TURQUESA} />{cantidadEnUso(it, it.hoy)}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function EnUso({ items, sinMigracion, ventas }: { items: ItemEnUso[]; sinMigracion: boolean; ventas: LineaVenta[] }) {
  const [vista, setVista] = useState<Vista>("completo");
  const [categoria, setCategoria] = useState<string | null>(null);
  const categorias = useMemo(() => categoriasEnUso(items), [items]);
  const elegida = categoria && categorias.includes(categoria) ? categoria : (categorias[0] ?? null);
  const origen = useMemo(() => partirPorOrigen(items), [items]);
  const deCategoria = useMemo(() => items.filter((i) => i.categoria === elegida), [items, elegida]);
  const aroDe = (it: ItemEnUso): AroDato => ({ key: it.insumoId, nombre: it.nombre, cantidad: cantidadEnUso(it), tramos: tramosEnUso(it) });
  const masVentas = Math.max(0, ventas.length - MAX_VENTAS);

  return (
    <Zona eyebrow="Listos" titulo="En uso">
      <Segmentado valor={vista} onCambio={setVista} />
      {sinMigracion ? (
        <Vacio>Falta activar el cierre de jornada en la base de datos para ver lo que está en uso.</Vacio>
      ) : items.length === 0 ? (
        <Vacio>No hay nada en uso por ahora.</Vacio>
      ) : vista === "completo" ? (
        <>
          {origen.subrecetas.length > 0 ? (
            <>
              <div className="text-[11px] font-bold text-cacao-soft">Subrecetas</div>
              <ArosCaja items={origen.subrecetas.map(aroDe)} />
            </>
          ) : null}
          {origen.directo.length > 0 ? <ArosCaja items={origen.directo.map(aroDe)} /> : null}
        </>
      ) : (
        <>
          <div className="flex w-full flex-wrap gap-1">
            {categorias.map((c) => (
              <Chip key={c} label={c} activo={c === elegida} onClick={() => setCategoria(c)} />
            ))}
          </div>
          {deCategoria.length > 0 ? <Detalle items={deCategoria} /> : null}
        </>
      )}
      <Camino etiqueta="Hacia ventas" color="#9A9A95" />
      <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-marfil-soft p-2">
        {ventas.length === 0 ? (
          <Vacio>Todavía no hay ventas.</Vacio>
        ) : (
          <>
            {ventas.slice(0, MAX_VENTAS).map((v) => (
              <div key={v.nombre} className="flex justify-between gap-2 text-xs text-cacao">
                <span className="min-w-0 truncate font-bold" title={v.nombre}>{v.nombre}</span>
                <span className="font-semibold text-cacao-soft">{fmtNum(v.cantidad)}</span>
              </div>
            ))}
            {masVentas > 0 ? <div className="text-[11px] text-cacao-mute">y {masVentas} más</div> : null}
          </>
        )}
      </div>
    </Zona>
  );
}

export function PanelClient() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [filas, insumos, recetas, lotes] = await Promise.all([
        listTableroEnUso(),
        listInsumos(),
        listRecetas(),
        listLotesAbiertos(),
      ]);
      // La jornada abierta empezó en `jornadaIniciadoAt`; producción y ventas se leen desde ese día.
      const inicio = filas?.find((f) => f.jornadaIniciadoAt)?.jornadaIniciadoAt ?? null;
      const hoy = fechaCivilCaracas();
      const desde = inicio ? fechaCivilCaracas(new Date(inicio)) : hoy;
      const hasta = desde > hoy ? desde : hoy;
      const [procs, ventas, consumoPack] = await Promise.all([
        listProcesamientosRango(desde, hasta),
        listVentasRango(desde, hasta),
        cargarConsumoYTasa(insumos),
      ]);
      setDatos({
        almacen: armarAlmacen(insumos, consumoPack.consumo),
        mesa: armarMesa(lotes, insumos),
        merma: resumenMerma(procs, insumos),
        // Las recetas no tienen saldo: sin cantidadEnUso ninguna entra como subreceta.
        enUso: filas === null ? null : armarItemsEnUso(filas, insumos, recetas),
        ventas: resumenVentas(ventas),
      });
      setError(null);
    } catch (e) {
      setError(extractError(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    // Carga inicial y refresco suave mientras la pantalla está a la vista.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void cargar();
    }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [cargar]);

  if (error && datos === null) {
    return <ErrorCarga que="el panel" detalle={error} onReintentar={() => void cargar()} reintentando={cargando} />;
  }
  if (datos === null) {
    return <p className="text-sm text-cacao-soft">Cargando…</p>;
  }

  return (
    <div className="flex flex-col">
      {error ? <ErrorCarga que="el panel" detalle={error} onReintentar={() => void cargar()} reintentando={cargando} desactualizado className="mb-2" /> : null}
      <Almacen categorias={datos.almacen} />
      <Camino etiqueta="Hacia producción" />
      <Produccion mesa={datos.mesa} merma={datos.merma} />
      <DosCaminos />
      <EnUso items={datos.enUso ?? []} sinMigracion={datos.enUso === null} ventas={datos.ventas} />
    </div>
  );
}
