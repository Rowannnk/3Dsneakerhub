-- Only a hash is kept, so nobody who reads this table can use a link.
create table password_resets (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  created_at timestamptz not null default now()
);
