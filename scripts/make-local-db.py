"""Cria um banco SQLite local de teste para a Nota Franca.

Não é o banco de produção (que será Supabase/Postgres). É um fixture
autocontido, com dados fictícios, para exercitar o schema da arquitetura
sem credenciais, sem rede e sem dados reais de usuários.

Uso: python scripts/make-local-db.py [caminho-do-banco]
"""

import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data" / "nota-franca-local.db"
DB.parent.mkdir(parents=True, exist_ok=True)
if DB.exists():
    DB.unlink()

con = sqlite3.connect(DB)
con.execute("PRAGMA foreign_keys = ON")
con.executescript(
    """
    create table users (
      id text primary key, auth_id text unique, name text not null,
      email text not null unique, phone text, birth_date text, bio text,
      city text, state text, country text default 'Brasil', occupation text,
      church text, instrument text, experience text,
      role text not null default 'user' check (role in ('user','moderator','admin')),
      status text not null default 'active' check (status in ('active','pending','new')),
      joined_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      last_seen_at text, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_users_role_status on users(role, status);
    create index idx_users_name on users(name);

    create table songs (
      id text primary key, user_id text not null references users(id) on delete cascade,
      title text not null, artist text, song_key text not null default 'C', genre text,
      type text not null default 'normal' check (type in ('normal','medley')),
      bpm integer check (bpm between 20 and 400), time_signature text not null default '4/4',
      youtube_url text, content text not null default '', play_count integer not null default 0,
      last_used_at text, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_songs_user_title on songs(user_id, title);
    create index idx_songs_user_artist on songs(user_id, artist);
    create index idx_songs_user_key on songs(user_id, song_key);
    create index idx_songs_user_last_used on songs(user_id, last_used_at desc);

    create table groups (
      id text primary key, name text not null,
      status text not null default 'active' check (status in ('active','inactive')),
      created_by text not null references users(id) on delete restrict,
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    create table repertoires (
      id text primary key, user_id text not null references users(id) on delete cascade,
      group_id text references groups(id) on delete set null, name text not null,
      description text, event_date text, location text, leader text,
      category text not null default 'worship' check (category in ('worship','concert','wedding','party','rehearsal','other')),
      is_public integer not null default 0, tags text not null default '[]',
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_repertoires_user_event on repertoires(user_id, event_date desc);
    create index idx_repertoires_group on repertoires(group_id);
    create index idx_repertoires_public on repertoires(is_public) where is_public = 1;

    create table repertoire_songs (
      repertoire_id text not null references repertoires(id) on delete cascade,
      song_id text not null references songs(id) on delete cascade,
      position integer not null, transpose_semitones integer not null default 0, notes text,
      primary key (repertoire_id, song_id), unique (repertoire_id, position)
    );
    create index idx_repertoire_songs_song on repertoire_songs(song_id);

    create table group_members (
      group_id text not null references groups(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      role text not null default 'member' check (role in ('leader','member')),
      joined_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      primary key (group_id, user_id)
    );
    create index idx_group_members_user on group_members(user_id);

    create table events (
      id text primary key, group_id text not null references groups(id) on delete cascade,
      title text not null, starts_at text not null, location text, leader text,
      repertoire_id text references repertoires(id) on delete set null,
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_events_group_starts on events(group_id, starts_at);

    create table scales (
      id text primary key, group_id text not null references groups(id) on delete cascade,
      event_id text references events(id) on delete set null, title text not null,
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_scales_group on scales(group_id);

    create table scale_assignments (
      id text primary key, scale_id text not null references scales(id) on delete cascade,
      user_id text not null references users(id) on delete cascade, role text not null,
      confirmed integer not null default 0, unique (scale_id, user_id, role)
    );

    create table suggestions (
      id text primary key, group_id text not null references groups(id) on delete cascade,
      song_id text references songs(id) on delete set null,
      author_id text not null references users(id) on delete cascade,
      type text not null check (type in ('arrangement','comment','feedback')),
      body text not null, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_suggestions_group_created on suggestions(group_id, created_at desc);

    create table live_sessions (
      id text primary key, repertoire_id text not null references repertoires(id) on delete cascade,
      owner_id text not null references users(id) on delete cascade,
      current_song_index integer not null default 0, current_section text,
      pedal_state text not null default '{}',
      started_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')), ended_at text
    );
    create index idx_live_repertoire_ended on live_sessions(repertoire_id, ended_at);

    create table personal_notes (
      id text primary key, song_id text not null references songs(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      body text not null default '', updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      unique (song_id, user_id)
    );

    create table comments (
      id text primary key, song_id text not null references songs(id) on delete cascade,
      user_id text not null references users(id) on delete cascade, body text not null,
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_comments_song_created on comments(song_id, created_at desc);

    create table chord_favorites (
      user_id text not null references users(id) on delete cascade, chord_name text not null,
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      primary key (user_id, chord_name)
    );

    create table verse_favorites (
      user_id text not null references users(id) on delete cascade, book text not null,
      chapter integer not null, verse integer not null,
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      primary key (user_id, book, chapter, verse)
    );

    create table devotional_favorites (
      user_id text not null references users(id) on delete cascade,
      day integer not null check (day between 1 and 365), primary key (user_id, day)
    );

    create table polls (
      id text primary key, created_by text not null references users(id) on delete cascade,
      question text not null, options text not null,
      status text not null default 'draft' check (status in ('draft','active','closed')),
      closes_at text, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    create table poll_votes (
      id text primary key, poll_id text not null references polls(id) on delete cascade,
      user_id text not null references users(id) on delete cascade, option_index integer not null,
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      unique (poll_id, user_id)
    );

    create table conversations (
      id text primary key, created_by text not null references users(id) on delete cascade,
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    create table conversation_members (
      conversation_id text not null references conversations(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      primary key (conversation_id, user_id)
    );

    create table messages (
      id text primary key, conversation_id text not null references conversations(id) on delete cascade,
      sender_id text not null references users(id) on delete cascade, body text not null,
      read_at text, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_messages_conversation_created on messages(conversation_id, created_at);

    create table audit_logs (
      id integer primary key autoincrement,
      actor_id text references users(id) on delete set null, action text not null,
      target_type text not null, target_id text, metadata text not null default '{}',
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    create index idx_audit_actor_created on audit_logs(actor_id, created_at desc);

    create table subscriptions (
      id text primary key, user_id text not null unique references users(id) on delete cascade,
      stripe_customer_id text, stripe_subscription_id text,
      plan text not null default 'free' check (plan in ('free','pro')),
      current_period_end text, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    """
)

