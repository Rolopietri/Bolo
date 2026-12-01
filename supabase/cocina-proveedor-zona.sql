-- Cocina · Zona / ubicación del proveedor (opcional)
-- ════════════════════════════════════════════════════════════════════
-- Dónde despacha el proveedor (ej. "Guarenas", "Mercado de Coche", "Zona
-- industrial La Yaguara"). Texto libre y opcional.
--
-- El RIF / C.I. NO necesita nada nuevo: la columna `proveedores.rif` y su índice
-- único ya existen (supabase/usabolo1.0.sql). La pantalla solo la expone.
--
-- Solo agrega una columna nullable. No toca ni borra datos. La RLS de
-- `proveedores` ya aplica a la columna nueva. Ninguna función RPC inserta ni
-- actualiza `proveedores` (se escribe directo desde la app), así que no hay
-- funciones que actualizar.
--
-- Mientras no se aplique, la app sigue funcionando: crear/editar un proveedor
-- sin zona no la envía, y con zona avisa que aún no está activada.

alter table public.proveedores
  add column if not exists zona text;

comment on column public.proveedores.zona is
  'Zona o ubicación desde donde despacha el proveedor (texto libre, opcional).';
