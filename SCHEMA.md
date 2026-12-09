-- 1. PROFILES TABLE (Extends Supabase Auth users)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  is_banned boolean not null default false,
  theme_config jsonb not null default '{
    "mode": "dark",
    "fontFamily": "Space Grotesk",
    "accentColor": "#10b981",
    "bgColor": "#09090b",
    "surfaceColor": "#18181b",
    "radius": "0.5rem"
  }'::jsonb,
  created_at timestamptz not null default now()
);

-- 2. TODOS TABLE
create table public.todos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  notes text,
  is_completed boolean not null default false,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. FEATURE FLAGS TABLE (For Admin Dashboard toggles)
create table public.feature_flags (
  key text primary key,
  description text,
  is_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.feature_flags (key, description, is_enabled) values
  ('custom_themes', 'Allow users to customize fonts and colors', true),
  ('public_signups', 'Allow new user registrations', true);

-- 4. AUTO-CREATE PROFILE ON SIGNUP TRIGGER
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 5. HELPER FUNCTION TO CHECK ADMIN ROLE SAFELY (Prevents RLS recursion)
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- 6. ENABLE ROW-LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.todos enable row level security;
alter table public.feature_flags enable row level security;

-- PROFILES POLICIES
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Admins can view all profiles"
  on public.profiles for select
  using (public.is_admin());

create policy "Users can update own theme_config"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Admins can update any profile"
  on public.profiles for update
  using (public.is_admin());

-- TODOS POLICIES (Strict user isolation + blocks banned users)
create policy "Users manage own todos"
  on public.todos for all
  using (
    auth.uid() = user_id 
    and exists (select 1 from public.profiles where id = auth.uid() and is_banned = false)
  )
  with check (
    auth.uid() = user_id 
    and exists (select 1 from public.profiles where id = auth.uid() and is_banned = false)
  );

-- FEATURE FLAGS POLICIES
create policy "Anyone logged in can read feature flags"
  on public.feature_flags for select
  using (auth.role() = 'authenticated');

create policy "Only admins can modify feature flags"
  on public.feature_flags for all
  using (public.is_admin());

-- 7. ENABLE REAL-TIME SYNC ON TODOS & PROFILES
alter publication supabase_realtime add table public.todos;
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.feature_flags;