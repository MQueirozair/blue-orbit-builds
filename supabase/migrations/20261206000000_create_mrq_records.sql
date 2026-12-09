-- Nuvem do MRQ Cifras: uma linha por registro do banco local.
-- Execute no SQL Editor do projeto Supabase (Database > SQL Editor > New query).
-- Cada pessoa só enxerga as próprias linhas (RLS por auth.uid()).

create table if not exists public.mrq_records (
  owner_id uuid not null default auth.uid(),
  entity text not null,
  record_id text not null,
  data jsonb not null default '{}'::jsonb,
  client_updated_at timestamptz,
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  primary key (owner_id, entity, record_id)
);

comment on table public.mrq_records is 'Registros do MRQ Cifras sincronizados por dispositivo (uma linha por cifra/repertório/etc).';

alter table public.mrq_records enable row level security;

drop policy if exists "mrq_records_owner" on public.mrq_records;
create policy "mrq_records_owner" on public.mrq_records
  for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create index if not exists mrq_records_owner_entity_idx
  on public.mrq_records (owner_id, entity);

create index if not exists mrq_records_owner_updated_idx
  on public.mrq_records (owner_id, client_updated_at desc nulls last);

-- Mantém synced_at coerente em toda gravação.
create or replace function public.mrq_records_touch()
returns trigger
language plpgsql
as $$
begin
  new.synced_at := now();
  return new;
end;
$$;

drop trigger if exists mrq_records_touch on public.mrq_records;
create trigger mrq_records_touch
  before insert or update on public.mrq_records
  for each row execute function public.mrq_records_touch();
