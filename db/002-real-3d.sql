-- Every paid AI call. Kept after its user is gone, because the money stays spent.
create table ai_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users on delete set null,
  kind text not null check (kind in ('3d', 'check')),
  cost_usd numeric(8,4) not null,
  created_at timestamptz not null default now()
);

alter table models_3d
  add column status_url text,
  add column response_url text,
  add column attempts integer not null default 1,
  drop constraint models_3d_status_check,
  add constraint models_3d_status_check check (status in ('processing', 'ready', 'failed'));
