-- =====================================================================
-- Scan Party — initial schema
--
-- Security model
--   * Browsers only ever hold the public "anon"/publishable key. That key
--     has NO access to any table or function here (RLS on, no policies,
--     all privileges revoked). It is used for one thing only: listening
--     to realtime broadcast pings.
--   * The Next.js server (Vercel) uses the secret service-role key and
--     checks the admin password / scanner code before every action.
--   * Realtime: triggers broadcast a tiny "changed" ping (no guest data)
--     to secret topic names. Devices then refetch through the server.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Random helpers
-- ---------------------------------------------------------------------

-- 24-char URL-safe random token (18 random bytes = 144 bits of entropy)
create or replace function public.random_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
$$;

-- 8-char human-friendly scanner code (no 0/O/1/I/L). 31^8 ≈ 8.5e11 combos.
create or replace function public.random_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  result text := '';
begin
  for i in 0..7 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return result;
end;
$$;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table public.settings (
  id                int primary key default 1 check (id = 1),   -- exactly one row
  party_name        text not null default 'The Party',
  party_date        text not null default '',
  guest_message     text not null default '',
  payments_enabled  boolean not null default false,
  default_amount    numeric(10,2) check (default_amount is null or default_amount >= 0),
  scanner_code      text not null default public.random_code(),
  staff_topic       text not null default public.random_token(), -- secret realtime topic
  updated_at        timestamptz not null default now()
);

create table public.guests (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null check (length(btrim(name)) between 1 and 100),
  note               text check (note is null or length(note) <= 200),
  token              text not null unique default public.random_token()
                       check (length(token) >= 20 and token ~ '^[A-Za-z0-9_-]+$'),
  created_at         timestamptz not null default now(),
  removed_at         timestamptz,
  checked_in_at      timestamptz,
  checked_in_by      text,
  checked_in_method  text check (checked_in_method in ('qr','guest_page','interac','cash','other')),
  checked_in_note    text,
  paid               boolean not null default false,
  amount             numeric(10,2) check (amount is null or amount >= 0),
  paid_at            timestamptz,
  paid_by            text
);

create index guests_active_idx on public.guests (lower(name)) where removed_at is null;

-- Audit log: every check-in, undo, payment change, add, remove
create table public.guest_events (
  id        bigint generated always as identity primary key,
  guest_id  uuid not null references public.guests(id) on delete cascade,
  action    text not null,  -- added | removed | check_in | undo_check_in | paid | unpaid
  actor     text not null,
  method    text,
  note      text,
  at        timestamptz not null default now()
);
create index guest_events_at_idx on public.guest_events (at desc);

insert into public.settings (id) values (1) on conflict do nothing;

-- Lock everything down for browser keys
alter table public.settings     enable row level security;
alter table public.guests       enable row level security;
alter table public.guest_events enable row level security;
revoke all on public.settings, public.guests, public.guest_events from public, anon, authenticated;
-- The server (service_role) needs table access. Newer Supabase projects no
-- longer grant it by default, so grant it explicitly.
grant select, insert, update, delete on public.settings, public.guests, public.guest_events to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------
-- Realtime: broadcast a "changed" ping on every guest change
-- ---------------------------------------------------------------------

create or replace function public.broadcast_guest_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_topic text;
  v_token text := case when tg_op = 'DELETE' then old.token else new.token end;
begin
  select staff_topic into v_topic from public.settings where id = 1;
  begin
    perform realtime.send(jsonb_build_object('at', now()), 'changed', 'staff:' || v_topic, false);
    perform realtime.send(jsonb_build_object('at', now()), 'changed', 'guest:' || v_token, false);
  exception when others then
    -- never let a realtime hiccup block a check-in
    raise warning 'realtime.send failed: %', sqlerrm;
  end;
  return null;
end;
$$;

create trigger guests_broadcast
after insert or update or delete on public.guests
for each row execute function public.broadcast_guest_change();

create or replace function public.broadcast_settings_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform realtime.send(jsonb_build_object('at', now()), 'changed', 'staff:' || old.staff_topic, false);
    if new.staff_topic is distinct from old.staff_topic then
      -- scanner code was reset: devices on the old topic get logged out
      perform realtime.send(jsonb_build_object('at', now()), 'revoked', 'staff:' || old.staff_topic, false);
    end if;
  exception when others then
    raise warning 'realtime.send failed: %', sqlerrm;
  end;
  return null;
end;
$$;

create trigger settings_broadcast
after update on public.settings
for each row execute function public.broadcast_settings_change();

-- ---------------------------------------------------------------------
-- Atomic check-in. Only one concurrent caller can win: the
-- UPDATE ... WHERE checked_in_at IS NULL is atomic in Postgres, so two
-- phones scanning the same guest at the same instant get one 'ok' and
-- one 'already'.
-- Pass either p_guest_id (door list) or p_token (QR scan).
-- ---------------------------------------------------------------------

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

create or replace function public.undo_check_in(p_guest_id uuid, p_by text)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  g public.guests;
  v_by text := coalesce(nullif(left(btrim(coalesce(p_by, '')), 40), ''), 'Someone');
begin
  update public.guests
     set checked_in_at = null, checked_in_by = null, checked_in_method = null, checked_in_note = null
   where id = p_guest_id and removed_at is null and checked_in_at is not null
  returning * into g;
  if not found then
    return jsonb_build_object('result', 'not_checked_in');
  end if;
  insert into public.guest_events (guest_id, action, actor) values (g.id, 'undo_check_in', v_by);
  return jsonb_build_object('result', 'ok', 'name', g.name);
end;
$$;

create or replace function public.set_paid(p_guest_id uuid, p_paid boolean, p_amount numeric, p_by text)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  g public.guests;
  v_by text := coalesce(nullif(left(btrim(coalesce(p_by, '')), 40), ''), 'Someone');
begin
  update public.guests
     set paid    = p_paid,
         amount  = coalesce(p_amount, amount),
         paid_at = case when p_paid then now() end,
         paid_by = case when p_paid then v_by end
   where id = p_guest_id and removed_at is null
  returning * into g;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  insert into public.guest_events (guest_id, action, actor, note)
  values (g.id, case when p_paid then 'paid' else 'unpaid' end, v_by, g.amount::text);
  return jsonb_build_object('result', 'ok', 'paid', g.paid);
end;
$$;

-- New scanner code + new secret realtime topic (old helper devices are logged out)
create or replace function public.reset_scanner_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare v_code text := public.random_code();
begin
  update public.settings
     set scanner_code = v_code, staff_topic = public.random_token(), updated_at = now()
   where id = 1;
  return v_code;
end;
$$;

-- ---------------------------------------------------------------------
-- Function permissions: server (service_role) only.
-- Supabase grants EXECUTE to anon by default, so revoke explicitly.
-- ---------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;
grant  execute on all functions in schema public to service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
