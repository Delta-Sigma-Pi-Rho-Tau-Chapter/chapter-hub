-- Email from the hub: each brother's email settings, and the queue of emails waiting to go out.
-- Run once in Supabase → SQL Editor → New query → Run. (schema.sql already includes these for new databases.)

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
