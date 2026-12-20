-- Adds 'cash' as a check-in method (paid in cash at the door).
-- Safe to run more than once. Run it in Supabase → SQL Editor on a project
-- that was set up before this change. (New projects already get it from init.)

alter table public.guests drop constraint if exists guests_checked_in_method_check;
alter table public.guests add constraint guests_checked_in_method_check
  check (checked_in_method in ('qr','guest_page','interac','cash','other'));

create or replace function public.check_in(
  p_guest_id uuid, p_token text, p_by text, p_method text, p_note text default null
) returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  g public.guests;
  v_by   text := coalesce(nullif(left(btrim(coalesce(p_by, '')), 40), ''), 'Someone');
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 200), '');
begin
  if p_method not in ('qr','guest_page','interac','cash','other') then
    raise exception 'invalid method %', p_method;
  end if;

  update public.guests
     set checked_in_at = now(),
         checked_in_by = v_by,
         checked_in_method = p_method,
         checked_in_note = v_note
   where removed_at is null
     and checked_in_at is null
     and (id = p_guest_id or (p_guest_id is null and token = p_token))
  returning * into g;

  if found then
    insert into public.guest_events (guest_id, action, actor, method, note)
    values (g.id, 'check_in', v_by, p_method, v_note);
    return jsonb_build_object('result', 'ok', 'id', g.id, 'name', g.name, 'note', g.note,
                              'checked_in_at', g.checked_in_at, 'checked_in_by', g.checked_in_by,
                              'checked_in_method', g.checked_in_method, 'paid', g.paid);
  end if;

  select * into g from public.guests
   where removed_at is null
     and (id = p_guest_id or (p_guest_id is null and token = p_token));
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  return jsonb_build_object('result', 'already', 'id', g.id, 'name', g.name, 'note', g.note,
                            'checked_in_at', g.checked_in_at, 'checked_in_by', g.checked_in_by,
                            'checked_in_method', g.checked_in_method, 'paid', g.paid);
end;
$$;
