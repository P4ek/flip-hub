-- Zastosowane w projekcie "flipy" 2026-10-30 (migracja wolne_srodki)

-- Ruchy gotówki poza flipami: wpłaty, wypłaty i korekty stanu (kwota ze znakiem)
create table public.ruchy_srodkow (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kwota numeric not null constraint ruchy_srodkow_kwota_niezerowa check (kwota <> 0),
  opis text,
  created_at timestamptz not null default now()
);

create index ruchy_srodkow_user_id_idx on public.ruchy_srodkow (user_id);

grant select, insert, update, delete on public.ruchy_srodkow to authenticated;

alter table public.ruchy_srodkow enable row level security;

create policy "moje ruchy srodkow" on public.ruchy_srodkow
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Wolne środki: ruchy gotówki + cała kwota ze sprzedaży − wszystko wydane na zakupy i koszty.
-- security_invoker sprawia, że RLS tabel liczy tylko wiersze zalogowanego użytkownika.
create view public.wolne_srodki with (security_invoker = true) as
select
  coalesce((select sum(kwota) from public.ruchy_srodkow), 0)
  + coalesce((select sum(coalesce(cena_sprzedazy, 0) - cena_zakupu - coalesce(koszty, 0)) from public.flips), 0)
  as kwota;

grant select on public.wolne_srodki to authenticated;
