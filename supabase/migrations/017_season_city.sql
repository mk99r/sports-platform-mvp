alter table seasons add column city text not null default 'Ras Al Khaimah'
  check(length(trim(city)) between 1 and 160);
