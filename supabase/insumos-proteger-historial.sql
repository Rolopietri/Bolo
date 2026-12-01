-- PROPUESTO, NO APLICADO. Opcional: la app funciona igual sin esto.
--
-- Borrar un insumo con historial hoy se frena en la app (usoInsumo +
-- evaluarEliminar), pero la base no lo impide: las FKs de compras,
-- procesamientos, stock_movimientos, procesamientos_abiertos, insumo_precio_historico
-- son ON DELETE CASCADE (se llevarían el historial) y las de receta_ingredientes,
-- ventas y pos_clasificacion son SET NULL (dejarían líneas/ventas sin insumo).
-- Este trigger es el cinturón de seguridad: rechaza el DELETE si el insumo tiene
-- recetas, compras, procesamientos, movimientos, ventas o compromisos de plan.
-- Desactivar (insumos.activo = false) no se ve afectado.
-- Idempotente. Reversible: drop trigger insumos_proteger_historial on public.insumos;

create or replace function public.insumos_proteger_historial()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare v_motivo text;
begin
  select case
    when exists (select 1 from receta_ingredientes where insumo_id = old.id) then 'está en una receta'
    when exists (select 1 from compras where insumo_id = old.id) then 'tiene compras'
    when exists (select 1 from procesamientos where insumo_id = old.id) then 'tiene procesamientos'
    when exists (select 1 from procesamientos_abiertos where insumo_id = old.id) then 'tiene procesamientos abiertos'
    when exists (select 1 from stock_movimientos where insumo_id = old.id) then 'tiene movimientos de stock'
    when exists (select 1 from ventas where insumo_id = old.id or swap_from_insumo_id = old.id or swap_to_insumo_id = old.id) then 'tiene ventas'
    when exists (select 1 from cocina_plan_compromisos where insumo_id = old.id) then 'está en un plan de producción'
  end into v_motivo;
  if v_motivo is not null then
    raise exception 'No se puede borrar el insumo %: %. Desactívalo para conservar el historial.', old.nombre, v_motivo
      using errcode = 'restrict_violation';
  end if;
  return old;
end $$;

drop trigger if exists insumos_proteger_historial on public.insumos;
create trigger insumos_proteger_historial
  before delete on public.insumos
  for each row execute function public.insumos_proteger_historial();
