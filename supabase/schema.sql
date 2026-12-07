-- Rho Tau Chapter Hub · Phase 1 database
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run once on an empty project.

create extension if not exists pgcrypto;

-- Brothers on the roster. Only active members appear on the "Who's signing in?" list.
create table members (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text,
  position    text,                         -- e.g. "President", "VP Finance"; empty for brothers
  is_eboard   boolean not null default false,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Calendar events. attendance_required events count toward each brother's attendance rate.
create table events (
  id                   uuid primary key default gen_random_uuid(),
  title                text not null,
  kind                 text not null default 'chapter'
                       check (kind in ('chapter', 'social', 'service', 'professional', 'deadline', 'rush')),
  starts_at            timestamptz not null,
  location             text,
  attendance_required  boolean not null default false,
  created_at           timestamptz not null default now()
);
create index events_starts_at_idx on events (starts_at);

-- One row per brother per event once attendance is recorded.
create table attendance (
  event_id       uuid not null references events (id) on delete cascade,
  member_id      uuid not null references members (id) on delete cascade,
  status         text not null check (status in ('present', 'excused', 'absent')),
  recorded_at    timestamptz not null default now(),
  primary key (event_id, member_id)
);

-- A charge is something brothers owe: national dues, formal, date night...
create table charges (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  amount_cents  integer not null check (amount_cents > 0),
  due_date      date,
  created_at    timestamptz not null default now()
);

-- Who owes each charge, and whether they've paid.
create table member_charges (
  id         uuid primary key default gen_random_uuid(),
  charge_id  uuid not null references charges (id) on delete cascade,
  member_id  uuid not null references members (id) on delete cascade,
  paid       boolean not null default false,
  paid_at    timestamptz,
  unique (charge_id, member_id)
);

-- Lock every table. The website talks to the database only from its server, using the
-- secret key, which bypasses these locks. The public "anon" key can read nothing.
alter table members        enable row level security;
alter table events         enable row level security;
alter table attendance     enable row level security;
alter table charges        enable row level security;
alter table member_charges enable row level security;

-- Newer Supabase projects don't give the secret key (service_role) access to tables made in the
-- SQL Editor, so grant it explicitly. The public anon key still gets nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
