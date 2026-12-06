-- Golden Hour Ride, M8: Realtime only for the live riders. Presence is shared on the topic `riders`; each rider's
-- positions go out on `riders:<their id>`, where only they may send, so a position cannot claim another rider's id.
drop policy realtime_read on realtime.messages;
drop policy realtime_send on realtime.messages;

create policy riders_read on realtime.messages for select to authenticated using (
  realtime.messages.extension in ('presence', 'broadcast')
  and (realtime.topic() = 'riders' or realtime.topic() ~ '^riders:[0-9a-f-]{36}$'));
create policy riders_send on realtime.messages for insert to authenticated with check (
  (realtime.messages.extension = 'presence' and realtime.topic() = 'riders')
  or (realtime.messages.extension = 'broadcast' and realtime.topic() = 'riders:' || auth.uid()::text));
