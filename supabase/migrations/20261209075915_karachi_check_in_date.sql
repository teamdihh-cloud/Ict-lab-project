-- Check-ins use the gym's own date (Pakistan time), not UTC
create or replace function public.gym_today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Karachi')::date $$;
grant execute on function public.gym_today() to anon, authenticated;
drop policy if exists "check in today" on public.attendance;
create policy "check in today" on public.attendance for insert to authenticated
  with check (day = (select public.gym_today()) and present and (member_id = (select public.my_member_id()) or staff_id = (select public.my_staff_id())));
