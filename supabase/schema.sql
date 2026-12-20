-- =============================================================================
-- LedgerNote — Personal Task Manager & Expense Tracker
-- Supabase Database Schema, Row Level Security (RLS), and Storage Policies
-- =============================================================================
-- Run this script once in your Supabase SQL Editor:
--   Dashboard -> SQL Editor -> New query -> Paste -> Run
-- =============================================================================

-- Enable UUID generation (pgcrypto is enabled by default on Supabase)
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Helper trigger function for updated_at timestamps
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. USER SETTINGS TABLE
-- -----------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  currency_code text not null default 'INR',
  currency_symbol text not null default '₹',
  default_payment_method text not null default 'UPI'
    check (default_payment_method in ('Cash', 'UPI', 'Card', 'Bank Transfer', 'Other')),
  week_starts_on smallint not null default 1 check (week_starts_on in (0, 1)), -- 1 = Monday, 0 = Sunday
  confirm_before_delete boolean not null default true,
  categories_initialized boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_user_settings_updated_at on public.user_settings;
create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. TASKS TABLE
-- (No predefined tasks are ever inserted automatically.)
-- -----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  completed boolean not null default false,
  completed_at timestamptz null,
  due_date date null,
  priority text null check (priority is null or priority in ('low', 'medium', 'high')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_tasks_user_completed_created
  on public.tasks (user_id, completed, created_at desc);

create index if not exists idx_tasks_user_due_date
  on public.tasks (user_id, due_date)
  where due_date is not null;

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. EXPENSE CATEGORIES TABLE
-- -----------------------------------------------------------------------------
create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Enforce unique category names per user (case-insensitive)
create unique index if not exists idx_expense_categories_user_name_ci
  on public.expense_categories (user_id, lower(trim(name)));

create index if not exists idx_expense_categories_user_sort
  on public.expense_categories (user_id, sort_order, created_at);

drop trigger if exists trg_expense_categories_updated_at on public.expense_categories;
create trigger trg_expense_categories_updated_at
  before update on public.expense_categories
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. EXPENSES TABLE
-- Preserves transaction history if a category is deleted (ON DELETE SET NULL
-- plus category_name_snapshot for historical reporting).
-- -----------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid null references public.expense_categories(id) on delete set null,
  category_name_snapshot text not null default 'Uncategorized',
  amount numeric(14, 2) not null check (amount > 0),
  description text not null default '',
  expense_date date not null default current_date,
  payment_method text not null default 'UPI'
    check (payment_method in ('Cash', 'UPI', 'Card', 'Bank Transfer', 'Other')),
  receipt_path text null,
  receipt_name text null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_expenses_user_date
  on public.expenses (user_id, expense_date desc, created_at desc);

create index if not exists idx_expenses_user_category
  on public.expenses (user_id, category_id);

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

-- Keep category_name_snapshot synchronized when a category is renamed
create or replace function public.sync_expense_category_snapshot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.name is distinct from old.name then
    update public.expenses
    set category_name_snapshot = new.name
    where category_id = new.id
      and user_id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_expense_category_snapshot on public.expense_categories;
create trigger trg_sync_expense_category_snapshot
  after update of name on public.expense_categories
  for each row execute function public.sync_expense_category_snapshot();

-- -----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS)
-- Strictly isolate all data to auth.uid() = user_id.
-- -----------------------------------------------------------------------------
alter table public.user_settings enable row level security;
alter table public.tasks enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;

-- user_settings policies
drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own"
  on public.user_settings for select
  using (auth.uid() = user_id);

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own"
  on public.user_settings for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own"
  on public.user_settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own"
  on public.user_settings for delete
  using (auth.uid() = user_id);

-- tasks policies
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  with check (auth.uid() = user_id);

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  using (auth.uid() = user_id);

-- expense_categories policies
drop policy if exists "expense_categories_select_own" on public.expense_categories;
create policy "expense_categories_select_own"
  on public.expense_categories for select
  using (auth.uid() = user_id);

drop policy if exists "expense_categories_insert_own" on public.expense_categories;
create policy "expense_categories_insert_own"
  on public.expense_categories for insert
  with check (auth.uid() = user_id);

drop policy if exists "expense_categories_update_own" on public.expense_categories;
create policy "expense_categories_update_own"
  on public.expense_categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "expense_categories_delete_own" on public.expense_categories;
create policy "expense_categories_delete_own"
  on public.expense_categories for delete
  using (auth.uid() = user_id);

-- expenses policies
drop policy if exists "expenses_select_own" on public.expenses;
create policy "expenses_select_own"
  on public.expenses for select
  using (auth.uid() = user_id);

drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own"
  on public.expenses for insert
  with check (auth.uid() = user_id);

drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own"
  on public.expenses for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own"
  on public.expenses for delete
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 7. ONBOARDING TRIGGER: Initialize settings & default expense categories
--    IMPORTANT: Only seeds expense categories once for a brand-new user.
--    NEVER inserts any predefined tasks.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_settings (user_id, categories_initialized)
  values (new.id, true)
  on conflict (user_id) do nothing;

  insert into public.expense_categories (user_id, name, sort_order)
  values
    (new.id, 'Marketing & Advertising', 1),
    (new.id, 'Software & Subscriptions', 2),
    (new.id, 'Office Expenses', 3),
    (new.id, 'Travel & Transportation', 4),
    (new.id, 'Food & Refreshments', 5),
    (new.id, 'Equipment & Hardware', 6),
    (new.id, 'Internet & Phone', 7),
    (new.id, 'Salaries & Payments', 8),
    (new.id, 'Business Operations', 9),
    (new.id, 'Miscellaneous', 10)
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 8. PRIVATE STORAGE BUCKET FOR RECEIPT IMAGES
-- Files are stored at: <user_id>/<expense_id>/<filename>
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  10485760, -- 10 MB limit
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];

-- Storage RLS policies: users can only manage files inside their own folder (<auth.uid()>/...)
drop policy if exists "receipts_select_own" on storage.objects;
create policy "receipts_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "receipts_insert_own" on storage.objects;
create policy "receipts_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "receipts_update_own" on storage.objects;
create policy "receipts_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "receipts_delete_own" on storage.objects;
create policy "receipts_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Optional: If you want to lock down this app to strictly ONE private account,
-- create your account first, then go to Supabase Dashboard -> Authentication ->
-- Providers -> Email -> disable "Allow new users to sign up".
