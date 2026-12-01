"use client";

import { useState } from "react";
import type { Proveedor } from "@/lib/types";
import type { ProveedorInput } from "@/lib/data/cocina";
import { ErrorBanner } from "@/components/ErrorBanner";
import { extractError } from "@/lib/data/error";

type FormState = {
  nombre: string;
  rif: string;
  zona: string;
  contactoNombre: string;
  contactoTelefono: string;
  contactoEmail: string;
  aceptaBsBcvDolar: boolean;
  aceptaBsBcvEuro: boolean;
  aceptaBsParalela: boolean;
  aceptaUsdEfectivo: boolean;
  aceptaUsdDivisa: boolean;
  notas: string;
};

function estadoInicial(
  p?: Proveedor,
  nombre = "",
  rif = "",
): FormState {
  return {
    nombre: p?.nombre ?? nombre,
    rif: p?.rif ?? rif,
    zona: p?.zona ?? "",
    contactoNombre: p?.contactoNombre ?? "",
    contactoTelefono: p?.contactoTelefono ?? "",
    contactoEmail: p?.contactoEmail ?? "",
    aceptaBsBcvDolar: p?.aceptaBsBcvDolar ?? false,
    aceptaBsBcvEuro: p?.aceptaBsBcvEuro ?? false,
    aceptaBsParalela: p?.aceptaBsParalela ?? false,
    aceptaUsdEfectivo: p?.aceptaUsdEfectivo ?? true,
    aceptaUsdDivisa: p?.aceptaUsdDivisa ?? false,
    notas: p?.notas ?? "",
  };
}

/**
 * Formulario completo de proveedor (nombre, RIF / C.I., zona, contacto, formas
 * de pago y notas). Lo usan Proveedores y el alta rápida desde un insumo,
 * una compra o el lector de facturas.
 *
 * No es un `<form>`: a veces vive dentro de otro formulario (insumo, compra),
 * y los formularios anidados no son válidos. Enter en un campo de una línea guarda.
 */
