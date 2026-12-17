-- An order with uses_stock = false leaves its pair on sale. See KEEP_STOCK in the README.
alter table orders add column uses_stock boolean not null default true;

drop index one_live_order;
create unique index one_live_order on orders (listing_id) where uses_stock and status in ('held', 'paid', 'shipped', 'received');

create or replace view taken_pairs as
  select o.listing_id, o.buyer_id, case when o.status = 'held' then 'held' else 'sold' end as reason
  from orders o join checkouts c on c.id = o.checkout_id
  where o.uses_stock and (o.status in ('paid', 'shipped', 'received') or (o.status = 'held' and c.expires_at > now()));
