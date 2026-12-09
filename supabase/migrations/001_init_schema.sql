create extension if not exists "pgcrypto";
create extension if not exists "vector";

create type public.tenant_role as enum ('owner', 'coach', 'member');
create type public.fitness_goal as enum (
  'hypertrophy',
  'fat_loss',
  'strength',
  'rehab',
  'endurance'
);

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  primary_color text not null default '#2563eb',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.tenant_role not null default 'member',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, user_id)
);

create table public.member_profiles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  fitness_goal public.fitness_goal,
  portal_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, user_id)
);

create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_profile_id uuid references public.member_profiles(id) on delete cascade,
  title text not null,
  schedule_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_profile_id uuid references public.member_profiles(id) on delete cascade,
  workout_plan_id uuid references public.workout_plans(id) on delete set null,
  performed_at timestamptz not null default timezone('utc', now()),
  log_json jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.member_memories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  embedding vector(1536),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index member_profiles_tenant_user_idx
  on public.member_profiles (tenant_id, user_id);
create index workout_plans_tenant_user_idx
  on public.workout_plans (tenant_id, user_id);
create index workout_logs_tenant_user_performed_idx
  on public.workout_logs (tenant_id, user_id, performed_at desc);
create index member_memories_tenant_user_idx
  on public.member_memories (tenant_id, user_id);
create index member_memories_embedding_cosine_idx
  on public.member_memories
  using hnsw (embedding vector_cosine_ops);

create or replace function public.is_tenant_member(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.tenant_memberships
    where tenant_id = target_tenant_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.has_tenant_staff_role(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.tenant_memberships
    where tenant_id = target_tenant_id
      and user_id = auth.uid()
      and role in ('owner', 'coach')
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create trigger tenants_set_updated_at
before update on public.tenants
for each row execute function public.set_updated_at();

create trigger tenant_memberships_set_updated_at
before update on public.tenant_memberships
for each row execute function public.set_updated_at();

create trigger member_profiles_set_updated_at
before update on public.member_profiles
for each row execute function public.set_updated_at();

create trigger workout_plans_set_updated_at
before update on public.workout_plans
for each row execute function public.set_updated_at();

create trigger member_memories_set_updated_at
before update on public.member_memories
for each row execute function public.set_updated_at();

alter table public.tenants enable row level security;
alter table public.tenants force row level security;

alter table public.tenant_memberships enable row level security;
alter table public.tenant_memberships force row level security;

alter table public.member_profiles enable row level security;
alter table public.member_profiles force row level security;

alter table public.workout_plans enable row level security;
alter table public.workout_plans force row level security;

alter table public.workout_logs enable row level security;
alter table public.workout_logs force row level security;

alter table public.member_memories enable row level security;
alter table public.member_memories force row level security;

create policy "tenant_select_members"
on public.tenants for select
to authenticated
using (public.is_tenant_member(id));

create policy "tenant_public_lookup"
on public.tenants for select
to anon
using (slug is not null);

create policy "tenant_insert_authenticated"
on public.tenants for insert
to authenticated
with check (auth.uid() is not null);

create policy "tenant_update_owner"
on public.tenants for update
to authenticated
using (
  exists (
    select 1 from public.tenant_memberships
    where tenant_id = tenants.id
      and user_id = auth.uid()
      and role = 'owner'
  )
)
with check (
  exists (
    select 1 from public.tenant_memberships
    where tenant_id = tenants.id
      and user_id = auth.uid()
      and role = 'owner'
  )
);

create policy "membership_select_own_or_staff"
on public.tenant_memberships for select
to authenticated
using (
  user_id = auth.uid()
  or public.has_tenant_staff_role(tenant_id)
);

create policy "membership_insert_initial_owner_or_staff"
on public.tenant_memberships for insert
to authenticated
with check (
  (
    user_id = auth.uid()
    and not exists (
      select 1
      from public.tenant_memberships existing
      where existing.tenant_id = tenant_memberships.tenant_id
    )
  )
  or public.has_tenant_staff_role(tenant_id)
);

create policy "membership_update_staff"
on public.tenant_memberships for update
to authenticated
using (public.has_tenant_staff_role(tenant_id))
with check (public.has_tenant_staff_role(tenant_id));

create policy "membership_delete_staff_or_self"
on public.tenant_memberships for delete
to authenticated
using (
  user_id = auth.uid()
  or public.has_tenant_staff_role(tenant_id)
);

create policy "member_profile_select_own_or_staff"
on public.member_profiles for select
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
);

create policy "member_profile_insert_own_or_staff"
on public.member_profiles for insert
to authenticated
with check (
  ((public.is_tenant_member(tenant_id) and user_id = auth.uid())
   or public.has_tenant_staff_role(tenant_id))
);

create policy "member_profile_update_own_or_staff"
on public.member_profiles for update
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
)
with check (
  ((public.is_tenant_member(tenant_id) and user_id = auth.uid())
   or public.has_tenant_staff_role(tenant_id))
);

create policy "member_profile_delete_own_or_staff"
on public.member_profiles for delete
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
);

create policy "workout_plan_select_own_or_staff"
on public.workout_plans for select
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
);

create policy "workout_plan_insert_own_or_staff"
on public.workout_plans for insert
to authenticated
with check (
  ((public.is_tenant_member(tenant_id) and user_id = auth.uid())
   or public.has_tenant_staff_role(tenant_id))
);

create policy "workout_plan_update_own_or_staff"
on public.workout_plans for update
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
)
with check (
  ((public.is_tenant_member(tenant_id) and user_id = auth.uid())
   or public.has_tenant_staff_role(tenant_id))
);

create policy "workout_plan_delete_own_or_staff"
on public.workout_plans for delete
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
);

create policy "workout_log_select_own_or_staff"
on public.workout_logs for select
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
);

create policy "workout_log_insert_own_or_staff"
on public.workout_logs for insert
to authenticated
with check (
  ((public.is_tenant_member(tenant_id) and user_id = auth.uid())
   or public.has_tenant_staff_role(tenant_id))
);

create policy "workout_log_update_own_or_staff"
on public.workout_logs for update
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
)
with check (
  ((public.is_tenant_member(tenant_id) and user_id = auth.uid())
   or public.has_tenant_staff_role(tenant_id))
);

create policy "workout_log_delete_own_or_staff"
on public.workout_logs for delete
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
);

create policy "member_memory_select_own_or_staff"
on public.member_memories for select
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
);

create policy "member_memory_insert_own_or_staff"
on public.member_memories for insert
to authenticated
with check (
  ((public.is_tenant_member(tenant_id) and user_id = auth.uid())
   or public.has_tenant_staff_role(tenant_id))
);

create policy "member_memory_update_own_or_staff"
on public.member_memories for update
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
)
with check (
  ((public.is_tenant_member(tenant_id) and user_id = auth.uid())
   or public.has_tenant_staff_role(tenant_id))
);

create policy "member_memory_delete_own_or_staff"
on public.member_memories for delete
to authenticated
using (
  (public.is_tenant_member(tenant_id) and user_id = auth.uid())
  or public.has_tenant_staff_role(tenant_id)
);

grant usage on schema public to anon, authenticated;
grant select on public.tenants to anon, authenticated;
grant insert, update on public.tenants to authenticated;
grant all on public.tenant_memberships to authenticated;
grant all on public.member_profiles to authenticated;
grant all on public.workout_plans to authenticated;
grant all on public.workout_logs to authenticated;
grant all on public.member_memories to authenticated;
grant execute on function public.is_tenant_member(uuid) to authenticated;
grant execute on function public.has_tenant_staff_role(uuid) to authenticated;
