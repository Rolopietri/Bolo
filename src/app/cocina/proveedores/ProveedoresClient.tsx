"use client";

import { useEffect, useState } from "react";
import type { Proveedor } from "@/lib/types";
import {
  listProveedores,
  createProveedor,
  updateProveedor,
  deleteProveedor,
  type ProveedorInput,
} from "@/lib/data/cocina";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { extractError } from "@/lib/data/error";
import { ErrorCarga } from "@/components/ErrorCarga";
import { Importador, type CampoImport } from "@/components/Importador";
import { EstadoVacioCocina } from "@/components/EstadoVacioCocina";
import { ProveedorForm } from "@/components/ProveedorForm";

/** Columnas que el importador intenta reconocer en el Excel/CSV de proveedores. */
const CAMPOS_PROVEEDOR: CampoImport[] = [
  { key: "nombre", label: "Nombre", required: true, alias: ["proveedor", "empresa", "razon social"] },
  { key: "contactoNombre", label: "Contacto", alias: ["contacto", "encargado", "vendedor", "persona"] },
  { key: "contactoTelefono", label: "Teléfono", alias: ["telefono", "tel", "celular", "whatsapp", "movil"] },
  { key: "contactoEmail", label: "Correo", alias: ["email", "correo", "e-mail", "mail"] },
  { key: "notas", label: "Notas", alias: ["nota", "observacion", "comentario", "direccion", "ciudad"] },
];

function modalidadesLabel(p: Proveedor): string {
  const out: string[] = [];
  if (p.aceptaUsdEfectivo) out.push("USD efectivo");
  if (p.aceptaUsdDivisa) out.push("USD divisa");
  if (p.aceptaBsBcvDolar) out.push("Bs · BCV $");
  if (p.aceptaBsBcvEuro) out.push("Bs · BCV €");
  if (p.aceptaBsParalela) out.push("Bs · paralela");
  return out.length > 0 ? out.join(" · ") : "Sin definir";
}

/** Datos que le faltan a un proveedor para trabajar con él (contacto y formas
 *  de pago). Suele pasar con los creados al vuelo desde Insumos o Compras. */
function faltantes(p: Proveedor): string[] {
  const out: string[] = [];
  if (!p.contactoTelefono && !p.contactoEmail) out.push("contacto");
  if (
    !p.aceptaUsdEfectivo &&
    !p.aceptaUsdDivisa &&
    !p.aceptaBsBcvDolar &&
    !p.aceptaBsBcvEuro &&
    !p.aceptaBsParalela
  )
    out.push("formas de pago");
  return out;
}

