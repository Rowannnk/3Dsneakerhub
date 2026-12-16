-- Set while one request downloads and shrinks a finished model, so others don't repeat the work.
alter table models_3d add column saving_since timestamptz;
