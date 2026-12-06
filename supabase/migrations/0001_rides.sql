-- Golden Hour Ride, M7: profiles, rides, Strava tokens, the private `tracks` bucket and Realtime access.
-- Changes after this one only add columns or tables, so an older app keeps working against a newer database.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  jersey smallint not null check (jersey between 1 and 6)
);

create table public.rides (
  id uuid primary key,                              -- made on the device (crypto.randomUUID)
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id text not null,
  course_version int not null,
  started_at timestamptz not null,
  duration_s int not null check (duration_s >= 0),
  distance_m real not null check (distance_m >= 0),
  avg_mps real generated always as (distance_m / nullif(duration_s, 0)) stored,
  work_kj real not null,
  climb_m real not null,
  avg_w real,
  has_hr boolean not null default false,
  has_cadence boolean not null default false,
  track_path text not null,                         -- <user_id>/<id>.json.gz
  strava_upload_id bigint,
  strava_activity_id bigint,
  created_at timestamptz not null default now()
);
create index rides_user_course on public.rides (user_id, course_id, started_at desc);

create table public.strava_tokens (
  user_id uuid primary key references auth.users on delete cascade,
  athlete_id bigint not null,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null
);

alter table public.profiles enable row level security;
alter table public.rides enable row level security;
alter table public.strava_tokens enable row level security;

-- profiles: every signed-in rider reads all (names and jerseys for group rides); each changes only their own
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke all on public.profiles from anon;
revoke insert, delete, truncate on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (display_name, jersey) on public.profiles to authenticated;

-- rides: the owner reads and inserts, nobody changes or deletes from the client; Strava ids are the server's to set
create policy rides_read_own on public.rides for select to authenticated using (user_id = (select auth.uid()));
create policy rides_insert_own on public.rides for insert to authenticated
  with check (user_id = (select auth.uid()) and track_path = (select auth.uid())::text || '/' || id::text || '.json.gz');
revoke all on public.rides from anon;
revoke insert, update, delete, truncate on public.rides from authenticated;
grant insert (id, course_id, course_version, started_at, duration_s, distance_m, work_kj, climb_m, avg_w, has_hr, has_cadence, track_path)
  on public.rides to authenticated;

-- strava_tokens: no policy and no grants; only the service role (edge functions, M9) reaches it
revoke all on public.strava_tokens from anon, authenticated;

-- A new account gets a profile: the name is the e-mail before the @ (24 characters at most), the jersey the lowest free
-- one, else 1. It must never fail, or creating the account in the Studio fails with it.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  name text := left(coalesce(nullif(split_part(new.email, '@', 1), ''), 'rider'), 24);
  free smallint;
begin
  select n into free from generate_series(1, 6) as n
    where n not in (select jersey from public.profiles) order by n limit 1;
  insert into public.profiles (id, display_name, jersey) values (new.id, name, coalesce(free, 1))
    on conflict (id) do nothing;
  return new;
exception when others then
  raise warning 'profile for % not made: %', new.id, sqlerrm;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Tracks: private bucket, path <user_id>/<ride_id>.json.gz. Upload overwrites (upsert), which needs insert, select and update.
insert into storage.buckets (id, name, public) values ('tracks', 'tracks', false) on conflict (id) do nothing;
create policy tracks_read_own on storage.objects for select to authenticated
  using (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy tracks_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy tracks_update_own on storage.objects for update to authenticated
  using (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'tracks' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Realtime (private channels, M8): every signed-in rider may listen and send
create policy realtime_read on realtime.messages for select to authenticated using (true);
create policy realtime_send on realtime.messages for insert to authenticated with check (true);
