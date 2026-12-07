-- Adds "rush" as a calendar event type. Run once in Supabase → SQL Editor on databases created
-- before 2026-12-06. (schema.sql already includes it for new databases.)
alter table events drop constraint events_kind_check;
alter table events add constraint events_kind_check
  check (kind in ('chapter', 'social', 'service', 'professional', 'deadline', 'rush'));
