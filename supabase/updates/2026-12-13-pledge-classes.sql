-- Pledge classes ("Alpha Eta"), read from the Brothers page on rutgersdsp.org.
-- Run once in Supabase → SQL Editor → New query → Run. (schema.sql already includes these for new databases.)

alter table members add column pledge_class text;   -- e.g. "Alpha Eta", "Transfer"

-- When the hub last read the website, and what it found.
alter table chapter_settings
  add column class_synced_at  timestamptz,
  add column class_sync_note  text;
