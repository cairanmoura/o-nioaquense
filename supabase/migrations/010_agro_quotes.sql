-- Cotacoes da faixa Agro (home): uma linha por symbol (dolar, boi_gordo, soja) em
-- public.market_quotes, gravada pelo cron (src/lib/quotes.ts).
-- Sem valores iniciais: a versao anterior inseria numeros de "referencia" inventados,
-- o que viola a regra de zero dados ficticios (CLAUDE.md). Sem dado, a faixa mostra "--".
create unique index if not exists market_quotes_symbol_key on public.market_quotes (symbol);
