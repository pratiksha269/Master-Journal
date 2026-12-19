insert into public.profiles (id, username, display_name)
select id, 'harsh', 'Harsh' from auth.users where email = 'harsh@journal.local'
on conflict (id) do update set username = excluded.username, display_name = excluded.display_name;

insert into public.profiles (id, username, display_name)
select id, 'pratiksha', 'Pratiksha' from auth.users where email = 'pratiksha@journal.local'
on conflict (id) do update set username = excluded.username, display_name = excluded.display_name;

insert into public.user_settings (user_id)
select id from public.profiles where username in ('harsh', 'pratiksha')
on conflict (user_id) do nothing;

insert into public.period_settings (user_id)
select id from public.profiles where username = 'pratiksha'
on conflict (user_id) do nothing;

insert into public.categories (user_id, name, icon, color, sort_order, is_default)
select p.id, defaults.name, defaults.icon, defaults.color, defaults.sort_order, true
from public.profiles p
cross join (values
  ('Health', 'heart', '#14b8a6', 0),
  ('Career', 'briefcase', '#6366f1', 1),
  ('Vacation', 'plane', '#f59e0b', 2)
) as defaults(name, icon, color, sort_order)
where p.username in ('harsh', 'pratiksha')
  and not exists (
    select 1 from public.categories c
    where c.user_id = p.id and c.is_default = true and c.name = defaults.name
  );

insert into public.categories (user_id, name, icon, color, sort_order, is_default, is_shared)
select p.id, 'Together', 'heart-handshake', '#f43f5e', 0, true, true
from public.profiles p
where p.username = 'harsh'
  and not exists (select 1 from public.categories c where c.is_shared = true and c.name = 'Together');

insert into public.journal_items (user_id, created_by, category_id, title, item_type, section_tag, sort_order)
select c.user_id, c.user_id, c.id, item.title, item.item_type, item.section_tag, item.sort_order
from public.categories c
join public.profiles p on p.id = c.user_id
cross join (values
  ('Health', 'Badminton', 'boolean', null::text, 0),
  ('Health', 'Workout / Mobility', 'checklist', null::text, 1),
  ('Career', 'Core Study Topics', 'checklist', null::text, 0),
  ('Vacation', 'National Bucket List', 'checklist', 'national', 0),
  ('Vacation', 'International Bucket List', 'checklist', 'international', 1)
) as item(category_name, title, item_type, section_tag, sort_order)
where p.username in ('harsh', 'pratiksha')
  and c.name = item.category_name and c.is_default and not c.is_shared
  and not exists (select 1 from public.journal_items i where i.category_id = c.id and i.title = item.title and i.parent_id is null);

insert into public.journal_items (user_id, created_by, category_id, parent_id, title, item_type, sort_order)
select parent.user_id, parent.created_by, parent.category_id, parent.id, child.title, 'boolean', child.sort_order
from public.journal_items parent
join public.categories c on c.id = parent.category_id
cross join (values
  ('Workout / Mobility', 'Stretching (10 min)', 0),
  ('Workout / Mobility', 'Hydration goal', 1),
  ('Core Study Topics', 'System design notes', 0),
  ('Core Study Topics', 'Coding practice', 1),
  ('Core Study Topics', 'Reading/articles', 2),
  ('National Bucket List', 'Itinerary draft', 0),
  ('National Bucket List', 'Bookings & transit', 1),
  ('International Bucket List', 'Passport & visa check', 0),
  ('International Bucket List', 'Budget sheet', 1)
) as child(parent_title, title, sort_order)
where c.is_default and not c.is_shared and parent.title = child.parent_title
  and not exists (select 1 from public.journal_items i where i.parent_id = parent.id and i.title = child.title);

insert into public.journal_items (user_id, created_by, category_id, title, item_type, sort_order)
select c.user_id, c.user_id, c.id, item.title, item.item_type, item.sort_order
from public.categories c
cross join (values
  ('Massage', 'boolean', 0),
  ('Stand-up Comedy', 'checklist', 1),
  ('Date Ideas', 'checklist', 2)
) as item(title, item_type, sort_order)
where c.is_shared and c.name = 'Together'
  and not exists (select 1 from public.journal_items i where i.category_id = c.id and i.title = item.title and i.parent_id is null);

insert into public.journal_items (user_id, created_by, category_id, parent_id, title, item_type, sort_order)
select parent.user_id, parent.created_by, parent.category_id, parent.id, child.title, 'boolean', child.sort_order
from public.journal_items parent
join public.categories c on c.id = parent.category_id
cross join (values ('Cafe hopping', 0), ('Sunset drive', 1)) as child(title, sort_order)
where c.is_shared and parent.title = 'Date Ideas'
  and not exists (select 1 from public.journal_items i where i.parent_id = parent.id and i.title = child.title);