T = "2026-11-24T12:00:00.000Z"
U1, U2 = "11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"
S1, S2, S3 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3"
R1, G1 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1", "cccccccc-cccc-4ccc-8ccc-cccccccccccc1"

con.executemany(
    "insert into users (id,name,email,city,role,status,joined_at,updated_at) values (?,?,?,?,?,?,?,?)",
    [(U1, "Músico Local", "musico@notafranca.local", "São Paulo", "user", "active", T, T),
     (U2, "Integrante Local", "integrante@notafranca.local", "São Paulo", "user", "active", T, T)],
)
con.executemany(
    """insert into songs (id,user_id,title,artist,song_key,genre,type,bpm,time_signature,content,play_count,updated_at)
       values (?,?,?,?,?,?,?,?,?,?,?,?)""",
    [(S1, U1, "Exemplo Um", "Artista Fictício A", "C", "pop", "normal", 96, "4/4", "[C]Primeira linha de teste\n[G]Segunda linha de teste", 3, T),
     (S2, U1, "Exemplo Dois", "Artista Fictício B", "G", "rock", "normal", 120, "4/4", "[G]Linha um\n[D]Linha dois", 1, T),
     (S3, U1, "Medley Local", "Vários", "D", "medley", "medley", 108, "4/4", "[D]Parte A\n[A]Parte B", 0, T)],
)
con.execute("insert into groups (id,name,status,created_by,updated_at) values (?,?,?,?,?)", (G1, "Grupo de teste", "active", U1, T))
con.execute(
    """insert into repertoires (id,user_id,group_id,name,description,event_date,location,leader,category,is_public,tags,updated_at)
       values (?,?,?,?,?,?,?,?,?,?,?,?)""",
    (R1, U1, G1, "Culto local de teste", "Repertório fictício", T, "Sala de ensaio", "Músico Local", "worship", 0, '["teste","local"]', T),
)
con.executemany(
    "insert into repertoire_songs (repertoire_id,song_id,position,transpose_semitones,notes) values (?,?,?,?,?)",
    [(R1, S1, 0, 0, "Entrada suave"), (R1, S2, 1, 2, "Subir tom"), (R1, S3, 2, -1, "Medley final")],
)
con.executemany(
    "insert into group_members (group_id,user_id,role,joined_at) values (?,?,?,?)",
    [(G1, U1, "leader", T), (G1, U2, "member", T)],
)
con.execute("insert into events (id,group_id,title,starts_at,location,leader,repertoire_id) values (?,?,?,?,?,?,?)",
            ("dddddddd-dddd-4ddd-8ddd-ddddddddddd1", G1, "Ensaio de teste", T, "Sala de ensaio", "Músico Local", R1))
