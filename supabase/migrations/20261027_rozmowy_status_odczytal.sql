-- Zastosowane w projekcie "flipy" 2026-10-27 (migracja rozmowy_status_odczytal)

-- Status „odczytal”: sprzedający odczytał wiadomość (niebieskie ptaszki), ale nie odpisał.
-- Ustawia go Łowca na podstawie listy rozmów OLX.
alter table public.rozmowy drop constraint rozmowy_status_wartosc;
alter table public.rozmowy add constraint rozmowy_status_wartosc
  check (status in ('wyslano', 'odczytal', 'odpisal', 'dogadane', 'kupione', 'odpuszczone'));
