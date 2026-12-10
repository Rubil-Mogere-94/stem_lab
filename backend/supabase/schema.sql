-- STEMLAB uses Supabase Storage only.
-- Accounts, courses, enrollment and progress live in the Python API database.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

insert into storage.buckets (id, name, public)
values ('course-materials', 'course-materials', true)
on conflict (id) do update set public = true;
