-- Zastosowane w projekcie "flipy" 2026-10-29 (migracja integracja_silownia)

-- Klucze, którymi inne aplikacje (Siłownia → Majątek → Side hustle) czytają stan flipów jednego użytkownika.
-- Schemat private nie jest wystawiony przez API, więc kluczy nie da się wylistować.
create schema if not exists private;

create table private.klucze_integracji (
  klucz uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nazwa text not null,
  created_at timestamptz not null default now()
);

-- Pieniądze zamrożone w telefonach na stanie (zakup + koszty), ich liczba i zysk ze sprzedanych
create function public.stan_flipow(klucz uuid)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'w_telefonach', coalesce(sum(f.cena_zakupu + coalesce(f.koszty, 0)) filter (where f.cena_sprzedazy is null), 0),
    'na_stanie', count(f.id) filter (where f.cena_sprzedazy is null),
    'sprzedane', count(f.id) filter (where f.cena_sprzedazy is not null),
    'zysk', coalesce(sum(f.zysk), 0)
  )
  from private.klucze_integracji k
  left join public.flips f on f.user_id = k.user_id
  where k.klucz = stan_flipow.klucz
  having count(k.klucz) > 0;
$$;

revoke all on function public.stan_flipow(uuid) from public;
grant execute on function public.stan_flipow(uuid) to anon, authenticated;

-- Klucz dla Siłowni dodany ręcznie (insert do private.klucze_integracji), wartość w tabeli flip_hub_polaczenie Siłowni
