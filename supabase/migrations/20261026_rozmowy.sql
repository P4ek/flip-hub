-- Zastosowane w projekcie "flipy" 2026-10-26 (migracja rozmowy)

-- Rozmowy ze sprzedającymi, zapisywane przez Łowcę po wysłaniu wiadomości
create table public.rozmowy (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platforma text not null default 'olx',
  link text not null,
  tytul text,
  model text,
  pamiec text,
  cena_proponowana numeric,
  status text not null default 'wyslano'
    constraint rozmowy_status_wartosc
      check (status in ('wyslano', 'odpisal', 'dogadane', 'kupione', 'odpuszczone')),
  created_at timestamptz not null default now(),
  -- Ten sam link drugi raz aktualizuje rozmowę zamiast tworzyć nową (upsert)
  constraint rozmowy_user_link_unikalne unique (user_id, link)
);

grant select, insert, update, delete on public.rozmowy to authenticated;

-- Każdy widzi i zmienia tylko swoje rozmowy, jak w flips
alter table public.rozmowy enable row level security;

create policy "moje rozmowy" on public.rozmowy
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
