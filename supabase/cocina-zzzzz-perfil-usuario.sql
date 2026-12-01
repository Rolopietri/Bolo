-- ═══════════════════════════════════════════════════════════════════
-- Bolo · Perfil de quien maneja la cuenta
-- ═══════════════════════════════════════════════════════════════════
-- ADITIVO. No crea tablas ni columnas nuevas: reutiliza
--   • negocio_persona.nombre  → nombre de la persona con login
--   • negocio_config.nombre   → nombre del negocio (una sola fila, id = 1)
--
-- Por qué hace falta: hoy solo puede escribir en esas tablas quien
-- bolo_puede_configurar() (gerente, o cualquiera en modo instalación).
-- Un usuario con sesión debe poder guardar SU propio nombre aunque no
-- administre el negocio. El nombre del negocio sigue reservado a quien
-- puede configurar.
--
-- NO aplicar en este cambio: se deja escrito para cuando Lucia lo apruebe.
-- Comparado con el esquema vivo (2026-12-01): las columnas ya existen;
-- no hay función bolo_guardar_mi_perfil; las políticas RLS coinciden
-- con supabase/bolo-01-negocio.sql.
-- ═══════════════════════════════════════════════════════════════════

create or replace function public.bolo_guardar_mi_perfil(
  p_nombre text,
  p_nombre_negocio text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_negocio text := btrim(coalesce(p_nombre_negocio, ''));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Debes entrar para guardar tu perfil'
      using errcode = '42501';
  end if;
  if v_nombre = '' then
    raise exception 'El nombre no puede quedar vacío'
      using errcode = '22023';
  end if;

  select id into v_id
  from public.negocio_persona
  where user_id = v_uid
  limit 1;

  if v_id is not null then
    update public.negocio_persona
    set nombre = v_nombre, activo = true
    where id = v_id;
  else
    insert into public.negocio_persona (nombre, user_id)
    values (v_nombre, v_uid);
  end if;

  if v_negocio <> '' then
    if not public.bolo_puede_configurar() then
      raise exception 'No tienes permiso para cambiar el nombre del negocio'
        using errcode = '42501';
    end if;
    update public.negocio_config
    set nombre = v_negocio
    where id = 1;
  end if;
end;
$$;

comment on function public.bolo_guardar_mi_perfil(text, text) is
  'El usuario con sesión guarda su nombre en negocio_persona. Si indica un nombre de negocio y puede configurar, también lo escribe en negocio_config.';

revoke all on function public.bolo_guardar_mi_perfil(text, text) from public, anon;
grant execute on function public.bolo_guardar_mi_perfil(text, text) to authenticated;
