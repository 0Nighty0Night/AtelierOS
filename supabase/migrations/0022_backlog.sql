select conname
from pg_constraint
where conrelid = 'public.backlog_items'::regclass
  and contype = 'c';