export function ProveedorForm({
  inicial,
  nombreInicial,
  rifInicial,
  titulo,
  etiquetaGuardar,
  onGuardar,
  onCancelar,
  autoFocus = true,
  className = "",
}: {
  inicial?: Proveedor;
  nombreInicial?: string;
  /** RIF / C.I. sugerido (p. ej. el que trajo la factura). */
  rifInicial?: string;
  titulo: string;
  etiquetaGuardar: string;
  /** Guarda el proveedor. Si lanza, el mensaje se muestra en el formulario. */
  onGuardar: (input: ProveedorInput) => Promise<void>;
  onCancelar: () => void;
  autoFocus?: boolean;
  className?: string;
}) {
  const [form, setForm] = useState<FormState>(() =>
    estadoInicial(inicial, nombreInicial, rifInicial),
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    if (guardando) return;
    if (!form.nombre.trim()) {
      setError("Escribe el nombre del proveedor.");
      return;
    }
    setError(null);
    setGuardando(true);
    try {
      await onGuardar({
        nombre: form.nombre.trim(),
        // "" borra el dato al editar; al crear no se envía.
        rif: form.rif.trim(),
        zona: form.zona.trim(),
        contactoNombre: form.contactoNombre.trim() || undefined,
        contactoTelefono: form.contactoTelefono.trim() || undefined,
        contactoEmail: form.contactoEmail.trim() || undefined,
        aceptaBsBcvDolar: form.aceptaBsBcvDolar,
        aceptaBsBcvEuro: form.aceptaBsBcvEuro,
        aceptaBsParalela: form.aceptaBsParalela,
        aceptaUsdEfectivo: form.aceptaUsdEfectivo,
        aceptaUsdDivisa: form.aceptaUsdDivisa,
        notas: form.notas.trim() || undefined,
        activo: true,
      });
    } catch (e) {
      setError(extractError(e, "No pude guardar el proveedor"));
    } finally {
      setGuardando(false);
    }
  }

  const enter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      guardar();
    }
  };

  const campo = "rounded-lg ring-1 ring-marfil px-3 py-2";
  const pago = (
    key:
      | "aceptaUsdEfectivo"
      | "aceptaUsdDivisa"
      | "aceptaBsBcvDolar"
      | "aceptaBsBcvEuro"
      | "aceptaBsParalela",
    texto: string,
  ) => (
    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        checked={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
      />
      {texto}
    </label>
  );

  return (
    <div
      role="group"
      aria-label={titulo}
      className={`rounded-2xl bg-white ring-1 ring-marfil p-5 space-y-3 ${className}`.trim()}
    >
      <h2 className="font-display text-sm tracking-[0.2em] uppercase text-cacao">{titulo}</h2>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <input
        type="text"
        placeholder="Nombre del proveedor"
        aria-label="Nombre del proveedor"
        value={form.nombre}
        onChange={(e) => setForm({ ...form, nombre: e.target.value })}
        onKeyDown={enter}
        autoFocus={autoFocus}
        autoCapitalize="words"
        spellCheck={false}
        className={`w-full ${campo}`}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-sm text-cacao">
          RIF / C.I. <span className="text-cacao-mute">(opcional)</span>
          <input
            type="text"
            placeholder="J-12345678-9"
            value={form.rif}
            onChange={(e) => setForm({ ...form, rif: e.target.value })}
            onKeyDown={enter}
            autoCapitalize="characters"
            spellCheck={false}
            className={`mt-1 w-full ${campo}`}
          />
        </label>
        <label className="text-sm text-cacao">
          Zona / ubicación <span className="text-cacao-mute">(opcional)</span>
          <input
            type="text"
            placeholder="Dónde despacha. Ej. Guarenas"
            value={form.zona}
            onChange={(e) => setForm({ ...form, zona: e.target.value })}
            onKeyDown={enter}
            autoCapitalize="words"
            className={`mt-1 w-full ${campo}`}
          />
        </label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          placeholder="Nombre de contacto"
          aria-label="Nombre de contacto"
          value={form.contactoNombre}
          onChange={(e) => setForm({ ...form, contactoNombre: e.target.value })}
          onKeyDown={enter}
          className={campo}
        />
        <input
          type="text"
          placeholder="Teléfono"
          aria-label="Teléfono"
          value={form.contactoTelefono}
          onChange={(e) => setForm({ ...form, contactoTelefono: e.target.value })}
          onKeyDown={enter}
          className={campo}
        />
        <input
          type="email"
          placeholder="Correo"
          aria-label="Correo"
          value={form.contactoEmail}
          onChange={(e) => setForm({ ...form, contactoEmail: e.target.value })}
          onKeyDown={enter}
          className={campo}
        />
      </div>
      <fieldset>
        <legend className="text-xs uppercase tracking-widest text-cacao-mute mb-2">
          Modalidades de pago aceptadas
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-cacao">
          {pago("aceptaUsdEfectivo", "USD efectivo")}
          {pago("aceptaUsdDivisa", "USD divisa (Zelle / transferencia)")}
          {pago("aceptaBsBcvDolar", "Bs · tasa BCV $")}
          {pago("aceptaBsBcvEuro", "Bs · tasa BCV €")}
          {pago("aceptaBsParalela", "Bs · paralela")}
        </div>
      </fieldset>
      <textarea
        placeholder="Notas (opcional)"
        aria-label="Notas"
        value={form.notas}
        onChange={(e) => setForm({ ...form, notas: e.target.value })}
        rows={2}
        className={`w-full ${campo}`}
      />
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={guardar}
          disabled={guardando}
          className="flex-1 rounded-lg bg-cacao text-white py-2 font-medium hover:bg-terracotta disabled:opacity-60"
        >
          {guardando ? "Guardando…" : etiquetaGuardar}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="rounded-lg ring-1 ring-marfil px-4 py-2 text-cacao hover:bg-marfil-soft"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
