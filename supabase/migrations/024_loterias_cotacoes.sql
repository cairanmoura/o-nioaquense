-- =============================================================================
--  024: loterias e cotacoes no formato que o codigo usa
-- -----------------------------------------------------------------------------
--  1) lottery_results: em producao a tabela nasceu na 001 (game, draw_date,
--     numbers text[]) e o "create table if not exists" da 004 foi pulado. Por
--     isso a atualizacao automatica (modality, contest_number, contest_date,
--     prize_value) falhava em silencio e a tabela ficou vazia. Se ela ainda
--     estiver no formato antigo E vazia, e' recriada no formato da 004.
--  2) market_quotes.change_percent passa a aceitar null: variacao que a fonte
--     nao informa fica vazia (o site nao mostra a porcentagem), em vez de 0.
--
--  Idempotente: pode ser reaplicado sem erro.
-- =============================================================================

-- 1) Loterias ------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'lottery_results' and column_name = 'game'
  ) then
    if exists (select 1 from public.lottery_results) then
      raise exception 'lottery_results tem linhas no formato antigo (game/draw_date): migre os dados a mao antes da 024';
    end if;
    drop view if exists public.latest_lottery_results;
    drop table public.lottery_results;
  end if;
end $$;

create table if not exists public.lottery_results (
  id              uuid primary key default gen_random_uuid(),
  modality        text        not null,
  contest_number  text        not null,
  contest_date    date        not null,
  numbers         jsonb       not null default '[]'::jsonb,
  prize_value     text,
  created_at      timestamptz not null default now(),

  constraint lottery_results_numbers_is_array check (jsonb_typeof(numbers) = 'array'),
  unique (modality, contest_number, contest_date)
);

create index if not exists lottery_results_modality_date_idx
  on public.lottery_results (modality, contest_date desc);

alter table public.lottery_results enable row level security;

drop policy if exists "lottery_results_select_public" on public.lottery_results;
create policy "lottery_results_select_public"
  on public.lottery_results for select to anon, authenticated
  using (true);

drop policy if exists "lottery_results_admin_all" on public.lottery_results;
create policy "lottery_results_admin_all"
  on public.lottery_results for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.lottery_results to anon, authenticated;
grant insert, update, delete on public.lottery_results to authenticated;

create or replace view public.latest_lottery_results as
select distinct on (modality)
  id, modality, contest_number, contest_date, numbers, prize_value, created_at
from public.lottery_results
order by modality, contest_date desc, created_at desc;

grant select on public.latest_lottery_results to anon, authenticated;

-- 2) Cotacoes -------------------------------------------------------------------
alter table public.market_quotes alter column change_percent drop not null;
alter table public.market_quotes alter column change_percent drop default;

-- Recarrega o cache de esquema da API (PostgREST)
notify pgrst, 'reload schema';
