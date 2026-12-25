-- Chạy một lần trong Supabase > SQL Editor
create table public.admins (user_id uuid primary key references auth.users (id) on delete cascade);
alter table public.admins enable row level security;   -- không có policy: trình duyệt không đọc/sửa được

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table public.areas (
  owner uuid not null default auth.uid() references auth.users (id),
  id text not null,
  name text not null, style text, dir text, custom boolean not null default false, floors int,
  primary key (owner, id)
);

create table public.rooms (
  owner uuid not null default auth.uid() references auth.users (id),
  id text not null,
  code text not null, area_id text not null, note text default '', headcount int, deleted boolean not null default false, floor int,
  primary key (owner, id)
);

create table public.layout_blocks (
  owner uuid not null default auth.uid() references auth.users (id),
  id text not null,
  area_id text not null, kind text not null, room_id text, x int not null, y int not null, w int not null, h int not null, door text,
  primary key (owner, id)
);

create table public.tenants (
  owner uuid not null default auth.uid() references auth.users (id),
  id text not null,
  full_name text not null, phone text default '', note text default '', cccd_front text, cccd_back text, cccd_deleted boolean not null default false,
  primary key (owner, id)
);

create table public.stay_history (
  owner uuid not null default auth.uid() references auth.users (id),
  id text not null,
  tenant_id text not null, room_id text not null, room_code text not null, move_in date not null, move_out date,
  check (move_out is null or move_out >= move_in),
  foreign key (owner, tenant_id) references public.tenants (owner, id),
  foreign key (owner, room_id) references public.rooms (owner, id),
  primary key (owner, id)
);

create table public.electric_readings (
  owner uuid not null default auth.uid() references auth.users (id),
  id text not null,
  room_id text not null, room_code text not null, period text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  old_kwh numeric not null, new_kwh numeric not null check (new_kwh >= old_kwh), unit_price numeric not null, surcharge numeric not null default 0,
  total numeric not null, tenant_names jsonb not null default '[]', paid boolean not null default false,
  unique (owner, room_id, period),
  foreign key (owner, room_id) references public.rooms (owner, id),
  primary key (owner, id)
);

create table public.settings (owner uuid primary key default auth.uid() references auth.users (id), unit_price numeric not null default 3500);

-- RLS: chỉ Admin, và chỉ dữ liệu của chính mình
alter table public.areas enable row level security;
create policy admin_own on public.areas for all to authenticated
  using (owner = auth.uid() and public.is_admin()) with check (owner = auth.uid() and public.is_admin());
grant select, insert, update, delete on public.areas to authenticated;
revoke all on public.areas from anon;
alter table public.rooms enable row level security;
create policy admin_own on public.rooms for all to authenticated
  using (owner = auth.uid() and public.is_admin()) with check (owner = auth.uid() and public.is_admin());
grant select, insert, update, delete on public.rooms to authenticated;
revoke all on public.rooms from anon;
alter table public.layout_blocks enable row level security;
create policy admin_own on public.layout_blocks for all to authenticated
  using (owner = auth.uid() and public.is_admin()) with check (owner = auth.uid() and public.is_admin());
grant select, insert, update, delete on public.layout_blocks to authenticated;
revoke all on public.layout_blocks from anon;
alter table public.tenants enable row level security;
create policy admin_own on public.tenants for all to authenticated
  using (owner = auth.uid() and public.is_admin()) with check (owner = auth.uid() and public.is_admin());
grant select, insert, update, delete on public.tenants to authenticated;
revoke all on public.tenants from anon;
alter table public.stay_history enable row level security;
create policy admin_own on public.stay_history for all to authenticated
  using (owner = auth.uid() and public.is_admin()) with check (owner = auth.uid() and public.is_admin());
grant select, insert, update, delete on public.stay_history to authenticated;
revoke all on public.stay_history from anon;
alter table public.electric_readings enable row level security;
create policy admin_own on public.electric_readings for all to authenticated
  using (owner = auth.uid() and public.is_admin()) with check (owner = auth.uid() and public.is_admin());
grant select, insert, update, delete on public.electric_readings to authenticated;
revoke all on public.electric_readings from anon;
alter table public.settings enable row level security;
create policy admin_own on public.settings for all to authenticated
  using (owner = auth.uid() and public.is_admin()) with check (owner = auth.uid() and public.is_admin());
grant select, insert, update, delete on public.settings to authenticated;
revoke all on public.settings from anon;

-- ===== Tiền trọ theo phòng (dự án đã tạo trước đó: chỉ chạy đoạn này) =====
alter table public.rooms add column if not exists rent numeric, add column if not exists fees jsonb, add column if not exists rent_from text;
create table if not exists public.rent_bills (
  owner uuid not null default auth.uid() references auth.users (id),
  id text not null,
  room_id text not null, room_code text not null, period text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  rent numeric not null default 0, fees jsonb not null default '[]', paid boolean not null default false,
  unique (owner, room_id, period),
  foreign key (owner, room_id) references public.rooms (owner, id),
  primary key (owner, id)
);
alter table public.rent_bills enable row level security;
drop policy if exists admin_own on public.rent_bills;
create policy admin_own on public.rent_bills for all to authenticated
  using (owner = auth.uid() and public.is_admin()) with check (owner = auth.uid() and public.is_admin());
grant select, insert, update, delete on public.rent_bills to authenticated;
revoke all on public.rent_bills from anon;

-- Kho ảnh CCCD: riêng tư, mỗi Admin một thư mục
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cccd', 'cccd', false, 2097152, array['image/jpeg']);
create policy cccd_admin on storage.objects for all to authenticated
  using (bucket_id = 'cccd' and (storage.foldername(name))[1] = auth.uid()::text and public.is_admin())
  with check (bucket_id = 'cccd' and (storage.foldername(name))[1] = auth.uid()::text and public.is_admin());

-- Sau khi tạo user trong Authentication > Users, cấp quyền Admin (thay email):
-- insert into public.admins select id from auth.users where email = 'email-cua-ban@example.com';
