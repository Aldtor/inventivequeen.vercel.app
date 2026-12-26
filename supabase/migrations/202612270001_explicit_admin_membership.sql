-- For an existing store. Keep the signup trigger and all existing account roles.
-- The trigger can create a profile but cannot enroll a new administrator.
begin;
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = case when public.profiles.full_name is null or public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end,
      phone = case when public.profiles.phone is null or public.profiles.phone = '' then excluded.phone else public.profiles.phone end,
      updated_at = now();

  -- Membership is managed separately by an existing administrator.
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Keep the RLS predicate in sync with the dashboard check.
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users as member
    join auth.users as account on account.id = member.user_id
    where member.user_id = auth.uid()
      and account.email_confirmed_at is not null
  );
$$;

revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, anon, service_role;

-- Cover both the counter table in older stores and its reservation function.
alter table public.product_id_counters enable row level security;
drop policy if exists "Allow updating counters via RPC or admin" on public.product_id_counters;
create policy "Allow updating counters via RPC or admin" on public.product_id_counters
  for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.reserve_product_id(product_type text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  prefix text;
  next_number integer;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  prefix := case lower(coalesce(product_type, ''))
    when 'doll' then 'DOL'
    when 'keychain' then 'KCH'
    when 'bouquet' then 'FLW'
    when 'plushie' then 'PLS'
    when 'teddy' then 'PLS'
    when 'bookmark' then 'ACC'
    when 'misc' then 'ACC'
    else upper(left(regexp_replace(coalesce(product_type, 'ITM'), '[^a-zA-Z0-9]', '', 'g') || 'ITM', 3))
  end;

  insert into public.product_id_counters (category, last_number)
  values (prefix, 1)
  on conflict (category) do update
    set last_number = public.product_id_counters.last_number + 1,
        updated_at = now()
  returning last_number into next_number;

  return 'IQ-' || prefix || '-' || lpad(next_number::text, greatest(3, length(next_number::text)), '0');
end;
$$;

revoke execute on function public.reserve_product_id(text) from public, anon;
grant execute on function public.reserve_product_id(text) to authenticated;

commit;
