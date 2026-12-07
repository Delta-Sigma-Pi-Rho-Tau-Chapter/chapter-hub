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
  birthday    date,
  graduation  date,                         -- first day of the expected graduation month
  profile_completed_at timestamptz,
  pin_hash             text,                          -- officer PIN, scrambled
  pin_failed           integer not null default 0,
  pin_locked_until     timestamptz,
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

-- One row of chapter-wide settings, edited on the site at E-board → Chapter settings.
create table chapter_settings (
  id                      integer primary key default 1 check (id = 1),
  semester_name           text not null default 'Spring 2027',
  semester_start          date,
  semester_end            date,
  attendance_min_pct      integer not null default 75 check (attendance_min_pct between 0 and 100),
  service_hours_required  numeric(5,1) not null default 10 check (service_hours_required >= 0),
  service_hours_due       date,
  hours_need_approval     boolean not null default true,
  venmo_handle            text not null default 'dsprhotau',
  google_calendar_url     text,
  updated_at              timestamptz not null default now()
);
insert into chapter_settings (id) values (1);

-- Volunteer hours brothers log. Approved hours count toward the semester requirement.
create table volunteer_hours (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references members (id) on delete cascade,
  served_on     date not null,
  hours         numeric(4,1) not null check (hours > 0 and hours <= 24),
  organization  text not null,
  description   text,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index volunteer_hours_member_idx on volunteer_hours (member_id, served_on);

-- Announcements and newsletters posted by the E-board.
create table announcements (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  body        text not null,
  kind        text not null default 'announcement' check (kind in ('announcement', 'newsletter')),
  pinned      boolean not null default false,
  author_id   uuid references members (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index announcements_created_idx on announcements (created_at desc);

-- "I can't make it" requests. Approving one marks the brother excused for that event.
create table excuse_requests (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references events (id) on delete cascade,
  member_id    uuid not null references members (id) on delete cascade,
  reason       text not null,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now(),
  unique (event_id, member_id)
);

-- Polls: date-night spots, mixer dates, anything with options.
create table polls (
  id              uuid primary key default gen_random_uuid(),
  question        text not null,
  details         text,
  allow_multiple  boolean not null default false,
  closes_at       timestamptz,
  author_id       uuid references members (id) on delete set null,
  created_at      timestamptz not null default now()
);
create table poll_options (
  id        uuid primary key default gen_random_uuid(),
  poll_id   uuid not null references polls (id) on delete cascade,
  label     text not null,
  position  integer not null default 0
);
create table poll_votes (
  poll_id    uuid not null references polls (id) on delete cascade,
  option_id  uuid not null references poll_options (id) on delete cascade,
  member_id  uuid not null references members (id) on delete cascade,
  voted_at   timestamptz not null default now(),
  primary key (option_id, member_id)
);
create index poll_votes_poll_idx on poll_votes (poll_id, member_id);

-- Lock every table. The website talks to the database only from its server, using the
-- secret key, which bypasses these locks. The public "anon" key can read nothing.
alter table members        enable row level security;
alter table events         enable row level security;
alter table attendance     enable row level security;
alter table charges        enable row level security;
alter table member_charges enable row level security;
alter table chapter_settings enable row level security;
alter table volunteer_hours  enable row level security;
alter table announcements    enable row level security;
alter table excuse_requests  enable row level security;
alter table polls            enable row level security;
alter table poll_options     enable row level security;
alter table poll_votes       enable row level security;

-- Newer Supabase projects don't give the secret key (service_role) access to tables made in the
-- SQL Editor, so grant it explicitly. The public anon key still gets nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
