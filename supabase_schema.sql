-- Run this SQL in your Supabase SQL Editor for SA Expence Tracker

-- 1. Transactions table
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount numeric not null check (amount >= 0),
  currency text not null,
  category text not null,
  title text not null,
  note text not null default '',
  date date not null,
  payment_mode text not null default 'Card',
  pocket text not null default 'bank' check (pocket in ('bank', 'bank2', 'bank3', 'wallet')),
  slot text not null default 'primary' check (slot in ('primary', 'secondary')),
  created_at timestamptz not null default now()
);

-- Safe migrations for existing installations:
alter table public.transactions
  add column if not exists pocket text not null default 'bank';

alter table public.transactions
  add column if not exists slot text not null default 'primary';

alter table public.transactions
  drop constraint if exists transactions_pocket_check;

alter table public.transactions
  add constraint transactions_pocket_check
  check (pocket in ('bank', 'bank2', 'bank3', 'wallet'));

alter table public.transactions
  drop constraint if exists transactions_type_check;

alter table public.transactions
  add constraint transactions_type_check
  check (type in ('income', 'expense', 'transfer'));

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, date desc);

alter table public.transactions enable row level security;

drop policy if exists "Users can view own transactions" on public.transactions;
create policy "Users can view own transactions"
  on public.transactions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own transactions" on public.transactions;
create policy "Users can insert own transactions"
  on public.transactions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own transactions" on public.transactions;
create policy "Users can update own transactions"
  on public.transactions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own transactions" on public.transactions;
create policy "Users can delete own transactions"
  on public.transactions for delete
  using (auth.uid() = user_id);

-- 2. Custom Categories table
create table if not exists public.custom_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  name text not null,
  icon text not null default 'Tag',
  created_at timestamptz not null default now()
);

create index if not exists custom_categories_user_idx
  on public.custom_categories (user_id, type);

alter table public.custom_categories enable row level security;

drop policy if exists "Users can view own custom categories" on public.custom_categories;
create policy "Users can view own custom categories"
  on public.custom_categories for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own custom categories" on public.custom_categories;
create policy "Users can insert own custom categories"
  on public.custom_categories for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own custom categories" on public.custom_categories;
create policy "Users can update own custom categories"
  on public.custom_categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own custom categories" on public.custom_categories;
create policy "Users can delete own custom categories"
  on public.custom_categories for delete
  using (auth.uid() = user_id);
