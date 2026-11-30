-- Zastosowane w projekcie "flipy" 2026-11-30 (migracja rozmowy_archiwum)

-- Archiwum rozmów: reset w panelu przenosi tu rozmowy zamiast je kasować.
-- Osobna tabela, żeby upsert Łowcy po (user_id, link) dalej trafiał tylko
-- w bieżące rozmowy, a skuteczność ofert mogła liczyć całą historię.
create table public.rozmowy_archiwum (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rozmowa_id bigint not null,
  platforma text not null,
  link text not null,
  tytul text,
  model text,
  pamiec text,
  cena_proponowana numeric,
  cena_ogloszenia numeric,
  status text not null,
  created_at timestamptz not null,
  kontakt_at timestamptz not null,
  ponowienia integer not null default 0,
  odpisal_at timestamptz,
  zarchiwizowano_at timestamptz not null default now()
);

create index rozmowy_archiwum_user_id_idx on public.rozmowy_archiwum (user_id);

grant select, insert, delete on public.rozmowy_archiwum to authenticated;

alter table public.rozmowy_archiwum enable row level security;

create policy "moje archiwum rozmow" on public.rozmowy_archiwum
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Przenosi wszystkie bieżące rozmowy zalogowanego do archiwum w jednej
-- transakcji i zwraca ich liczbę. security invoker: działa przez RLS.
create function public.archiwizuj_rozmowy()
returns integer
language sql
security invoker
set search_path = ''
as $$
  with przeniesione as (
    delete from public.rozmowy
    where user_id = (select auth.uid())
    returning *
  ), wstawione as (
    insert into public.rozmowy_archiwum (
      user_id, rozmowa_id, platforma, link, tytul, model, pamiec,
      cena_proponowana, cena_ogloszenia, status, created_at, kontakt_at,
      ponowienia, odpisal_at
    )
    select
      user_id, id, platforma, link, tytul, model, pamiec,
      cena_proponowana, cena_ogloszenia, status, created_at, kontakt_at,
      ponowienia, odpisal_at
    from przeniesione
    returning 1
  )
  select count(*)::integer from wstawione;
$$;

revoke execute on function public.archiwizuj_rozmowy() from public, anon;
grant execute on function public.archiwizuj_rozmowy() to authenticated;
