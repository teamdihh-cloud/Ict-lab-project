-- ZOR Fitness database: tables, helper functions and Row Level Security
create extension if not exists pgcrypto with schema extensions;

create table public.settings (
  id int primary key default 1 check (id = 1),
  gym_name text not null default 'ZOR Fitness',
  whatsapp text not null default '0312 2191760',
  opened_year int not null default 2018,
  monthly_fee int not null default 5000,
  quarterly_fee int not null default 13500,
  yearly_fee int not null default 48000,
  pt_fee int not null default 8000,
  defaulter_days int not null default 30,
  sound_on boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','staff','member')),
  full_name text not null,
  created_at timestamptz not null default now()
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  code text unique,
  full_name text not null,
  email text,
  phone text,
  role_title text not null default 'Trainer',
  specialty text,
  years int,
  photo text,
  base_salary int not null default 0 check (base_salary >= 0),
  bonus int not null default 0 check (bonus >= 0),
  paid boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  code text unique,
  full_name text not null,
  email text,
  phone text,
  plan text not null default 'Monthly' check (plan in ('Monthly','Quarterly','Yearly')),
  trainer_id uuid references public.staff(id) on delete set null,
  join_date date not null default current_date,
  last_payment date,
  goal_kg numeric(5,1),
  created_at timestamptz not null default now()
);
create index on public.members(trainer_id);

create table public.payments (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  amount int not null check (amount >= 0),
  plan text not null,
  with_trainer boolean not null default false,
  paid_on date not null default current_date,
  method text not null default 'Cash',
  created_at timestamptz not null default now()
);
create index on public.payments(member_id);
create index on public.payments(paid_on);

create table public.attendance (
  id bigint generated always as identity primary key,
  member_id uuid references public.members(id) on delete cascade,
  staff_id uuid references public.staff(id) on delete cascade,
  day date not null default current_date,
  check_in time,
  present boolean not null default true,
  check (num_nonnulls(member_id, staff_id) = 1),
  unique (member_id, day),
  unique (staff_id, day)
);
create index on public.attendance(day);

create table public.schedule (
  id bigint generated always as identity primary key,
  staff_id uuid not null references public.staff(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6), -- 0 = Monday
  start_time time not null,
  length_min int not null default 60,
  title text not null,
  focus text,
  member_id uuid references public.members(id) on delete set null
);
create index on public.schedule(staff_id);
create index on public.schedule(member_id);

create table public.session_done (
  schedule_id bigint not null references public.schedule(id) on delete cascade,
  day date not null,
  primary key (schedule_id, day)
);

create table public.workouts (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  name text not null,
  detail text,
  done_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.workouts(member_id);

create table public.weights (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  measured_on date not null default current_date,
  kg numeric(5,1) not null check (kg > 0 and kg < 400)
);
create index on public.weights(member_id);

-- Who is calling?
create or replace function public.app_role() returns text
language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.my_staff_id() returns uuid
language sql stable security definer set search_path = '' as
$$ select id from public.staff where user_id = auth.uid() $$;

create or replace function public.my_member_id() returns uuid
language sql stable security definer set search_path = '' as
$$ select id from public.members where user_id = auth.uid() $$;

-- A member sees their trainer's public card, never salary
create or replace function public.my_trainer()
returns table (id uuid, full_name text, specialty text, years int, phone text, photo text)
language sql stable security definer set search_path = '' as
$$ select s.id, s.full_name, s.specialty, s.years, s.phone, s.photo
   from public.staff s join public.members m on m.trainer_id = s.id
   where m.user_id = auth.uid() $$;

-- Trainers listed on the sign-up form
create or replace function public.trainer_list()
returns table (id uuid, full_name text, specialty text)
language sql stable security definer set search_path = '' as
$$ select id, full_name, specialty from public.staff where role_title ilike '%trainer%' order by full_name $$;

revoke execute on function public.app_role(), public.my_staff_id(), public.my_member_id(), public.my_trainer() from public, anon;
grant execute on function public.app_role(), public.my_staff_id(), public.my_member_id(), public.my_trainer() to authenticated;
grant execute on function public.trainer_list() to anon, authenticated;

alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.staff enable row level security;
alter table public.members enable row level security;
alter table public.payments enable row level security;
alter table public.attendance enable row level security;
alter table public.schedule enable row level security;
alter table public.session_done enable row level security;
alter table public.workouts enable row level security;
alter table public.weights enable row level security;

grant select on public.settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- settings
create policy "settings readable" on public.settings for select to anon, authenticated using (true);
create policy "admin edits settings" on public.settings for update to authenticated using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');

-- profiles
create policy "read own profile or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.app_role()) = 'admin');

-- staff
create policy "admin manages staff" on public.staff for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "staff reads self" on public.staff for select to authenticated using (user_id = (select auth.uid()));

-- members
create policy "admin manages members" on public.members for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "member reads self" on public.members for select to authenticated using (user_id = (select auth.uid()));
create policy "trainer reads clients" on public.members for select to authenticated using (trainer_id = (select public.my_staff_id()));

-- payments
create policy "admin manages payments" on public.payments for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "member reads own payments" on public.payments for select to authenticated using (member_id = (select public.my_member_id()));

-- attendance
create policy "admin manages attendance" on public.attendance for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "read own attendance" on public.attendance for select to authenticated
  using (member_id = (select public.my_member_id()) or staff_id = (select public.my_staff_id()));
create policy "check in today" on public.attendance for insert to authenticated
  with check (day = current_date and present
    and (member_id = (select public.my_member_id()) or staff_id = (select public.my_staff_id())));

-- schedule
create policy "admin manages schedule" on public.schedule for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "staff reads own schedule" on public.schedule for select to authenticated using (staff_id = (select public.my_staff_id()));
create policy "member reads own sessions" on public.schedule for select to authenticated using (member_id = (select public.my_member_id()));

-- session_done
create policy "admin manages done" on public.session_done for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "staff marks own sessions" on public.session_done for all to authenticated
  using (exists (select 1 from public.schedule s where s.id = schedule_id and s.staff_id = (select public.my_staff_id())))
  with check (exists (select 1 from public.schedule s where s.id = schedule_id and s.staff_id = (select public.my_staff_id())));

-- workouts and weights
create policy "admin manages workouts" on public.workouts for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "member manages own workouts" on public.workouts for all to authenticated
  using (member_id = (select public.my_member_id())) with check (member_id = (select public.my_member_id()));
create policy "trainer reads client workouts" on public.workouts for select to authenticated
  using (exists (select 1 from public.members m where m.id = member_id and m.trainer_id = (select public.my_staff_id())));

create policy "admin manages weights" on public.weights for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "member manages own weights" on public.weights for all to authenticated
  using (member_id = (select public.my_member_id())) with check (member_id = (select public.my_member_id()));

insert into public.settings (id) values (1);
