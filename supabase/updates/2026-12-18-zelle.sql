-- Zelle as the main way to pay dues, with Venmo as an optional backup.
-- Run once in Supabase → SQL Editor → New query → Run. (schema.sql already includes these for new databases.)

alter table chapter_settings
  add column zelle_to    text not null default '',   -- the email or US phone enrolled in Zelle for the chapter's bank account
  add column zelle_name  text not null default '';   -- the name brothers should see before they send, e.g. "Delta Sigma Pi Rho Tau"
