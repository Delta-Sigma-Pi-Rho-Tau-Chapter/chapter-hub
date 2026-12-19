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
  claimed_at timestamptz,                   -- brother tapped "I paid"; VP of Finance confirms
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
  zelle_to                text not null default '',   -- email or US phone enrolled in Zelle; empty hides Zelle
  zelle_name              text not null default '',   -- name brothers should see before sending
  venmo_handle            text not null default 'dsprhotau',   -- empty hides Venmo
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

-- ---------- Operations tools ----------
-- Brothers ask to be paid back for chapter purchases. Receipt photos go in the private "receipts" bucket.
create table reimbursements (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references members (id) on delete cascade,
  amount_cents  integer not null check (amount_cents > 0),
  description   text not null,
  spent_on      date not null,
  receipt_path  text,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'denied')),
  review_note   text,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);

-- Meetings: agenda + minutes. E-board meetings are officer-only; chapter meeting minutes are for everyone.
create table meetings (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  audience    text not null default 'eboard' check (audience in ('eboard', 'chapter')),
  held_on     date not null,
  agenda      text,
  minutes     text,
  author_id   uuid references members (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Action items, usually from a meeting, assigned to one brother and tracked until done.
create table action_items (
  id          uuid primary key default gen_random_uuid(),
  meeting_id  uuid references meetings (id) on delete cascade,
  title       text not null,
  owner_id    uuid references members (id) on delete set null,
  due_on      date,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- Each officer's goals for the semester, with progress updates.
create table objectives (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references members (id) on delete cascade,
  semester     text not null,
  title        text not null,
  details      text,
  status       text not null default 'not_started' check (status in ('not_started', 'on_track', 'at_risk', 'done')),
  progress     integer not null default 0 check (progress between 0 and 100),
  update_note  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- A copy of everyone's standing, saved when the E-board starts a new semester.
create table semester_reports (
  id             uuid primary key default gen_random_uuid(),
  semester_name  text not null,
  starts_on      date,
  ends_on        date,
  settings       jsonb not null,
  standing       jsonb not null,
  created_at     timestamptz not null default now()
);

create index action_items_owner_idx on action_items (owner_id) where done_at is null;
create index objectives_semester_idx on objectives (semester);

alter table reimbursements   enable row level security;
alter table meetings         enable row level security;
alter table action_items     enable row level security;
alter table objectives       enable row level security;
alter table semester_reports enable row level security;
grant select, insert, update, delete on reimbursements, meetings, action_items, objectives, semester_reports to service_role;

-- Private storage for receipt photos (only the site's server can read them).
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false) on conflict (id) do nothing;

-- Newer Supabase projects don't give the secret key (service_role) access to tables made in the
-- SQL Editor, so grant it explicitly. The public anon key still gets nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;

-- ---------- Email ----------
-- What each brother wants emailed. Everyone starts with everything on; they can turn any off.
alter table members
  add column email_announcements boolean not null default true,
  add column email_reminders     boolean not null default true,
  add column email_decisions     boolean not null default true,
  add column email_digest        boolean not null default true;

-- Every email the site sends goes through this queue. `key` stops the same email going out twice.
create table email_outbox (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique,
  member_id   uuid references members (id) on delete cascade,
  to_email    text not null,
  subject     text not null,
  html        text not null,
  text_body   text not null,
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz,
  sent_at     timestamptz,
  attempts    integer not null default 0,
  last_error  text
);
create index email_outbox_unsent_idx on email_outbox (created_at) where sent_at is null;

alter table email_outbox enable row level security;
grant select, insert, update, delete on email_outbox to service_role;

-- ---------- Groups and announcement audiences ----------
-- Saved groups officers can send to: a committee, a pledge class, the formal planning team...
create table member_groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  created_at  timestamptz not null default now()
);
create table member_group_members (
  group_id   uuid not null references member_groups (id) on delete cascade,
  member_id  uuid not null references members (id) on delete cascade,
  primary key (group_id, member_id)
);
create index member_group_members_member_idx on member_group_members (member_id);

-- Who an announcement is for. audience_label empty = the whole chapter. Otherwise it says who
-- (e.g. "E-board", "Class of 2027", "Formal committee") and announcement_audience lists exactly
-- who could see it when it was posted. Officers see every post.
alter table announcements add column audience_label text;
create table announcement_audience (
  announcement_id  uuid not null references announcements (id) on delete cascade,
  member_id        uuid not null references members (id) on delete cascade,
  primary key (announcement_id, member_id)
);
create index announcement_audience_member_idx on announcement_audience (member_id);

alter table member_groups         enable row level security;
alter table member_group_members  enable row level security;
alter table announcement_audience enable row level security;
grant select, insert, update, delete on member_groups, member_group_members, announcement_audience to service_role;

-- ---------- Pledge classes ----------
alter table members add column pledge_class text;   -- e.g. "Alpha Eta", "Transfer"

-- When the hub last read the website, and what it found.
alter table chapter_settings
  add column class_synced_at  timestamptz,
  add column class_sync_note  text;
