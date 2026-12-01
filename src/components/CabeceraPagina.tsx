import type { ReactNode } from "react";
import { EnlaceVolver } from "@/components/EnlaceVolver";
import { INICIO, volverNav, type ModuloNavId } from "@/lib/navegacion.mjs";

/**
 * Encabezado de una pantalla: enlace de retorno arriba del título, título,
 * descripción corta y, a la derecha, solo acciones (nunca otro retorno).
 *
 * `volver`:
 *  - sin valor: la Home del módulo («← Cocina»), para categorías y hubs.
 *  - "inicio": la Home de la plataforma («← Inicio»), para la Home de un módulo.
 *  - { href, label }: la pantalla padre, para pantallas internas.
 */
export function CabeceraPagina({
  modulo,
  titulo,
  descripcion,
  volver,
  acciones,
  children,
  className = "mb-8",
}: {
  modulo: ModuloNavId;
  titulo: string;
  descripcion?: ReactNode;
  volver?: "inicio" | { href: string; label: string };
  acciones?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const atras =
    volver === "inicio"
      ? { href: INICIO.href, label: INICIO.titulo }
      : volver
        ? volver
        : (() => {
            const m = volverNav(modulo);
            return { href: m.href, label: m.titulo };
          })();

  return (
    <section className={`${className} flex items-end justify-between gap-4 flex-wrap`}>
      <div>
        <EnlaceVolver href={atras.href} label={atras.label} />
        <h1 className="mt-2 font-cinzel text-2xl sm:text-3xl tracking-[0.12em] uppercase text-cacao">
          {titulo}
        </h1>
        {descripcion ? (
          <p className="mt-3 font-serif italic text-cacao-soft max-w-2xl">{descripcion}</p>
        ) : null}
        {children}
      </div>
      {acciones ? <div className="flex flex-wrap items-center justify-end gap-3">{acciones}</div> : null}
    </section>
  );
}
