"use client";

// Cuando un insumo se acaba o no alcanza, Bolo SUGIERE un reemplazo de nombre
// parecido (y la misma unidad) y deja elegir cualquier otro. Nada es obligatorio:
// se ignora con «Ahora no» (vuelve a salir mañana) y no bloquea ventas, compras
// ni recetas. Elegir uno cambia el insumo en las líneas de receta que llevan el
// original, tras una confirmación que dice dónde, y deja anotado
// «Temporal: antes X» para poder «Volver». Sin SQL nuevo.
//  · por defecto: lista completa (arriba de Insumos);
//  · `soloInsumoId`: solo ese insumo (ficha);
//  · `compacto`: una línea por insumo con enlace (Inicio).

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { listInsumos } from "@/lib/data/cocina";
import { aplicarCambiosLineas, listRecetas } from "@/lib/data/recetas";
import { fechaCivilCaracas } from "@/lib/data/jornada-cocina";
import { extractError } from "@/lib/data/error";
import {
  planCambio,
  planVolver,
  revisarFaltantes,
  temporalesVigentes,
  type Faltante,
  type Temporal,
} from "@/lib/sustitutos";
import { displayCantidad } from "@/lib/units";
import { stockParaAlcanzar } from "@/lib/stock-liviano";
import type { Insumo, Receta } from "@/lib/types";

const CLAVE = "bolo.sustitutos.ignorados";
const EVENTO = "bolo:recetas-cambiaron";

function leerIgnorados(): Set<string> {
  try {
    const hoy = fechaCivilCaracas();
    const raw = JSON.parse(window.localStorage.getItem(CLAVE) ?? "{}") as Record<string, string>;
    return new Set(Object.entries(raw).filter(([, d]) => d === hoy).map(([id]) => id));
  } catch {
    return new Set();
  }
}
function ignorarHoy(id: string) {
  try {
    const hoy = fechaCivilCaracas();
    const raw = JSON.parse(window.localStorage.getItem(CLAVE) ?? "{}") as Record<string, string>;
    const vigente = Object.fromEntries(Object.entries(raw).filter(([, d]) => d === hoy));
    window.localStorage.setItem(CLAVE, JSON.stringify({ ...vigente, [id]: hoy }));
  } catch {
    // sin almacenamiento: se ignora hasta recargar
  }
}

function lista(nombres: string[], max = 3): string {
  return nombres.length <= max ? nombres.join(", ") : `${nombres.slice(0, max).join(", ")} y ${nombres.length - max} más`;
}

