create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username in ('harsh', 'pratiksha')),
  display_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  icon text not null default 'folder',
  color text not null default '#2563eb',
  sort_order int not null default 0,
  is_default boolean not null default false,
  is_shared boolean not null default false,
  created_at timestamptz not null default now(),
  constraint categories_shared_name check (not is_shared or name = 'Together')
);

create unique index if not exists categories_single_shared
  on public.categories (is_shared) where is_shared = true;

create table if not exists public.journal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  category_id uuid not null references public.categories(id) on delete cascade,
  parent_id uuid references public.journal_items(id) on delete cascade,
  title text not null,
  item_type text not null check (item_type in ('boolean', 'checklist')),
  section_tag text check (section_tag in ('national', 'international')),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.journal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  completed_by uuid references public.profiles(id) on delete set null,
  item_id uuid not null references public.journal_items(id) on delete cascade,
  log_date date not null,
  bool_value boolean,
  is_completed boolean not null default false,
  notes text,
  updated_at timestamptz not null default now(),
  constraint journal_logs_item_date_user_key unique (item_id, log_date, user_id)
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  show_analytics boolean not null default true,
  show_streaks boolean not null default true,
  show_category_breakdown boolean not null default true,
  show_shared_comparison boolean not null default true,
  show_together_analytics boolean not null default true,
  default_range_days int not null default 30 check (default_range_days in (7, 30, 90))
);

create table if not exists public.period_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  start_date date not null,
  end_date date,
  cycle_length_days int,
  period_length_days int,
  notes text,
  created_at timestamptz not null default now(),
  constraint period_cycles_valid_dates check (end_date is null or end_date >= start_date),
  constraint period_cycles_user_start_key unique (user_id, start_date)
);

create table if not exists public.period_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null,
  flow_level text check (flow_level in ('none', 'spotting', 'light', 'medium', 'heavy')),
  symptoms text[] not null default '{}',
  pain_level int check (pain_level between 0 and 5),
  mood text,
  notes text,
  constraint period_logs_user_date_key unique (user_id, log_date)
);

create table if not exists public.period_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  default_cycle_length int not null default 28 check (default_cycle_length between 15 and 60),
  default_period_length int not null default 5 check (default_period_length between 1 and 15),
  show_predictions_on_dashboard boolean not null default true,
  show_cycle_analytics boolean not null default true,
  reminder_days_before int not null default 3 check (reminder_days_before between 0 and 14)
);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.journal_items enable row level security;
alter table public.journal_logs enable row level security;
alter table public.user_settings enable row level security;
alter table public.period_cycles enable row level security;
alter table public.period_logs enable row level security;
alter table public.period_settings enable row level security;

create or replace function public.is_journal_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.username in ('harsh', 'pratiksha')
  );
$$;
revoke all on function public.is_journal_member() from public, anon;
grant execute on function public.is_journal_member() to authenticated;

drop policy if exists profiles_read_pair on public.profiles;
create policy profiles_read_pair on public.profiles for select to authenticated
  using (public.is_journal_member());
drop policy if exists categories_read_private_or_shared on public.categories;
create policy categories_read_private_or_shared on public.categories for select to authenticated
  using (user_id = auth.uid() or (is_shared and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.username in ('harsh', 'pratiksha')
  )));
drop policy if exists categories_insert_private_or_shared on public.categories;
create policy categories_insert_private_or_shared on public.categories for insert to authenticated
  with check (
    (not is_shared and user_id = auth.uid())
    or (is_shared and user_id = auth.uid() and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.username in ('harsh', 'pratiksha')
    ))
  );
drop policy if exists categories_update_private_or_shared on public.categories;
create policy categories_update_private_or_shared on public.categories for update to authenticated
  using (
    (user_id = auth.uid() and not is_shared)
    or (is_shared and exists (select 1 from public.profiles p where p.id = auth.uid() and p.username in ('harsh', 'pratiksha')))
  )
  with check (
    (user_id = auth.uid() and not is_shared)
    or (is_shared and exists (select 1 from public.profiles p where p.id = auth.uid() and p.username in ('harsh', 'pratiksha')))
  );
