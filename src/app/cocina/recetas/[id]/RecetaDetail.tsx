"use client";

import { fmtPorc } from "@/lib/decimal";

import { fmtUsd } from "@/lib/moneda";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Receta, Insumo, CocinaConfig } from "@/lib/types";
import { calcRentabilidad, categoriaRecetaLabel, precioConIva } from "@/lib/types";
import {
  getReceta,
  deleteReceta,
  setRecetaActivo,
  calcularCostoReceta,
  listRecetas,
} from "@/lib/data/recetas";
import { listInsumos } from "@/lib/data/cocina";
import { sinStock } from "@/lib/sustitutos";
import { getCocinaConfig } from "@/lib/data/cocinaConfig";
import { ordenarPorCantidadDesc } from "@/lib/units";
import {
  enlaceCambiarCosteo,
  opcionesFoodCost,
  probarFoodCost,
} from "@/lib/costeo-receta";
import { EnlaceVolver } from "@/components/EnlaceVolver";
import { RecetaForm } from "../RecetaForm";
import { ErrorBanner } from "@/components/ErrorBanner";
import { extractError } from "@/lib/data/error";
import { ErrorCarga } from "@/components/ErrorCarga";

export function RecetaDetail({
  id,
  planesActivos = false,
}: {
  id: string;
  planesActivos?: boolean;
}) {
  const router = useRouter();
  const [receta, setReceta] = useState<Receta | null>(null);
  const [allRecetas, setAllRecetas] = useState<Receta[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [config, setConfig] = useState<CocinaConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Error al CARGAR la receta (los errores de borrar/desactivar van aparte,
   *  en un aviso dentro de la página). */
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [noEncontrada, setNoEncontrada] = useState(false);
  const [intento, setIntento] = useState(0);
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [togglingActivo, setTogglingActivo] = useState(false);
  /** Food cost que se está probando (null = el objetivo). No se guarda. */
  const [fcPrueba, setFcPrueba] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [r, all, ins, cfg] = await Promise.all([
          getReceta(id),
          listRecetas(),
          listInsumos(),
          getCocinaConfig(),
        ]);
        if (!cancelled) {
          setReceta(r);
          setAllRecetas(all);
          setInsumos(ins);
          setConfig(cfg);
        }
      } catch (e) {
        if (!cancelled) {
          // PGRST116 = la consulta no devolvió la receta (no existe o se borró).
          if ((e as { code?: string })?.code === "PGRST116") setNoEncontrada(true);
          else setErrorCarga(extractError(e, "Error cargando"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, intento]);

  function reintentarCarga() {
    setLoading(true);
    setErrorCarga(null);
    setIntento((n) => n + 1);
  }

  async function handleDelete() {
    if (!receta) return;
    setError(null);
    setDeleting(true);
    try {
      await deleteReceta(receta.id);
      router.push("/cocina/recetas");
      router.refresh();
    } catch (e) {
      // Mostrar detalles completos del error de Supabase
      const err = e as {
        message?: string;
        details?: string;
        hint?: string;
        code?: string;
      };
      const msg = [
        err.message,
        err.details ? `Detalles: ${err.details}` : null,
        err.hint ? `Hint: ${err.hint}` : null,
        err.code ? `Código: ${err.code}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      setError(msg || "Error eliminando");
      setDeleting(false);
      setConfirmDel(false);
    }
  }

  async function toggleActivo(activo: boolean) {
    if (!receta) return;
    setError(null);
    setTogglingActivo(true);
    try {
      await setRecetaActivo(receta.id, activo);
      setReceta({ ...receta, activo });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : `Error al ${activo ? "reactivar" : "desactivar"}`,
      );
    } finally {
      setTogglingActivo(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl bg-white ring-1 ring-marfil p-8 text-center text-cacao-soft">
        Cargando...
      </div>
    );
  }
  if (errorCarga) {
    return (
      <ErrorCarga
        que="la receta"
        detalle={errorCarga}
        onReintentar={reintentarCarga}
      />
    );
  }
  if (noEncontrada || !receta) {
    return (
      <ErrorBanner>
        Esta receta no existe o fue borrada.{" "}
        <Link href="/cocina/recetas" className="underline ml-2">
          Volver a Recetas
        </Link>
      </ErrorBanner>
    );
  }

  if (editing) {
    return (
      <div>
        <p className="font-display text-[11px] tracking-[0.4em] text-cacao-soft mb-2">
          Editar receta
        </p>
        <h1 className="font-cinzel text-2xl text-cacao mb-6">
          {receta.nombre}
        </h1>
        <RecetaForm
          existing={receta}
          planesActivos={planesActivos}
          onSaved={(updated) => {
            setReceta(updated);
            setEditing(false);
            // Scroll al top para que se vea claramente el detalle actualizado
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </div>
    );
  }

  const { total, porPorcion, lineas } = calcularCostoReceta(receta, insumos, allRecetas);
  const precio =
    receta.precioSugeridoUsd && receta.precioSugeridoUsd > 0 ? receta.precioSugeridoUsd : null;
  const rent = config ? calcRentabilidad(porPorcion, precio, config) : null;
  // Calculadora: el food cost objetivo viene marcado; los demás se tocan para
  // probar. Nada se guarda aquí: «Cambiar costeo» lleva a Costeo con ese % puesto.
  const opciones = config ? opcionesFoodCost(config.foodCostObjetivoPorc) : [];
  const fcElegido = fcPrueba ?? config?.foodCostObjetivoPorc ?? null;
  const prueba =
    config && fcElegido != null ? probarFoodCost(porPorcion, fcElegido, config) : null;
  const tono =
    rent?.semaforo === "verde"
      ? "text-[#15803D]"
      : rent?.semaforo === "amarillo"
        ? "text-[#A16207]"
        : rent?.semaforo === "rojo"
          ? "text-terracotta"
          : "text-cacao-mute";
  const datos = [
    receta.esSubreceta
      ? "Sub-receta"
      : receta.categoria
        ? categoriaRecetaLabel(receta.categoria)
        : null,
    `${receta.porciones} ${receta.porciones === 1 ? "porción" : "porciones"}`,
    receta.rendimiento && receta.rendimiento > 0
      ? `rinde ${receta.rendimiento} ${receta.rendimientoUnidad ?? ""}`.trim()
      : null,
    receta.tiempoPrepMin ? `prep ${receta.tiempoPrepMin} min` : null,
    receta.tiempoCoccionMin ? `cocción ${receta.tiempoCoccionMin} min` : null,
    receta.temperatura || null,
  ].filter(Boolean);
  const textos = (
    [
      ["Procedimiento", receta.procedimiento],
      ["Presentación", receta.presentacion],
      ["Notas del chef", receta.notasChef],
      ["Variaciones", receta.variaciones],
    ] as [string, string | undefined][]
  ).filter((t): t is [string, string] => !!t[1]?.trim());
  const ordenadas = ordenarPorCantidadDesc(lineas);
  const insumosOrd = ordenadas.filter((l) => !l.subrecetaId);
  const subrecetasOrd = ordenadas.filter((l) => l.subrecetaId);
  const agotadoDe = (id?: string) => {
    const ins = id ? insumos.find((x) => x.id === id) : undefined;
    return !!ins && ins.activo && sinStock(ins);
  };
  const renderLinea = (i: (typeof lineas)[number]) => (
    <li key={i.id} className="py-1.5 flex items-baseline gap-2 text-sm">
      <span className="flex-1 min-w-0 text-cacao">
        {i.nombre}
        {i.observaciones && (
          <span className="text-xs text-cacao-mute italic"> · {i.observaciones}</span>
        )}
        {i.mermaPorc != null && (
          <span className="text-[11px] text-cacao-mute"> · merma {fmtPorc(i.mermaPorc)}</span>
        )}
        {agotadoDe(i.insumoId) && (
          <Link href={`/cocina/insumos?insumo=${i.insumoId}`} className="text-[11px] text-terracotta underline-offset-2 hover:underline">
            {" "}
            · agotado, ver sustitutos
          </Link>
        )}
        {i.sinConversion && (
          <span className="text-[11px] text-terracotta">
            {" "}
            · «{i.unidad}» no se convierte, revisa la unidad
          </span>
        )}
      </span>
      <span className="text-cacao-soft tabular-nums whitespace-nowrap">
        {i.cantidad} {i.unidad}
      </span>
      <span className="w-14 text-right text-cacao-mute text-xs tabular-nums">
        {i.costoSubtotal !== undefined && i.costoSubtotal > 0 ? fmtUsd(i.costoSubtotal) : ""}
      </span>
    </li>
  );

  return (
    <div className="space-y-4">
      <section>
        <EnlaceVolver href="/cocina/recetas" label="Recetas" />
        <div className="mt-2 flex items-start justify-between gap-3">
          <h1 className="min-w-0 font-cinzel text-2xl sm:text-3xl text-cacao tracking-[0.06em]">
            {receta.nombre}
            {!receta.activo && (
              <span className="align-middle ml-2 text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-marfil-light text-cacao-soft ring-1 ring-marfil">
                Inactiva
              </span>
            )}
          </h1>
          <a
            href={`/api/cocina/recetas/${receta.id}/pdf`}
            target="_blank"
            rel="noopener"
            title="Ficha para la cocina, sin costos"
            className="shrink-0 rounded-lg ring-1 ring-cacao px-3 py-1.5 text-cacao hover:bg-marfil-soft text-xs font-medium"
          >
            PDF
          </a>
        </div>
        <p className="mt-1 text-xs text-cacao-soft">{datos.join(" · ")}</p>
        {receta.perfil && (
          <p className="mt-1 font-serif italic text-sm text-cacao-soft">{receta.perfil}</p>
        )}
        {receta.fotoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={receta.fotoUrl}
            alt={receta.nombre}
            className="mt-3 w-full max-h-48 object-cover rounded-2xl ring-1 ring-marfil"
          />
        )}
      </section>

      {/* Costeo: lo guardado arriba; abajo, la prueba con otro food cost. */}
      <section className="rounded-2xl bg-white ring-1 ring-marfil p-4">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-cacao-mute">Costo</div>
            <div className="font-cinzel text-xl text-cacao tabular-nums">{fmtUsd(porPorcion)}</div>
          </div>
          {!receta.esSubreceta && (
            <>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-cacao-mute">Precio</div>
                <div className="font-cinzel text-xl text-cacao tabular-nums">
                  {precio != null ? fmtUsd(precio) : "—"}
                </div>
                {precio != null && config && (
                  <div className="text-[10px] text-cacao-mute tabular-nums">
                    {fmtUsd(precioConIva(precio, config.ivaPorc))} con IVA
                  </div>
                )}
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-cacao-mute">Food cost</div>
                <div className={`font-cinzel text-xl tabular-nums ${tono}`}>
                  {rent?.foodCostPorc != null ? fmtPorc(rent.foodCostPorc) : "—"}
                </div>
                {rent?.margenBrutoPorc != null && (
                  <div className={`text-[10px] tabular-nums ${tono}`}>
                    margen {fmtPorc(rent.margenBrutoPorc)}
                  </div>
                )}
              </div>
            </>
          )}
          {receta.esSubreceta && receta.rendimiento && receta.rendimiento > 0 && (
            <div className="col-span-2">
              <div className="text-[10px] uppercase tracking-widest text-cacao-mute">
                Por {receta.rendimientoUnidad || "unidad"}
              </div>
              <div className="font-cinzel text-xl text-cacao tabular-nums">
                {fmtUsd(total / receta.rendimiento)}
              </div>
            </div>
          )}
        </div>

        {!receta.esSubreceta && config && porPorcion > 0 && (
          <div className="mt-3 border-t border-marfil pt-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Probar food cost">
              {opciones.map((fc) => {
                const sel = fc === fcElegido;
                const objetivo = fc === config.foodCostObjetivoPorc;
                return (
                  <button
                    key={fc}
                    type="button"
                    aria-pressed={sel}
                    onClick={() => setFcPrueba(fc)}
                    className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ring-1 ${
                      sel ? "bg-cacao text-white ring-cacao" : "bg-white text-cacao ring-marfil hover:bg-marfil-soft"
                    }`}
                  >
                    {String(fc).replace(".", ",")}%{objetivo ? " · objetivo" : ""}
                  </button>
                );
              })}
            </div>
            {prueba && (
              <div className="mt-2 flex items-end justify-between gap-3">
                <p className="text-sm text-cacao leading-snug">
                  <span className="font-cinzel text-lg tabular-nums">{fmtUsd(prueba.precio)}</span>
                  <span className="text-xs text-cacao-mute tabular-nums">
                    {" "}
                    · {fmtUsd(prueba.precioConIva)} con IVA
                  </span>
                  <br />
                  <span className="text-xs text-cacao-soft tabular-nums">
                    Ganas {fmtUsd(prueba.ganancia)} por plato · margen {fmtPorc(prueba.margenBrutoPorc)}
                    {config.gastosOperativosPorc > 0 && <> · neto {fmtPorc(prueba.margenNetoPorc)}</>}
                  </span>
                </p>
                <Link
                  href={enlaceCambiarCosteo(receta.id, prueba.foodCostPorc)}
                  className="shrink-0 rounded-lg bg-cacao text-white px-3 py-2 text-xs font-medium hover:bg-terracotta"
                >
                  Cambiar costeo
                </Link>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Ingredientes */}
      <section className="rounded-2xl bg-white ring-1 ring-marfil p-4">
        <h2 className="font-display text-[10px] tracking-[0.3em] uppercase text-cacao-mute">
          Ingredientes
        </h2>
        <ul className="mt-1 divide-y divide-marfil">{insumosOrd.map(renderLinea)}</ul>
        {subrecetasOrd.length > 0 && (
          <>
            <h3 className="mt-3 font-display text-[10px] tracking-[0.3em] uppercase text-cacao-mute">
              Sub-recetas
            </h3>
            <ul className="divide-y divide-marfil">{subrecetasOrd.map(renderLinea)}</ul>
          </>
        )}
        {receta.porciones > 1 && (
          <div className="mt-2 border-t border-marfil pt-2 text-right text-xs text-cacao-soft tabular-nums">
            Receta completa {fmtUsd(total)} · {receta.porciones} porciones
          </div>
        )}
      </section>

      {/* Procedimiento, presentación, notas y variaciones: una sola ficha. */}
      {textos.length > 0 && (
        <section className="rounded-2xl bg-white ring-1 ring-marfil p-4 space-y-3">
          {textos.map(([titulo, texto]) => (
            <div key={titulo}>
              <h2 className="font-display text-[10px] tracking-[0.3em] uppercase text-cacao-mute">
                {titulo}
              </h2>
              <p className="mt-1 font-serif text-sm text-cacao whitespace-pre-wrap leading-relaxed">
                {texto}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Error visible si algo falla en cualquier acción */}
      {error && <ErrorBanner>{error}</ErrorBanner>}

      {/* Acciones */}
      <section className="flex flex-wrap gap-3 justify-end items-center">
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-lg ring-1 ring-cacao px-4 py-2 text-cacao hover:bg-marfil-soft text-sm"
          >
            Editar
          </button>
          {receta.activo ? (
            <button
              type="button"
              onClick={() => toggleActivo(false)}
              disabled={togglingActivo}
              className="rounded-lg ring-1 ring-cacao-soft px-4 py-2 text-cacao-soft hover:bg-marfil-soft text-sm disabled:opacity-50"
              title="Ocultar del recetario sin borrar (conserva el histórico). Se puede reactivar."
            >
              {togglingActivo ? "..." : "Desactivar"}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => toggleActivo(true)}
                disabled={togglingActivo}
                className="rounded-lg ring-1 ring-cacao px-4 py-2 text-cacao hover:bg-marfil-soft text-sm font-medium disabled:opacity-50"
                title="Volver a activar esta receta"
              >
                {togglingActivo ? "..." : "Reactivar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setConfirmDel(true);
                }}
                className="rounded-lg ring-1 ring-terracotta px-4 py-2 text-terracotta hover:bg-[#F9EBE7] text-sm font-medium"
              >
                Eliminar receta
              </button>
            </>
          )}
        </div>
      </section>

      {/* Modal de confirmación in-page (más confiable que confirm() nativo) */}
      {confirmDel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-cacao/40 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setConfirmDel(false);
          }}
        >
          <div className="rounded-2xl bg-white ring-1 ring-marfil p-6 max-w-md w-full">
            <h3 className="font-cinzel text-xl text-cacao">
              ¿Eliminar esta receta?
            </h3>
            <p className="mt-3 font-serif italic text-cacao-soft text-sm">
              Se va a eliminar <strong className="not-italic font-medium text-cacao">{receta.nombre}</strong>{" "}
              y todos sus ingredientes. Las ventas registradas con esta receta
              se conservan pero quedarán sin vínculo.
            </p>
            <p className="mt-2 text-xs text-terracotta uppercase tracking-widest">
              Esta acción no se puede revertir.
            </p>
            <div className="mt-6 flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setConfirmDel(false)}
                disabled={deleting}
                className="rounded-lg ring-1 ring-marfil px-4 py-2 text-cacao hover:bg-marfil-soft text-sm disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="rounded-lg bg-terracotta text-white px-4 py-2 font-medium hover:bg-terracotta-deep text-sm disabled:opacity-50"
              >
                {deleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
