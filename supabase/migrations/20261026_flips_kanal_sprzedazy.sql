-- Zastosowane w projekcie "flipy" 2026-10-26 (migracja flips_kanal_sprzedazy)

-- Gdzie telefon został sprzedany: na OLX czy do skupu
alter table public.flips
  add column kanal_sprzedazy text
    constraint flips_kanal_sprzedazy_wartosc check (kanal_sprzedazy in ('olx', 'skup'));

-- Kanał jest wpisany wtedy i tylko wtedy, gdy telefon jest sprzedany
alter table public.flips
  add constraint flips_kanal_przy_sprzedazy check ((kanal_sprzedazy is null) = (cena_sprzedazy is null));
