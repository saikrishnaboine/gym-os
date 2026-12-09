update public.tenants
set name = 'Axon Fit',
    slug = 'axon-fit',
    primary_color = '#0f766e'
where id = '11111111-1111-4111-8111-111111111111'
  and slug = 'apex-performance'
  and not exists (
    select 1
    from public.tenants existing
    where existing.slug = 'axon-fit'
      and existing.id <> '11111111-1111-4111-8111-111111111111'
  );

alter table public.tenants
  alter column primary_color set default '#0f766e';

create table public.portal_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  sender_role public.tenant_role not null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default timezone('utc', now())
);

create index portal_messages_tenant_thread_idx
  on public.portal_messages (tenant_id, user_id, created_at);

alter table public.portal_messages enable row level security;
alter table public.portal_messages force row level security;

create policy "portal_message_select_member_or_staff"
on public.portal_messages for select
to authenticated
using (
  (user_id = auth.uid() and public.is_tenant_member(tenant_id))
  or public.has_tenant_staff_role(tenant_id)
);

create policy "portal_message_insert_member_or_staff"
on public.portal_messages for insert
to authenticated
with check (
  (
    sender_role = 'member'
    and sender_user_id = auth.uid()
    and user_id = auth.uid()
    and public.is_tenant_member(tenant_id)
  )
  or (
    sender_role in ('owner', 'coach')
    and sender_user_id = auth.uid()
    and public.has_tenant_staff_role(tenant_id)
    and exists (
      select 1
      from public.tenant_memberships target_membership
      where target_membership.tenant_id = portal_messages.tenant_id
        and target_membership.user_id = portal_messages.user_id
        and target_membership.role = 'member'
    )
    and exists (
      select 1
      from public.tenant_memberships sender_membership
      where sender_membership.tenant_id = portal_messages.tenant_id
        and sender_membership.user_id = auth.uid()
        and sender_membership.role = portal_messages.sender_role
    )
  )
);

grant select, insert on public.portal_messages to authenticated;
