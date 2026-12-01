import Link from "next/link";
import type { ReactNode } from "react";
import { AREAS_COCINA, HOME_COCINA, type IdAreaCocina } from "./_areas";

const CLASE_ATRAS =
  "text-xs uppercase tracking-widest text-cacao-soft hover:text-cacao";

/**
 * Encabezado de una pantalla de Cocina: miga del área (enlace a su página
 * intermedia), título, descripción corta y flecha de regreso a la Home.
 */
export function CabeceraPagina({
  area,
  titulo,
  descripcion,
  atrasHref,
  atrasLabel,
  acciones,
  children,
}: {
  area?: IdAreaCocina;
  titulo: string;
  descripcion?: ReactNode;
  /** Por defecto, la Home de Cocina. */
  atrasHref?: string;
  atrasLabel?: string;
  acciones?: ReactNode;
  children?: ReactNode;
}) {
  const atras = atrasHref ?? HOME_COCINA.href;
  const etiquetaAtras = atrasLabel ?? `← ${HOME_COCINA.titulo}`;
  const miga = area ? AREAS_COCINA[area] : null;

  return (
    <section className="mb-8 flex items-end justify-between gap-4 flex-wrap">
      <div>
        {miga ? (
          <p className="font-display text-[11px] tracking-[0.4em]">
            <Link href={miga.href} className="text-cacao-soft hover:text-cacao">
              {miga.titulo}
            </Link>
          </p>
        ) : (
          <p className="font-display text-[11px] tracking-[0.4em] text-cacao-soft">Cocina</p>
        )}
        <h1 className="mt-2 font-cinzel text-2xl sm:text-3xl tracking-[0.12em] uppercase text-cacao">
          {titulo}
        </h1>
        {descripcion ? (
          <p className="mt-3 font-serif italic text-cacao-soft max-w-2xl">{descripcion}</p>
        ) : null}
        {children}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Link href={atras} className={CLASE_ATRAS}>
          {etiquetaAtras}
        </Link>
        {acciones}
      </div>
    </section>
  );
}
