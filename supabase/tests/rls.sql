-- RLS: riders see only their own rides and tracks, profiles are readable by riders and changeable only by their owner,
-- nobody but the service role reads Strava tokens, and anon sees nothing. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'anna.with.a.very.long.name.indeed@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com');

-- the trigger made both profiles: the lowest free jerseys, named after them, never after the e-mail
select results_eq($$ select display_name, jersey from profiles order by jersey $$,
  $$ values ('Rider 1'::text, 1::smallint), ('Rider 2'::text, 2::smallint) $$, 'trigger makes profiles');

insert into rides (id, user_id, course_id, course_version, started_at, duration_s, distance_m, work_kj, climb_m, track_path) values
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'valley', 1, now(), 600, 5000, 120, 40,
   '00000000-0000-0000-0000-00000000000b/10000000-0000-0000-0000-00000000000b.json.gz');
insert into strava_tokens values ('00000000-0000-0000-0000-00000000000a', 1, 'at', 'rt', now());
insert into storage.objects (bucket_id, name, owner_id) values
  ('tracks', '00000000-0000-0000-0000-00000000000b/10000000-0000-0000-0000-00000000000b.json.gz', '00000000-0000-0000-0000-00000000000b');

-- as A
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select is((select count(*) from rides)::int, 0, 'A does not see B''s ride');
select is((select count(*) from storage.objects where bucket_id = 'tracks')::int, 0, 'A does not see B''s track');
select is((select count(*) from profiles)::int, 2, 'A reads every profile');
select throws_ok($$ select * from strava_tokens $$, '42501', null, 'A cannot read Strava tokens, not even their own');

select lives_ok($$ insert into rides (id, course_id, course_version, started_at, duration_s, distance_m, work_kj, climb_m, track_path)
  values ('20000000-0000-0000-0000-00000000000a', 'valley', 1, now(), 400, 3000, 80, 20,
  '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-00000000000a.json.gz') $$, 'A inserts own ride');
select is((select user_id from rides where id = '20000000-0000-0000-0000-00000000000a'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'user_id defaults to A');
select lives_ok($$ insert into rides (id, course_id, course_version, started_at, duration_s, distance_m, work_kj, climb_m, track_path)
  values ('20000000-0000-0000-0000-00000000000a', 'valley', 1, now(), 999, 9999, 80, 20,
  '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-00000000000a.json.gz') on conflict (id) do nothing $$,
  'sending the same ride twice passes');
select is((select duration_s from rides where id = '20000000-0000-0000-0000-00000000000a'), 400, 'and keeps the first');
select throws_ok($$ insert into rides (id, user_id, course_id, course_version, started_at, duration_s, distance_m, work_kj, climb_m, track_path)
  values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', 'valley', 1, now(), 1, 1, 1, 1, 'x') $$,
  '42501', null, 'A cannot insert a ride as B');
select throws_ok($$ insert into rides (id, course_id, course_version, started_at, duration_s, distance_m, work_kj, climb_m, track_path)
  values ('30000000-0000-0000-0000-00000000000a', 'valley', 1, now(), 1, 1, 1, 1,
  '00000000-0000-0000-0000-00000000000b/30000000-0000-0000-0000-00000000000a.json.gz') $$,
  '42501', null, 'A cannot point a ride at B''s folder');
select throws_ok($$ update rides set duration_s = 1 $$, '42501', null, 'A cannot change rides');
select throws_ok($$ delete from rides $$, '42501', null, 'A cannot delete rides');
select throws_ok($$ insert into rides (id, course_id, course_version, started_at, duration_s, distance_m, work_kj, climb_m, track_path, strava_activity_id)
  values (gen_random_uuid(), 'valley', 1, now(), 1, 1, 1, 1, 'x', 5) $$, '42501', null, 'A cannot set Strava ids');

select lives_ok($$ update profiles set display_name = 'Anna' where id = '00000000-0000-0000-0000-00000000000a' $$, 'A renames self');
select is((select display_name from profiles where id = '00000000-0000-0000-0000-00000000000a'), 'Anna', 'the new name is kept');
update profiles set display_name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000b';
select is((select display_name from profiles where id = '00000000-0000-0000-0000-00000000000b'), 'Rider 2', 'A cannot rename B');
select throws_ok($$ insert into profiles values (gen_random_uuid(), 'x', 1) $$, '42501', null, 'A cannot add profiles');

select lives_ok($$ insert into storage.objects (bucket_id, name) values ('tracks', '00000000-0000-0000-0000-00000000000a/r.json.gz') $$,
  'A writes into own folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('tracks', '00000000-0000-0000-0000-00000000000b/r.json.gz') $$,
  '42501', null, 'A cannot write into B''s folder');
update storage.objects set name = name || '.x' where name like '00000000-0000-0000-0000-00000000000b/%';
reset role;
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-00000000000b/%.json.gz')::int, 1, 'B''s track untouched');

-- Realtime (M8): presence on `riders`, positions only on your own `riders:<id>`, nothing on other topics.
-- Realtime runs these checks when a channel is joined, with realtime.topic set to the channel's topic.
insert into realtime.messages (topic, extension, event, private) values ('riders', 'presence', 'x', true), ('riders', 'broadcast', 'pos', true);
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
create function pg_temp.send(topic text, ext text) returns void language sql as $f$
  select set_config('realtime.topic', topic, true);
  insert into realtime.messages (topic, extension, event, private) values (topic, ext, 'pos', true);
$f$;
create function pg_temp.reads(topic text) returns int language sql as $f$
  select set_config('realtime.topic', topic, true);
  select count(*)::int from realtime.messages;
$f$;
select lives_ok($$ select pg_temp.send('riders:00000000-0000-0000-0000-00000000000a', 'broadcast') $$, 'A sends positions on own topic');
select throws_ok($$ select pg_temp.send('riders:00000000-0000-0000-0000-00000000000b', 'broadcast') $$, '42501', null, 'A cannot send on B''s topic');
select throws_ok($$ select pg_temp.send('riders', 'broadcast') $$, '42501', null, 'A cannot broadcast on the shared topic');
select lives_ok($$ select pg_temp.send('riders', 'presence') $$, 'A announces on riders');
select throws_ok($$ select pg_temp.send('elsewhere', 'presence') $$, '42501', null, 'A cannot announce elsewhere');
select ok(pg_temp.reads('riders') > 0, 'A listens on riders');
select ok(pg_temp.reads('riders:00000000-0000-0000-0000-00000000000b') > 0, 'A listens on B''s positions');
select is(pg_temp.reads('elsewhere'), 0, 'A hears nothing elsewhere');
reset role;

-- anon sees nothing
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok($$ select * from rides $$, '42501', null, 'anon cannot read rides');
select throws_ok($$ select * from profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select * from strava_tokens $$, '42501', null, 'anon cannot read Strava tokens');
select is((select count(*) from storage.objects where bucket_id = 'tracks')::int, 0, 'anon sees no tracks');
reset role;

-- the service role does
set local role service_role;
select is((select count(*) from strava_tokens)::int, 1, 'the service role reads Strava tokens');
reset role;

select * from finish();
rollback;
