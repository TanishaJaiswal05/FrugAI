-- FrugAI Day 5 schema. Run this once in the Supabase SQL editor (or
-- `psql "$DATABASE_URL" -f supabase/schema.sql`) before deploying.
--
-- Privacy boundary:
--   * public.reports holds ONLY the share id, the validated workload and a
--     timestamp. Never add email, name, company or message here.
--   * public.leads holds contact details and the workload used for follow-up.
--     A lead may reference a report id, but a report never references a lead.
--
-- Access model: Row Level Security is enabled on both tables with NO policies,
-- so the anon and authenticated Supabase roles cannot read or write either
-- table even if their keys leak. Only the server-side service role key used by
-- the API routes and `/report/[id]` can access them.

create table if not exists public.reports (
  id uuid primary key,
  
  workload jsonb not null,
  created_at timestamptz not null default now(),
  constraint reports_workload_is_object
    check (jsonb_typeof(workload) = 'object')
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('meterline', 'price_drop', 'save_report')),
  email text not null check (char_length(email) between 3 and 254),
  name text check (name is null or char_length(name) <= 100),
  company text check (company is null or char_length(company) <= 120),
  role text check (role is null or char_length(role) <= 100),
  monthly_llm_spend_band text check (
    monthly_llm_spend_band is null or monthly_llm_spend_band in (
      'under_100',
      '100_999',
      '1000_9999',
      '10000_plus',
      'not_sure'
    )
  ),
  message text check (message is null or char_length(message) <= 1000),
  workload jsonb not null,
  baseline_monthly_usd numeric(14, 4) not null check (baseline_monthly_usd >= 0),
  optimized_monthly_usd numeric(14, 4) not null check (optimized_monthly_usd >= 0),
  monthly_savings_usd numeric(14, 4) not null check (monthly_savings_usd >= 0),
  report_id uuid references public.reports(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint leads_workload_is_object
    check (jsonb_typeof(workload) = 'object')
);

create index if not exists leads_created_at_idx
  on public.leads (created_at desc);
create index if not exists leads_kind_created_at_idx
  on public.leads (kind, created_at desc);
create index if not exists leads_report_id_idx
  on public.leads (report_id);
create index if not exists reports_created_at_idx
  on public.reports (created_at desc);

alter table public.reports enable row level security;
alter table public.leads enable row level security;

-- Lock out the public API roles explicitly. The service role bypasses RLS
-- and is granted only the operations the application performs.
revoke all on table public.reports from anon, authenticated;
revoke all on table public.leads from anon, authenticated;

grant select, insert on table public.reports to service_role;
grant insert on table public.leads to service_role;

comment on table public.reports is
  'Public share payloads: validated workload only, no contact data. Read server-side by /report/[id] with the service role.';
comment on table public.leads is
  'Meterline and price-drop lead details. Server-only; never expose through a public endpoint.';
