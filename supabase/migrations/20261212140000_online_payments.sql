-- Online fee payments through the gym's JazzCash QR code.
-- A member pays in their JazzCash (or bank) app, then submits the transaction ID here.
-- The admin checks it in the JazzCash app and confirms it, which records the payment.

create table public.payment_requests (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  amount int not null check (amount > 0 and amount <= 1000000),
  txn_id text not null check (char_length(txn_id) between 6 and 40),
  sender_phone text check (sender_phone is null or char_length(sender_phone) <= 20),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 200),
  payment_id bigint references public.payments(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index on public.payment_requests(member_id);
create index on public.payment_requests(status);
-- A transaction ID can only be claimed once (unless it was rejected)
create unique index payment_requests_txn_once on public.payment_requests (upper(txn_id)) where status <> 'rejected';
-- One payment waiting for confirmation per member at a time
create unique index payment_requests_one_pending on public.payment_requests (member_id) where status = 'pending';

alter table public.payment_requests enable row level security;

create policy "admin manages payment requests" on public.payment_requests for all to authenticated
  using ((select public.app_role()) = 'admin') with check ((select public.app_role()) = 'admin');
create policy "member reads own payment requests" on public.payment_requests for select to authenticated
  using (member_id = (select public.my_member_id()));
create policy "member submits a payment" on public.payment_requests for insert to authenticated
  with check (member_id = (select public.my_member_id()) and status = 'pending'
              and payment_id is null and reviewed_at is null and reject_reason is null);

revoke all on public.payment_requests from anon;
grant select, insert on public.payment_requests to authenticated;
grant update, delete on public.payment_requests to authenticated; -- limited to the admin by the policies above
grant select, insert, update, delete on public.payment_requests to service_role;

-- The admin confirms a payment: records it, renews the membership from today and marks the request approved, all at once.
create or replace function public.approve_payment_request(req bigint)
returns public.payments
language plpgsql security definer set search_path = '' as
$$
declare
  r public.payment_requests;
  m public.members;
  p public.payments;
begin
  if (select public.app_role()) is distinct from 'admin' then
    raise exception 'Only the admin can confirm payments.';
  end if;
  select * into r from public.payment_requests where id = req for update;
  if not found then raise exception 'That payment no longer exists.'; end if;
  if r.status <> 'pending' then raise exception 'That payment was already reviewed.'; end if;
  select * into m from public.members where id = r.member_id;

  insert into public.payments (member_id, amount, plan, with_trainer, paid_on, method)
  values (m.id, r.amount, m.plan, m.trainer_id is not null, public.gym_today(), 'JazzCash')
  returning * into p;
  update public.members set last_payment = public.gym_today() where id = m.id;
  update public.payment_requests set status = 'approved', payment_id = p.id, reviewed_at = now() where id = req;
  return p;
end;
$$;
revoke execute on function public.approve_payment_request(bigint) from public, anon;
grant execute on function public.approve_payment_request(bigint) to authenticated;
