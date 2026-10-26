-- Zastosowane w projekcie "flipy" 2026-10-26 (migracja flips_cena_docelowa)

-- Za ile chcę sprzedać telefon; pusta, dopóki jej nie wpiszę
alter table public.flips
  add column cena_docelowa numeric
    constraint flips_cena_docelowa_nieujemna check (cena_docelowa >= 0);
