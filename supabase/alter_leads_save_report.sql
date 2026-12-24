-- Migration for databases created before the "email me this report" form.
-- Run once in the Supabase SQL editor BEFORE deploying that form: without it,
-- saving a report by email answers 503. Existing rows are not changed.

alter table public.leads drop constraint if exists leads_kind_check;
alter table public.leads
  add constraint leads_kind_check
    check (kind in ('meterline', 'price_drop', 'save_report'));
