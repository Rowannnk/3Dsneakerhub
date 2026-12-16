-- A buyer's report that a pair doesn't match its listing. One per order.
create table problems (
  order_id uuid primary key references orders on delete cascade,
  reason text not null,
  photo text,
  status text not null default 'open' check (status in ('open', 'accepted', 'rejected')),
  reply text,
  created_at timestamptz not null default now()
);
