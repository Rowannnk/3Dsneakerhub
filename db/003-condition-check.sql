-- One AI answer per seller and set of photos, so asking again can't give a kinder one.
create table condition_checks (
  user_id uuid not null references users on delete cascade,
  photos_hash text not null,
  report jsonb not null,
  primary key (user_id, photos_hash)
);

-- What the AI suggested. Empty when the photos weren't checked.
alter table listings add column ai_condition text check (ai_condition in ('like_new', 'very_good', 'good', 'worn'));
alter table defects add column source text not null default 'seller' check (source in ('seller', 'ai', 'ai_disputed'));
