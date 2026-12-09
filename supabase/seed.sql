insert into public.tenants (id, name, slug, primary_color)
values (
  '11111111-1111-4111-8111-111111111111',
  'Apex Performance Club',
  'apex-performance',
  '#2563eb'
)
on conflict (slug) do update
set name = excluded.name,
    primary_color = excluded.primary_color;
