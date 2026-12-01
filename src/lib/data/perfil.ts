"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { esNombreNegocioPendiente } from "@/lib/perfil";
import { nombreVisible } from "@/lib/perfil";

export type EstadoPerfil = {
  nombrePersona: string | null;
  nombreNegocio: string;
  personaPendiente: boolean;
  negocioPendiente: boolean;
  puedeConfigurar: boolean;
};

function texto(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export async function leerEstadoPerfil(): Promise<EstadoPerfil> {
  const sb = createSupabaseBrowserClient();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) {
    return {
      nombrePersona: null,
      nombreNegocio: "",
      personaPendiente: false,
      negocioPendiente: false,
      puedeConfigurar: false,
    };
  }

  const [personaRes, negocioRes, puedeRes] = await Promise.all([
    sb.from("negocio_persona").select("nombre").eq("user_id", user.id).eq("activo", true).maybeSingle(),
    sb.from("negocio_config").select("nombre").eq("id", 1).maybeSingle(),
    sb.rpc("bolo_puede_configurar"),
  ]);

  const personaTabla = personaRes.error ? null : texto(personaRes.data?.nombre) || null;
  const nombrePersona = nombreVisible({ persona: personaTabla, metadata: user.user_metadata });
  const nombreNegocio = negocioRes.error ? "" : texto(negocioRes.data?.nombre);
  const puedeConfigurar = puedeRes.error ? false : puedeRes.data === true;

  return {
    nombrePersona,
    nombreNegocio,
    personaPendiente: !nombrePersona,
    negocioPendiente: esNombreNegocioPendiente(nombreNegocio),
    puedeConfigurar,
  };
}

/**
 * Guarda el nombre de quien maneja la cuenta y, si se indica y hay permiso,
 * el nombre del negocio. Primero intenta la función SQL (cuando esté
 * aplicada); si no está, escribe directo en las tablas (vale en instalación,
 * mientras no haya gerente).
 */
export async function guardarMiPerfil(opts: {
  nombrePersona: string;
  nombreNegocio?: string | null;
}): Promise<void> {
  const nombre = opts.nombrePersona.trim();
  if (!nombre) throw new Error("El nombre no puede quedar vacío.");
  const negocio = opts.nombreNegocio?.trim() || null;

  const sb = createSupabaseBrowserClient();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) throw new Error("Debes entrar para guardar tu perfil.");

  const { error: metaError } = await sb.auth.updateUser({ data: { nombre } });
  if (metaError) throw metaError;

  const { error: rpcError } = await sb.rpc("bolo_guardar_mi_perfil", {
    p_nombre: nombre,
    p_nombre_negocio: negocio,
  });
  if (!rpcError) return;
  if (!esFuncionAusente(rpcError)) throw rpcError;

  const { data: fila, error: leerError } = await sb
    .from("negocio_persona")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (leerError) throw leerError;
  if (fila?.id) {
    const { error } = await sb.from("negocio_persona").update({ nombre }).eq("id", fila.id);
    if (error) throw error;
  } else {
    const { error } = await sb.from("negocio_persona").insert({ nombre, user_id: user.id });
    if (error) throw error;
  }

  if (negocio) {
    const { error } = await sb
      .from("negocio_config")
      .update({ nombre: negocio, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) throw error;
  }
}

function esFuncionAusente(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const msg = `${error.code ?? ""} ${error.message ?? ""}`;
  return /42883|PGRST202|could not find the function|function .* does not exist/i.test(msg);
}
