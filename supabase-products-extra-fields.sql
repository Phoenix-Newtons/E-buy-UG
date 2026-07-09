-- E-Buy Uganda product listing fields
-- Run this in Supabase SQL Editor if these columns do not exist yet.

alter table public.products
  add column if not exists category text,
  add column if not exists condition text,
  add column if not exists price_type text default 'Negotiable';

create index if not exists products_category_idx
  on public.products(category);