con.execute("insert into scales (id,group_id,event_id,title) values (?,?,?,?)",
            ("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1", G1, "dddddddd-dddd-4ddd-8ddd-ddddddddddd1", "Escala de teste"))
con.executemany("insert into scale_assignments (id,scale_id,user_id,role,confirmed) values (?,?,?,?,?)",
                [("ffffffff-ffff-4fff-8fff-ffffffffff1", "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1", U1, "vocal", 1),
                 ("ffffffff-ffff-4fff-8fff-ffffffffff2", "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1", U2, "guitarra", 0)])
con.execute("insert into suggestions (id,group_id,song_id,author_id,type,body) values (?,?,?,?,?,?)",
            ("10101010-1010-4010-8010-101010101010", G1, S1, U2, "arrangement", "Tentar refrão com voz dupla."))
con.execute("insert into live_sessions (id,repertoire_id,owner_id,current_song_index,current_section,pedal_state) values (?,?,?,?,?,?)",
            ("20202020-2020-4020-8020-202020202020", R1, U1, 1, "verso 2", '{"auto":true,"interval_ms":4000}'))
con.execute("insert into personal_notes (id,song_id,user_id,body,updated_at) values (?,?,?,?,?)",
            ("30303030-3030-4030-8030-303030303030", S1, U1, "Nota privada de teste.", T))
con.execute("insert into comments (id,song_id,user_id,body) values (?,?,?,?)",
            ("40404040-4040-4040-8040-404040404040", S1, U2, "Comentário de teste."))
con.executemany("insert into chord_favorites (user_id,chord_name) values (?,?)", [(U1, "C"), (U1, "G")])
con.execute("insert into verse_favorites (user_id,book,chapter,verse) values (?,?,?,?)", (U1, "Joao", 1, 1))
con.execute("insert into devotional_favorites (user_id,day) values (?,?)", (U1, 1))
con.execute("insert into polls (id,created_by,question,options,status) values (?,?,?,?,?)",
            ("50505050-5050-4050-8050-505050505050", U1, "Qual música abre o ensaio?", '["Exemplo Um","Exemplo Dois"]', "active"))
con.execute("insert into poll_votes (id,poll_id,user_id,option_index) values (?,?,?,?)",
            ("60606060-6060-4060-8060-606060606060", "50505050-5050-4050-8050-505050505050", U2, 1))
con.execute("insert into conversations (id,created_by) values (?,?)", ("70707070-7070-4070-8070-707070707070", U1))
con.executemany("insert into conversation_members (conversation_id,user_id) values (?,?)",
                [("70707070-7070-4070-8070-707070707070", U1), ("70707070-7070-4070-8070-707070707070", U2)])
con.execute("insert into messages (id,conversation_id,sender_id,body) values (?,?,?,?)",
            ("80808080-8080-4080-8080-808080808080", "70707070-7070-4070-8070-707070707070", U2, "Mensagem de teste."))
con.execute("insert into audit_logs (actor_id,action,target_type,target_id,metadata) values (?,?,?,?,?)",
            (U1, "song.create", "song", S1, '{"origem":"seed-local"}'))
con.execute("insert into subscriptions (id,user_id,plan) values (?,?,?)",
            ("90909090-9090-4090-8090-909090909090", U1, "free"))

con.commit()
tables = [r[0] for r in con.execute("select name from sqlite_master where type='table' order by name")]
counts = {t: con.execute(f"select count(*) from {t}").fetchone()[0] for t in tables}
integrity = con.execute("pragma integrity_check").fetchone()[0]
fk = con.execute("pragma foreign_key_check").fetchall()
print(f"banco: {DB}")
print(f"tabelas: {len(tables)} | registros: {sum(counts.values())} | integrity: {integrity} | FK violations: {len(fk)}")
con.close()
