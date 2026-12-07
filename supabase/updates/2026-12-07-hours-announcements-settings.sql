-- Phase 2: chapter settings, volunteer hours, announcements/newsletters.
-- Run once in Supabase → SQL Editor → New query → Run. (schema.sql already includes these for new databases.)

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

alter table chapter_settings enable row level security;
alter table volunteer_hours  enable row level security;
alter table announcements    enable row level security;
grant select, insert, update, delete on chapter_settings, volunteer_hours, announcements to service_role;
