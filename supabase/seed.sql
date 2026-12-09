insert into public.tenants (id, name, slug, primary_color)
values (
  '11111111-1111-4111-8111-111111111111',
  'Axon Fit',
  'axon-fit',
  '#0f766e'
)
on conflict (id) do update
set name = excluded.name,
    slug = excluded.slug,
    primary_color = excluded.primary_color;
