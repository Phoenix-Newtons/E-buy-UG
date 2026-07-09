-- E-Buy Uganda messaging schema
-- Run this once in the Supabase SQL Editor.

create table if not exists public.conversations (
  id text primary key,
  product text not null,
  category text default 'Marketplace',
  seller text not null,
  seller_id uuid references auth.users(id) on delete set null,
  seller_phone text,
  buyer text not null,
  buyer_id uuid references auth.users(id) on delete set null,
  buyer_phone text,
  status text not null default 'active' check (status in ('active', 'pending', 'closed')),
  unread_buyer integer not null default 0,
  unread_seller integer not null default 0,
  icon text default 'fa-box-open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_messages (
  id bigint generated always as identity primary key,
  conversation_id text not null references public.conversations(id) on delete cascade,
  sender_user_id uuid references auth.users(id) on delete set null,
  sender text not null check (sender in ('buyer', 'seller')),
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.conversations
  add column if not exists seller_id uuid references auth.users(id) on delete set null,
  add column if not exists buyer_id uuid references auth.users(id) on delete set null;

alter table public.conversation_messages
  add column if not exists sender_user_id uuid references auth.users(id) on delete set null;

create index if not exists conversations_updated_at_idx
  on public.conversations(updated_at desc);

create index if not exists conversations_buyer_id_idx
  on public.conversations(buyer_id);

create index if not exists conversations_seller_id_idx
  on public.conversations(seller_id);

create index if not exists conversation_messages_conversation_created_idx
  on public.conversation_messages(conversation_id, created_at asc);

alter table public.conversations enable row level security;
alter table public.conversation_messages enable row level security;

drop policy if exists "Public can read conversations" on public.conversations;
drop policy if exists "Public can create conversations" on public.conversations;
drop policy if exists "Public can update conversations" on public.conversations;
drop policy if exists "Public can read messages" on public.conversation_messages;
drop policy if exists "Public can create messages" on public.conversation_messages;
drop policy if exists "Participants can read conversations" on public.conversations;
drop policy if exists "Buyers can create conversations" on public.conversations;
drop policy if exists "Participants can update conversations" on public.conversations;
drop policy if exists "Participants can read messages" on public.conversation_messages;
drop policy if exists "Participants can create messages" on public.conversation_messages;

create or replace function public.prevent_conversation_participant_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.buyer_id is distinct from old.buyer_id
     or new.seller_id is distinct from old.seller_id then
    raise exception 'Conversation participants cannot be changed';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_conversation_participant_changes on public.conversations;
create trigger prevent_conversation_participant_changes
  before update on public.conversations
  for each row
  execute function public.prevent_conversation_participant_changes();

create policy "Participants can read conversations"
  on public.conversations for select
  using (auth.uid() = buyer_id or auth.uid() = seller_id);

create policy "Buyers can create conversations"
  on public.conversations for insert
  with check (
    auth.uid() = buyer_id
    and seller_id is not null
    and buyer_id is not null
  );

create policy "Participants can update conversations"
  on public.conversations for update
  using (auth.uid() = buyer_id or auth.uid() = seller_id)
  with check (auth.uid() = buyer_id or auth.uid() = seller_id);

create policy "Participants can read messages"
  on public.conversation_messages for select
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (auth.uid() = c.buyer_id or auth.uid() = c.seller_id)
    )
  );

create policy "Participants can create messages"
  on public.conversation_messages for insert
  with check (
    sender_user_id = auth.uid()
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (
          (sender = 'buyer' and auth.uid() = c.buyer_id)
          or
          (sender = 'seller' and auth.uid() = c.seller_id)
        )
    )
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversation_messages'
  ) then
    alter publication supabase_realtime add table public.conversation_messages;
  end if;
end $$;

insert into public.conversations (
  id, product, category, seller, seller_phone, buyer, buyer_phone, status,
  unread_buyer, unread_seller, icon, updated_at
) values
  (
    'iphone-13-mukisa',
    'iPhone 13 - 128GB',
    'Phones',
    'Mukisa Electronics',
    '256700123456',
    'John Mukisa',
    '256701222333',
    'active',
    1,
    2,
    'fa-mobile-screen-button',
    now() - interval '5 minutes'
  ),
  (
    'tomatoes-mama-sarah',
    'Fresh Tomatoes 50kg',
    'Agriculture',
    'Mama Sarah Sales',
    '256777987654',
    'Amina Okello',
    '256772444111',
    'pending',
    0,
    1,
    'fa-seedling',
    now() - interval '1 day'
  )
on conflict (id) do nothing;

insert into public.conversation_messages (conversation_id, sender, body, created_at)
select * from (values
  ('iphone-13-mukisa', 'buyer', 'Hi, is the iPhone still available?', now() - interval '55 minutes'),
  ('iphone-13-mukisa', 'seller', 'Yes, it is available. Battery health is 92%.', now() - interval '42 minutes'),
  ('iphone-13-mukisa', 'buyer', 'Can we meet tomorrow around Kisaasi?', now() - interval '18 minutes'),
  ('iphone-13-mukisa', 'seller', 'Yes, tomorrow works. Would you like delivery or pickup?', now() - interval '5 minutes'),
  ('tomatoes-mama-sarah', 'buyer', 'Do you still have tomatoes available for tomorrow?', now() - interval '28 hours'),
  ('tomatoes-mama-sarah', 'seller', 'Yes. I can deliver tomorrow morning.', now() - interval '1 day')
) as seed(conversation_id, sender, body, created_at)
where not exists (
  select 1
  from public.conversation_messages existing
  where existing.conversation_id = seed.conversation_id
    and existing.sender = seed.sender
    and existing.body = seed.body
);