export function ProveedoresClient() {
  const [items, setItems] = useState<Proveedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Error al CARGAR la pantalla (distinto de los errores al guardar). */
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [adding, setAdding] = useState(false);
  const [importando, setImportando] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editando, setEditando] = useState<Proveedor | null>(null);
  const [pendienteBorrar, setPendienteBorrar] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listProveedores();
        if (!cancelled) setItems(data);
      } catch (e) {
        if (!cancelled)
          setErrorCarga(extractError(e, "Error cargando"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [intento]);

  function reintentarCarga() {
    setLoading(true);
    setErrorCarga(null);
    setIntento((n) => n + 1);
  }

  async function importarProveedores(filas: Record<string, unknown>[]) {
    let ok = 0;
    let errores = 0;
    for (const f of filas) {
      try {
        const nombre = String(f.nombre ?? "").trim();
        if (!nombre) {
          errores++;
          continue;
        }
        const txt = (k: string) => {
          const v = String(f[k] ?? "").trim();
          return v || undefined;
        };
        const nuevo = await createProveedor({
          nombre,
          contactoNombre: txt("contactoNombre"),
          contactoTelefono: txt("contactoTelefono"),
          contactoEmail: txt("contactoEmail"),
          notas: txt("notas"),
          aceptaBsBcvDolar: false,
          aceptaBsBcvEuro: false,
          aceptaBsParalela: false,
          aceptaUsdEfectivo: false,
          aceptaUsdDivisa: false,
          activo: true,
        });
        setItems((prev) => [...prev, nuevo]);
        ok++;
      } catch {
        errores++;
      }
    }
    return { ok, errores };
  }

  function resetForm() {
    setEditando(null);
    setEditingId(null);
    setAdding(false);
  }

  function startEdit(p: Proveedor) {
    setEditando(p);
    setEditingId(p.id);
    setAdding(true);
  }

  // Si falla, lanza: el formulario muestra el mensaje y queda abierto.
  async function guardar(input: ProveedorInput) {
    setError(null);
    if (editingId) {
      const upd = await updateProveedor(editingId, input);
      setItems((prev) => prev.map((x) => (x.id === editingId ? upd : x)));
    } else {
      const nuevo = await createProveedor(input);
      setItems((prev) => [...prev, nuevo].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    }
    resetForm();
  }

  async function handleDelete(id: string) {
    try {
      await deleteProveedor(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error eliminando");
    }
  }

  return (
    <div>
      {error && <ErrorBanner className="mb-4">{error}</ErrorBanner>}

      {!adding && (
        <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            onClick={() => setImportando(true)}
            className="w-full rounded-xl bg-terracotta text-white py-3 font-bold hover:bg-terracotta-deep transition-colors"
          >
            Importar proveedores
          </button>
          <button
            onClick={() => setAdding(true)}
            className="w-full rounded-xl ring-1 ring-marfil bg-white text-cacao py-3 font-bold hover:bg-marfil-soft transition-colors"
          >
            + Agregar a mano
          </button>
        </div>
      )}

      {importando && (
        <Importador
          titulo="Importar proveedores"
          descripcion="Sube un Excel o CSV con tu lista de proveedores. bolo detecta las columnas; tú confirmas y se crean todos."
          campos={CAMPOS_PROVEEDOR}
          onImportar={importarProveedores}
          onCerrar={() => setImportando(false)}
        />
      )}

      {adding && (
        <ProveedorForm
          key={editingId ?? "nuevo"}
          inicial={editando ?? undefined}
          titulo={editingId ? "Editar proveedor" : "Nuevo proveedor"}
          etiquetaGuardar={editingId ? "Guardar cambios" : "Crear proveedor"}
          onGuardar={guardar}
          onCancelar={resetForm}
          className="mb-5"
        />
      )}

      {loading ? (
        <div className="rounded-2xl bg-white ring-1 ring-marfil p-8 text-center text-cacao-soft">
          Cargando proveedores...
        </div>
      ) : errorCarga ? (
        <ErrorCarga
          que="los proveedores"
          detalle={errorCarga}
          onReintentar={reintentarCarga}
        />
      ) : items.length === 0 ? (
        <EstadoVacioCocina
          titulo="Todavía no hay proveedores"
          beneficio="Aquí ves a quién le compras y cómo le pagas. Sin eso, las compras y el pedido sugerido no saben a quién pedirle."
          cta="Agregar proveedor"
          onCta={() => setAdding(true)}
          onDemo={reintentarCarga}
        />
      ) : (
        <div className="rounded-2xl bg-white ring-1 ring-marfil overflow-hidden">
          <ul className="divide-y divide-marfil">
            {items.map((p) => (
              <li
                key={p.id}
                className="p-5 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-medium text-cacao">
                    {p.nombre}
                    {faltantes(p).length > 0 && (
                      <span
                        className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 align-middle text-[10px] uppercase tracking-widest text-amber-800 ring-1 ring-amber-200"
                        title={`Falta: ${faltantes(p).join(" y ")}`}
                      >
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Falta {faltantes(p).join(" y ")}
                      </span>
                    )}
                  </div>
                  {(p.rif || p.zona) && (
                    <div className="text-xs text-cacao-soft mt-0.5">
                      {[p.rif, p.zona && `Despacha en ${p.zona}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  )}
                  {(p.contactoNombre ||
                    p.contactoTelefono ||
                    p.contactoEmail) && (
                    <div className="text-xs text-cacao-soft mt-0.5">
                      {[p.contactoNombre, p.contactoTelefono, p.contactoEmail]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  )}
                  <div className="text-xs text-cacao-mute mt-1">
                    {modalidadesLabel(p)}
                  </div>
                  {p.notas && (
                    <div className="text-xs text-cacao-soft italic mt-2 font-serif">
                      {p.notas}
                    </div>
                  )}
                </div>
                <div className="flex gap-3 text-xs uppercase tracking-widest shrink-0">
                  <button
                    onClick={() => startEdit(p)}
                    className="text-cacao-soft hover:text-cacao"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => setPendienteBorrar(p.id)}
                    className="text-cacao-soft hover:text-terracotta"
                  >
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={pendienteBorrar !== null}
        title="¿Eliminar proveedor?"
        message={
          <>
            ¿Eliminar este proveedor? (Si tiene insumos asociados, quedarán sin
            proveedor)
          </>
        }
        onConfirm={() => {
          if (pendienteBorrar) handleDelete(pendienteBorrar);
          setPendienteBorrar(null);
        }}
        onCancel={() => setPendienteBorrar(null)}
      />
    </div>
  );
}
