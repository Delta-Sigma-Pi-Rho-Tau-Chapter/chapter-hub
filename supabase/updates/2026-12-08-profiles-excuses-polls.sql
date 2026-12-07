-- Phase 3: member profiles, excuse requests, polls, Google Calendar link.
-- Run once in Supabase → SQL Editor → New query → Run. (schema.sql already includes these for new databases.)

-- Profile details each brother fills in once after signing in.
alter table members add column birthday date;
alter table members add column graduation date;          -- first day of the expected graduation month
alter table members add column profile_completed_at timestamptz;

-- The chapter's existing Google Calendar ("secret address in iCal format"), shown on the hub calendar.
alter table chapter_settings add column google_calendar_url text;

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

alter table excuse_requests enable row level security;
alter table polls           enable row level security;
alter table poll_options    enable row level security;
alter table poll_votes      enable row level security;
grant select, insert, update, delete on excuse_requests, polls, poll_options, poll_votes to service_role;
