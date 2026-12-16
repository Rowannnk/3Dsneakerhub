create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);

create table listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references users on delete cascade,
  brand text not null,
  model text not null,
  size_us numeric(3,1) not null,
  price_thb integer not null check (price_thb > 0),
  condition text not null check (condition in ('like_new', 'very_good', 'good', 'worn')),
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'sold')),
  created_at timestamptz not null default now()
);
create index listings_seller on listings (seller_id);

create table photos (
  listing_id uuid not null references listings on delete cascade,
  view text not null check (view in ('front', 'left', 'back', 'right')),
  file text not null,
  primary key (listing_id, view)
);

-- Wear the seller points out, tied to the photo that shows it.
create table defects (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null,
  view text not null,
  note text not null,
  foreign key (listing_id, view) references photos (listing_id, view) on delete cascade
);

create table models_3d (
  listing_id uuid primary key references listings on delete cascade,
  status text not null check (status in ('processing', 'ready')),
  url text,
  is_sample boolean not null,
  requested_at timestamptz not null default now()
);