export function SustitutosSugeridos({
  compacto = false,
  soloInsumoId,
  datos,
}: {
  compacto?: boolean;
  soloInsumoId?: string;
  /** Para pruebas visuales: datos ya cargados. */
  datos?: { insumos: Insumo[]; recetas: Receta[] };
}) {
  const [insumos, setInsumos] = useState<Insumo[]>(datos?.insumos ?? []);
  const [recetas, setRecetas] = useState<Receta[]>(datos?.recetas ?? []);
  const [ignorados, setIgnorados] = useState<Set<string>>(() => (typeof window === "undefined" ? new Set() : leerIgnorados()));
  const [version, setVersion] = useState(0);
  const [elegido, setElegido] = useState<{ x: Insumo; y: Insumo } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onCambio = () => setVersion((v) => v + 1);
    window.addEventListener(EVENTO, onCambio);
    return () => window.removeEventListener(EVENTO, onCambio);
  }, []);

  useEffect(() => {
    if (datos) return;
    let vivo = true;
    Promise.all([listInsumos(), listRecetas()])
      .then(([i, r]) => {
        if (!vivo) return;
        setInsumos(i);
        setRecetas(r);
      })
      .catch(() => {
        // Una sugerencia que no carga no debe tapar la pantalla.
      });
    return () => {
      vivo = false;
    };
  }, [datos, version]);

  const faltantes = useMemo(
    () => revisarFaltantes(insumos, recetas, ignorados).filter((f) => !soloInsumoId || f.insumo.id === soloInsumoId),
    [insumos, recetas, ignorados, soloInsumoId],
  );
  const temporales = useMemo(
    () =>
      temporalesVigentes(insumos, recetas).filter(
        (t) => !soloInsumoId || t.original?.id === soloInsumoId || t.actual?.id === soloInsumoId,
      ),
    [insumos, recetas, soloInsumoId],
  );

  if (faltantes.length === 0 && temporales.length === 0) return null;

  function ahoraNo(id: string) {
    ignorarHoy(id);
    setIgnorados(leerIgnorados());
    setElegido(null);
  }

  async function aplicar(cambios: ReturnType<typeof planCambio>) {
    setOcupado(true);
    setError(null);
    try {
      await aplicarCambiosLineas(cambios);
      setElegido(null);
      window.dispatchEvent(new Event(EVENTO));
      setVersion((v) => v + 1);
    } catch (e) {
      setError(extractError(e, "No se pudo cambiar."));
    } finally {
      setOcupado(false);
    }
  }

  if (compacto) {
    if (faltantes.length === 0) return null;
    return (
      <ul className="mt-3 space-y-1.5">
        {faltantes.slice(0, 3).map((f) => (
          <li key={f.insumo.id}>
            <Link
              href={`/cocina/insumos?insumo=${f.insumo.id}`}
              className="block rounded-xl bg-white px-3 py-2 text-sm text-cacao ring-1 ring-marfil hover:bg-marfil-light"
            >
              {f.estado === "agotado" ? "Se acabó" : "No alcanza"} <b>{f.insumo.nombre}</b>
              {f.sugeridos[0] ? <> · ¿usar {f.sugeridos[0].nombre}?</> : null}{" "}
              <span className="text-terracotta">Ver →</span>
            </Link>
          </li>
        ))}
        {faltantes.length > 3 && <li className="text-xs text-cacao-soft">y {faltantes.length - 3} más en Insumos</li>}
      </ul>
    );
  }

  return (
    <section aria-label="Sugerencias de sustitutos" className="mb-6 space-y-3">
      {faltantes.length > 0 && (
        <ul className="divide-y divide-marfil rounded-2xl bg-white px-4 ring-1 ring-marfil">
          {faltantes.map((f) => (
            <Fila
              key={f.insumo.id}
              f={f}
              elegido={elegido?.x.id === f.insumo.id ? elegido.y : null}
              ocupado={ocupado}
              onElegir={(y) => setElegido(y ? { x: f.insumo, y } : null)}
              onAhoraNo={() => ahoraNo(f.insumo.id)}
              onConfirmar={() => elegido && void aplicar(planCambio(f.insumo, elegido.y, recetas))}
            />
          ))}
        </ul>
      )}
      {temporales.length > 0 && (
        <ul className="space-y-1.5 rounded-2xl bg-marfil-soft px-4 py-3">
          {temporales.map((t) => (
            <FilaTemporal
              key={`${t.antes}-${t.actual?.id}`}
              t={t}
              ocupado={ocupado}
              onVolver={() => void aplicar(planVolver(t, recetas))}
            />
          ))}
        </ul>
      )}
      {error && <p className="text-xs text-terracotta-deep">{error}</p>}
    </section>
  );
}

