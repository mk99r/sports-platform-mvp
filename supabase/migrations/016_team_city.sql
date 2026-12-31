-- Existing teams belong to the original Ras Al Khaimah launch community.
alter table clubs add column city text not null default 'Ras Al Khaimah'
  check (length(trim(city)) between 1 and 160);
