-- The shop now sells in whole euros. Old amounts are converted at 37 baht to the euro.
alter table listings rename column price_thb to price;
alter table orders rename column price_thb to price;
alter table orders rename column shipping_thb to shipping;
update listings set price = greatest(1, round(price / 37.0));
update orders set price = greatest(1, round(price / 37.0)), shipping = round(shipping / 37.0);
