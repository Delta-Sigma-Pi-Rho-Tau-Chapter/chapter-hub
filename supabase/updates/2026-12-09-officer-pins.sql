-- Officer PINs: each E-board member sets their own PIN once; it unlocks their officer tools.
-- Run once in Supabase → SQL Editor → New query → Run. (schema.sql already includes these for new databases.)
alter table members add column pin_hash text;                          -- scrambled PIN, never the PIN itself
alter table members add column pin_failed integer not null default 0;  -- wrong guesses in a row
alter table members add column pin_locked_until timestamptz;           -- set after too many wrong guesses
