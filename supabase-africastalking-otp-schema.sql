-- E-Buy Uganda Africa's Talking OTP storage
-- Run in Supabase SQL Editor before deploying the Edge Functions.

create table if not exists public.phone_otps (
  phone text primary key,
  code_hash text not null,
  metadata jsonb not null default '{}'::jsonb,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.phone_otps enable row level security;

-- No browser/client policies: only Edge Functions using the service role should read/write OTPs.
drop policy if exists "No public OTP access" on public.phone_otps;

create index if not exists phone_otps_expires_at_idx
  on public.phone_otps(expires_at);