drop policy if exists categories_delete_private_or_shared on public.categories;
create policy categories_delete_private_or_shared on public.categories for delete to authenticated
  using (user_id = auth.uid() or (is_shared and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.username in ('harsh', 'pratiksha')
  )));

drop policy if exists journal_items_read on public.journal_items;
create policy journal_items_read on public.journal_items for select to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.categories c where c.id = category_id and c.is_shared
  ));
drop policy if exists journal_items_insert on public.journal_items;
create policy journal_items_insert on public.journal_items for insert to authenticated
  with check (
    user_id = auth.uid() and exists (
      select 1 from public.categories c
      where c.id = category_id and (c.user_id = auth.uid() or c.is_shared)
    )
  );
drop policy if exists journal_items_update on public.journal_items;
create policy journal_items_update on public.journal_items for update to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.categories c where c.id = category_id and c.is_shared
  ))
  with check (user_id = auth.uid() or exists (
    select 1 from public.categories c where c.id = category_id and c.is_shared
  ));
drop policy if exists journal_items_delete on public.journal_items;
create policy journal_items_delete on public.journal_items for delete to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.categories c where c.id = category_id and c.is_shared
  ));

drop policy if exists journal_logs_read on public.journal_logs;
create policy journal_logs_read on public.journal_logs for select to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.journal_items i join public.categories c on c.id = i.category_id
    where i.id = item_id and c.is_shared
  ));
drop policy if exists journal_logs_insert on public.journal_logs;
create policy journal_logs_insert on public.journal_logs for insert to authenticated
  with check (user_id = auth.uid() and completed_by = auth.uid() and exists (
    select 1 from public.journal_items i join public.categories c on c.id = i.category_id
    where i.id = item_id and (i.user_id = auth.uid() or c.is_shared)
  ));
drop policy if exists journal_logs_update on public.journal_logs;
create policy journal_logs_update on public.journal_logs for update to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.journal_items i join public.categories c on c.id = i.category_id
    where i.id = item_id and c.is_shared
  ))
  with check (user_id = auth.uid() and completed_by = auth.uid() and exists (
    select 1 from public.journal_items i join public.categories c on c.id = i.category_id
    where i.id = item_id and (i.user_id = auth.uid() or c.is_shared)
  ));
drop policy if exists journal_logs_delete on public.journal_logs;
create policy journal_logs_delete on public.journal_logs for delete to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.journal_items i join public.categories c on c.id = i.category_id
    where i.id = item_id and c.is_shared
  ));

drop policy if exists user_settings_self on public.user_settings;
create policy user_settings_self on public.user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists period_cycles_pratiksha on public.period_cycles;
create policy period_cycles_pratiksha on public.period_cycles for all to authenticated
  using (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.username = 'pratiksha'
  ))
  with check (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.username = 'pratiksha'
  ));
drop policy if exists period_logs_pratiksha on public.period_logs;
create policy period_logs_pratiksha on public.period_logs for all to authenticated
  using (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.username = 'pratiksha'
  ))
  with check (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.username = 'pratiksha'
  ));
drop policy if exists period_settings_pratiksha on public.period_settings;
create policy period_settings_pratiksha on public.period_settings for all to authenticated
  using (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.username = 'pratiksha'
  ))
  with check (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.username = 'pratiksha'
  ));

grant usage on schema public to authenticated;
revoke all on public.profiles, public.categories, public.journal_items, public.journal_logs,
  public.user_settings, public.period_cycles, public.period_logs, public.period_settings
  from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, delete on public.categories to authenticated;
grant update (name, icon, color, sort_order) on public.categories to authenticated;
grant select, insert, delete on public.journal_items to authenticated;
grant update (title, section_tag) on public.journal_items to authenticated;
grant select, insert, update, delete on public.journal_logs, public.user_settings,
  public.period_cycles, public.period_logs, public.period_settings to authenticated;

create index if not exists categories_user_order_idx on public.categories (user_id, sort_order);
create index if not exists journal_items_category_order_idx on public.journal_items (category_id, sort_order);
create index if not exists journal_logs_user_date_idx on public.journal_logs (user_id, log_date desc);
create index if not exists journal_logs_item_date_idx on public.journal_logs (item_id, log_date desc);
create index if not exists period_cycles_user_start_idx on public.period_cycles (user_id, start_date desc);
