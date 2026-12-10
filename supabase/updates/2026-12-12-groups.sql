-- Groups and announcements for part of the chapter.
-- Run once in Supabase → SQL Editor → New query → Run. (schema.sql already includes these for new databases.)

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
