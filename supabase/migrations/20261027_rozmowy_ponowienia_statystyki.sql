-- Zastosowane w projekcie "flipy" 2026-11-30 (migracja rozmowy_ponowienia_statystyki)

-- Ponawianie rozmów i statystyki skuteczności ofert
alter table public.rozmowy
  -- Cena wystawiona w ogłoszeniu OLX, zapisywana przez Łowcę
  add column cena_ogloszenia numeric,
  -- Ostatni ruch w rozmowie: wysłanie, zmiana statusu albo ponowienie
  add column kontakt_at timestamptz not null default now(),
  add column ponowienia integer not null default 0,
  -- Pierwsza odpowiedź sprzedającego; zostaje, nawet gdy rozmowę potem odpuścisz
  add column odpisal_at timestamptz;

update public.rozmowy set kontakt_at = created_at;
update public.rozmowy set odpisal_at = created_at
  where status in ('odpisal', 'dogadane', 'kupione');

create function public.rozmowy_przy_zmianie_statusu()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.kontakt_at := now();
    if new.status in ('odpisal', 'dogadane', 'kupione') and new.odpisal_at is null then
      new.odpisal_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger rozmowy_zmiana_statusu
  before update on public.rozmowy
  for each row execute function public.rozmowy_przy_zmianie_statusu();
