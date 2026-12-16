-- "sold" now means someone paid, and orders know that. A listing only says if the seller wants it on sale.
alter table listings drop constraint listings_status_check;
update listings set status = 'off' where status = 'sold';
alter table listings add constraint listings_status_check check (status in ('active', 'off'));

-- One payment, for one or more pairs.
create table checkouts (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references users,
  stripe_session text unique,
  payment_intent text,
  name text not null,
  phone text not null,
  address text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- One pair in a payment. The pair's details are copied, so later edits can't change a sale.
create table orders (
  id uuid primary key default gen_random_uuid(),
  checkout_id uuid not null references checkouts on delete cascade,
  listing_id uuid not null references listings,
  buyer_id uuid not null references users,
  seller_id uuid not null references users,
  title text not null,
  size_us numeric(3,1) not null,
  condition text not null,
  price_thb integer not null,
  shipping_thb integer not null,
  status text not null default 'held' check (status in ('held', 'paid', 'shipped', 'received', 'cancelled', 'refunded')),
  courier text,
  tracking text,
  refund_id text,
  refund_status text check (refund_status in ('pending', 'done', 'failed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  shipped_at timestamptz,
  received_at timestamptz,
  ended_at timestamptz
);
create index orders_checkout on orders (checkout_id);
create index orders_buyer on orders (buyer_id);
create index orders_seller on orders (seller_id);

-- The rule that stops a pair being sold twice.
create unique index one_live_order on orders (listing_id) where status in ('held', 'paid', 'shipped', 'received');

-- Pairs nobody else can buy now. A hold that ran out no longer counts.
create view taken_pairs as
  select o.listing_id, o.buyer_id, case when o.status = 'held' then 'held' else 'sold' end as reason
  from orders o join checkouts c on c.id = o.checkout_id
  where o.status in ('paid', 'shipped', 'received') or (o.status = 'held' and c.expires_at > now());
