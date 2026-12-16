create table failed_sign_ins (
  email text not null,
  created_at timestamptz not null default now()
);
create index failed_sign_ins_email on failed_sign_ins (email, created_at);
