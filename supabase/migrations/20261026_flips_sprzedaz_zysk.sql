-- Zastosowane w projekcie "flipy" 2026-10-26 (migracja flips_sprzedaz_zysk)

-- Zysk liczony przez bazę: sprzedaż minus zakup i koszty (null, dopóki telefon nie jest sprzedany)
alter table public.flips
  add column zysk numeric generated always as (cena_sprzedazy - cena_zakupu - coalesce(koszty, 0)) stored;

-- Cena sprzedaży nie może być ujemna, a cena i data sprzedaży występują razem
alter table public.flips
  add constraint flips_cena_sprzedazy_nieujemna check (cena_sprzedazy is null or cena_sprzedazy >= 0),
  add constraint flips_sprzedaz_kompletna check ((cena_sprzedazy is null) = (data_sprzedazy is null));

-- Indeks pod politykę RLS filtrującą po user_id
create index if not exists flips_user_id_idx on public.flips (user_id);

-- auth.uid() w podzapytaniu liczy się raz na zapytanie, a nie dla każdego wiersza
drop policy "moje flipy" on public.flips;
create policy "moje flipy" on public.flips
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
