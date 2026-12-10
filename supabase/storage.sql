-- Run in the Supabase SQL editor.
-- Supabase holds course files only. Accounts and data live in Turso.

insert into storage.buckets (id, name, public)
values ('course-materials', 'course-materials', true)
on conflict (id) do update set public = true;
