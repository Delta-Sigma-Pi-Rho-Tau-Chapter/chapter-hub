-- Optional starter data so the site isn't empty on day one.
-- Run AFTER schema.sql. Replace the names with your real roster
-- (or skip this file and add brothers on the E-board → Roster page).

insert into members (name, position, is_eboard) values
  ('Your Name',     'President',  true),
  ('Brother One',   'VP Finance', true),
  ('Brother Two',   'VP of Chapter Operations', true),
  ('Brother Three', null,         false),
  ('Brother Four',  null,         false);

insert into events (title, kind, starts_at, location, attendance_required) values
  ('Chapter meeting', 'chapter', now() + interval '2 days',  'Business School', true),
  ('Winter Formal',   'social',  now() + interval '6 days',  null,              false),
  ('Dues deadline',   'deadline', now() + interval '9 days', null,              false);
