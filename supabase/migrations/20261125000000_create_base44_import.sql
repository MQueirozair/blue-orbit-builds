-- Banco online gratuito para o import do MRQ Cifras.
-- Executar no SQL Editor do projeto Supabase do usuário.
-- A chave anônima só lê; a chave de serviço (usada no seed) bypassa RLS.

create table if not exists public.songs (
  id text primary key,
  title text not null,
  artist text,
  "key" text,
  genre text,
  type text not null default 'normal',
  bpm integer,
  time_signature text,
  capo integer,
  duration text,
  level text,
  youtube_url text,
  content text,
  created_at timestamptz,
  updated_at timestamptz
);

create table if not exists public.base44_source_files (
  path text primary key,
  content text not null,
  updated_at timestamptz not null default now()
);

create index if not exists songs_title_idx on public.songs (title);
create index if not exists songs_artist_idx on public.songs (artist);

alter table public.songs enable row level security;
alter table public.base44_source_files enable row level security;

drop policy if exists "songs_public_read" on public.songs;
create policy "songs_public_read" on public.songs
  for select to anon, authenticated using (true);

drop policy if exists "base44_source_files_public_read" on public.base44_source_files;
create policy "base44_source_files_public_read" on public.base44_source_files
  for select to anon, authenticated using (true);