function Fila({
  f,
  elegido,
  ocupado,
  onElegir,
  onAhoraNo,
  onConfirmar,
}: {
  f: Faltante<Insumo, Receta>;
  elegido: Insumo | null;
  ocupado: boolean;
  onElegir: (y: Insumo | null) => void;
  onAhoraNo: () => void;
  onConfirmar: () => void;
}) {
  const x = f.insumo;
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm text-cacao">
          {f.estado === "agotado" ? "Se acabó" : "No alcanza"} <b>{x.nombre}</b>
          {f.estado === "no_alcanza" && (
            <span className="text-cacao-soft"> (quedan {displayCantidad(stockParaAlcanzar(x), x.unidadBase)})</span>
          )}
          .<span className="block text-xs text-cacao-soft">Lo llevan: {lista(f.platos.map((r) => r.nombre))}.</span>
        </p>
        <button
          type="button"
          onClick={onAhoraNo}
          aria-label={`Ignorar ${x.nombre} por hoy`}
          className="shrink-0 text-[11px] uppercase tracking-widest text-cacao-soft hover:text-cacao"
        >
          Ahora no
        </button>
      </div>

      {elegido ? (
        <div className="mt-2 rounded-xl bg-marfil-soft p-3 text-sm text-cacao">
          <p>
            Poner <b>{elegido.nombre}</b> en lugar de <b>{x.nombre}</b> en {f.recetas.length === 1 ? "la receta" : `${f.recetas.length} recetas`}:{" "}
            {lista(f.recetas.map((r) => r.nombre), 4)}.
          </p>
          <p className="mt-1 text-xs text-cacao-soft">
            Las ventas descontarán {elegido.nombre} y el costo usará su precio. Queda anotado «Temporal: antes {x.nombre}» y
            puedes volver cuando quieras. No cambia ventas ya registradas.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={ocupado}
              onClick={onConfirmar}
              className="min-h-10 rounded-lg bg-cacao px-3 text-sm font-medium text-white hover:bg-terracotta disabled:opacity-50"
            >
              {ocupado ? "Cambiando…" : "Sí, cambiar"}
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => onElegir(null)}
              className="min-h-10 rounded-lg px-3 text-sm text-cacao ring-1 ring-marfil hover:bg-white"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {f.sugeridos.length > 0 && <span className="text-xs text-cacao-soft">Podrías usar:</span>}
          {f.sugeridos.map((y) => (
            <button
              key={y.id}
              type="button"
              onClick={() => onElegir(y)}
              className="min-h-9 rounded-full bg-white px-3 text-sm text-cacao ring-1 ring-terracotta/40 hover:bg-marfil-soft"
            >
              {y.nombre}
            </button>
          ))}
          {f.otros.length > 0 && (
            <select
              aria-label={`Elegir otro insumo en lugar de ${x.nombre}`}
              value=""
              onChange={(e) => onElegir(f.otros.find((o) => o.id === e.target.value) ?? null)}
              className="min-h-9 rounded-full bg-white px-3 text-sm text-cacao-soft ring-1 ring-marfil"
            >
              <option value="">{f.sugeridos.length > 0 ? "Otro insumo…" : "Elegir otro insumo…"}</option>
              {f.otros.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nombre}
                </option>
              ))}
            </select>
          )}
          {f.sugeridos.length === 0 && f.otros.length === 0 && (
            <span className="text-xs text-cacao-mute">No hay otro insumo en {x.unidadBase} con stock.</span>
          )}
        </div>
      )}
    </li>
  );
}

function FilaTemporal({ t, ocupado, onVolver }: { t: Temporal<Insumo, Receta>; ocupado: boolean; onVolver: () => void }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <p className="min-w-0 text-xs text-cacao-soft">
        {lista(t.recetas.map((r) => r.nombre))} usa{t.recetas.length === 1 ? "" : "n"}{" "}
        <b className="text-cacao">{t.actual?.nombre ?? "otro insumo"}</b> en lugar de {t.antes}
        {t.originalConStock ? <span className="text-cacao"> · ya hay {t.antes}</span> : null}.
      </p>
      {t.original && (
        <button
          type="button"
          disabled={ocupado}
          onClick={onVolver}
          className={`shrink-0 text-[11px] uppercase tracking-widest hover:text-cacao ${t.originalConStock ? "font-semibold text-terracotta" : "text-cacao-soft"}`}
        >
          Volver a {t.antes}
        </button>
      )}
    </li>
  );
}
