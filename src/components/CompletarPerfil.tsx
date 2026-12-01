"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  guardarMiPerfil,
  leerEstadoPerfil,
  type EstadoPerfil,
} from "@/lib/data/perfil";

const RUTAS_LIBRES = ["/login", "/restablecer", "/auth", "/operador", "/wifi"];

/**
 * Si falta el nombre de quien maneja la cuenta (o el del negocio, cuando
 * la persona puede configurarlo), pide esos datos una vez. No se puede
 * cerrar hasta completarlos.
 */
export function CompletarPerfil() {
  const path = usePathname() || "/";
  const libre = RUTAS_LIBRES.some((r) => path === r || path.startsWith(`${r}/`));
  const [estado, setEstado] = useState<EstadoPerfil | null>(null);
  const [nombrePersona, setNombrePersona] = useState("");
  const [nombreNegocio, setNombreNegocio] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (libre) return;
    let cancel = false;
    leerEstadoPerfil()
      .then((e) => {
        if (cancel) return;
        setEstado(e);
        setNombrePersona(e.nombrePersona ?? "");
        setNombreNegocio(e.nombreNegocio);
      })
      .catch(() => {
        if (!cancel) setEstado(null);
      });
    return () => {
      cancel = true;
    };
  }, [libre]);

  if (libre || listo || !estado) return null;
  const pidePersona = estado.personaPendiente;
  const pideNegocio = estado.puedeConfigurar && estado.negocioPendiente;
  if (!pidePersona && !pideNegocio) return null;

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const persona = nombrePersona.trim();
    const negocio = nombreNegocio.trim();
    if (pidePersona && !persona) {
      setError("Escribe tu nombre.");
      return;
    }
    if (pideNegocio && !negocio) {
      setError("Escribe el nombre del negocio.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await guardarMiPerfil({
        nombrePersona: persona || estado?.nombrePersona || "",
        nombreNegocio: pideNegocio ? negocio : undefined,
      });
      setListo(true);
      window.location.reload();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        /row-level security|42501|permission/i.test(msg)
          ? "No se pudo guardar. Si esto sigue, avísale a quien administra Bolo."
          : "No se pudo guardar. Intenta de nuevo.",
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-cacao/40 p-4 sm:items-center">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl ring-1 ring-marfil"
        aria-labelledby="completar-perfil-titulo"
      >
        <h2 id="completar-perfil-titulo" className="font-cinzel text-xl text-cacao">
          Antes de seguir
        </h2>
        <p className="mt-2 text-sm text-cacao-soft">
          {pidePersona && pideNegocio
            ? "Necesitamos el nombre del negocio y el tuyo, para saludarte y mostrarlo en la cuenta."
            : pidePersona
              ? "Escribe tu nombre para que la bienvenida te reconozca."
              : "Escribe el nombre del negocio. Así aparece arriba, junto a Salir."}
        </p>

        {pideNegocio ? (
          <label className="mt-5 block">
            <span className="text-sm font-semibold text-cacao">Nombre del negocio</span>
            <input
              value={nombreNegocio}
              onChange={(e) => setNombreNegocio(e.target.value)}
              autoComplete="organization"
              required
              placeholder="Cómo se llama el local"
              className="mt-1.5 w-full rounded-xl ring-1 ring-marfil px-3.5 py-3 text-base text-cacao placeholder:text-cacao-mute focus:outline-none focus:ring-2 focus:ring-terracotta"
            />
          </label>
        ) : null}

        {pidePersona ? (
          <label className="mt-4 block">
            <span className="text-sm font-semibold text-cacao">Tu nombre</span>
            <input
              value={nombrePersona}
              onChange={(e) => setNombrePersona(e.target.value)}
              autoComplete="name"
              required
              autoFocus
              placeholder="Cómo te llamamos"
              className="mt-1.5 w-full rounded-xl ring-1 ring-marfil px-3.5 py-3 text-base text-cacao placeholder:text-cacao-mute focus:outline-none focus:ring-2 focus:ring-terracotta"
            />
          </label>
        ) : null}

        {error ? (
          <p className="mt-4 rounded-lg bg-[#F9EBE7] ring-1 ring-[#E8C5BC] p-3 text-sm text-[#7A2419]">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={guardando}
          className="mt-5 w-full rounded-xl bg-terracotta py-3 text-base font-bold text-white hover:bg-terracotta-deep disabled:opacity-50"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </form>
    </div>
  );
}
