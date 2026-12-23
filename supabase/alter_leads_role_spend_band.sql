-- Migration for existing databases created before role and monthly LLM spend
-- band were added to the lead form. Fresh databases get these columns from
-- supabase/schema.sql.

alter table public.leads
  add column if not exists role text
    check (role is null or char_length(role) <= 100);

alter table public.leads
  add column if not exists monthly_llm_spend_band text
    check (
      monthly_llm_spend_band is null or monthly_llm_spend_band in (
        'under_100',
        '100_999',
        '1000_9999',
        '10000_plus',
        'not_sure'
      )
    );
