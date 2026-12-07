-- Operations tools: "I paid" on dues, reimbursements with receipts, meeting minutes and action items,
-- officer objectives, and saved end-of-semester snapshots.
-- Run once in Supabase → SQL Editor → New query → Run. (schema.sql already includes these for new databases.)

-- A brother taps "I paid" after sending Venmo; the VP of Finance confirms by marking it paid.
alter table member_charges add column claimed_at timestamptz;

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
