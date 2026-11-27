# Limpeza do repositório

Levantamento e limpeza de 27/11/2026. A primeira seção registra o que já saiu; a segunda, o que
ainda depende de uma conferência fora do código.

## Feito em 27/11/2026

- **Endpoints de diagnóstico públicos removidos:** `src/pages/api/debug/env.ts` (listava o nome
  das chaves do Worker) e `src/pages/api/debug/session.ts` (devolvia um trecho do cookie). Fica só
  `src/pages/api/debug/scrape.ts`, protegido por `x-cron-secret`.
- **Modo demonstração removido.**
  - Apagados: `src/lib/demo-store.ts`, `src/lib/mock-data.ts` e `src/pages/api/demo/asset/[id].ts`.
  - Os ramos de demonstração saíram de:
    - `auth.ts` (`DEMO_COOKIE`, `isDemo`), `content.ts`, `admin.ts` e `middleware.ts`;
    - `cache.ts`, `AdminLayout.astro` e as telas `admin/login.astro` e `admin/perfil.astro`;
    - as rotas `api/auth/*`, `api/admin/upload.ts`, `api/ads/click/[id].ts` e `api/leitores.ts`.
  - Sem Supabase:
    - o portal devolve listas vazias (a Home mostra só as notícias de agência por RSS);
    - o login avisa que o banco não está configurado;
    - as gravações do painel falham com erro claro.
- **Código sem uso:** `src/components/islands/EnviarPista.tsx` (o formulário em uso é
  `leitores/EnviarPistaForm.tsx`) e `scripts/fix-acentos.mjs`, que só corrigia o `mock-data.ts`.
- **Imagens de exemplo:** apagados os 6 SVGs de `public/covers/` (avatares fictícios e uma pista de
  exemplo), além de `scripts/generate-placeholders.mjs` e do atalho `npm run placeholders`.
- **Scripts experimentais:** apagados os 14 `scripts/test-gn-*.cjs` e os 2 `scripts/test-bing-*.cjs`.
- **SQL avulso:**
  - apagado `supabase/apply_007_a_009.sql`, cópia exata das migrações 007 a 009;
  - `supabase/fix_policies.sql` (patch idempotente de RLS) foi movido para
    `docs/sql-historico/fix_policies.sql`.
- **Arquivos-fonte da ID visual:** os 3 `.vectorcraft` de `O Nioaquense - ID Visual Oficial/`
  entraram no git, marcados como `binary` no `.gitattributes` para não sofrer conversão de quebra
  de linha.
- **Versionamento:** `supabase/.temp/`, `.tmp/`, `build-log.txt` e `dev.log` estão no `.gitignore`.

## Ainda pendente (conferir fora do código)

- **Cadastro aberto no Supabase:** o trigger `handle_new_user` (migração 001) cria um perfil
  `columnist` ativo para cada novo usuário, e `supabase/config.toml` tem `enable_signup = true`.
  - Se o cadastro público estiver ligado no projeto de produção, qualquer pessoa com a chave
    anônima pode criar uma conta e entrar no `/admin` como colunista (sem publicar).
  - Conferir em Authentication → Sign In / Providers.
- **Duas migrações com o mesmo número:** `supabase/migrations/002_admin_storage.sql` e
  `002_news_sources.sql`.
  - A CLI do Supabase usa o prefixo como versão.
  - Antes de renomear, ver no projeto de produção (`supabase_migrations.schema_migrations`) como
    elas foram registradas: renomear pode fazer o `db push` tentar reaplicar uma delas.
- **Resíduos sem efeito:** `public/sw.js` e `public/_headers` ainda têm regras de cache para
  `/covers/`. Não causam problema, mas podem sair na próxima mudança do service worker.

## Utilitários manuais que continuam

Rodam à mão, com `--apply` quando gravam no banco:

- `reclassify-transparencia.mjs`, `repair-articles.mts` e `update-article.mjs`;
- `check-articles.cjs`, `list-sources.cjs`, `check-encoding.mjs`, `check-quotes.mjs` e `parse-rss.mjs`;
- `cleanup-content.sql` e `config-supabase.ps1`;
- `generate-icons.mjs`, `generate-pngs.mjs` e `gerar-artes-nioaquense.js`.
