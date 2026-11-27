# Limpeza pendente (aguarda decisão)

Levantamento de 27/11/2026. Nada desta lista foi apagado: cada item espera a confirmação do
responsável pelo projeto. A busca por referências foi feita em `src/`, `scripts/`,
`package.json`, `README.md` e `docs/`.

## 1. Segurança (prioridade)

- **`src/pages/api/debug/env.ts`** e **`src/pages/api/debug/session.ts`** respondem a qualquer
  visitante em produção. O primeiro lista o nome de todas as chaves do Worker (sem os valores);
  o segundo devolve os 100 primeiros caracteres do cookie de quem acessa. O middleware não
  protege `/api/debug`. Sugestão: apagar os dois ou exigir `x-cron-secret`, como já faz
  `src/pages/api/debug/scrape.ts`.
- **Cadastro aberto no Supabase:** o trigger `handle_new_user` (migração 001) cria um perfil
  `columnist` ativo para cada novo usuário, e `supabase/config.toml` tem `enable_signup = true`.
  Se o cadastro público estiver ligado no projeto de produção, qualquer pessoa com a chave anônima
  pode criar uma conta e entrar no `/admin` como colunista (sem publicar). Conferir em
  Authentication → Sign In / Providers.

## 2. Restos do modo demonstração (código morto)

Os perfis e dados de exemplo já foram removidos (listas vazias), então o modo não funciona mais.
Para tirar o código:

- `src/lib/demo-store.ts`, `src/lib/mock-data.ts`, `src/pages/api/demo/asset/[id].ts`;
- os ramos de demonstração em `src/lib/auth.ts` (`DEMO_COOKIE`, `isDemo`), `src/lib/content.ts`
  (fallback `demoStore`), `src/lib/admin.ts`, `src/middleware.ts`, `src/layouts/AdminLayout.astro`,
  `src/pages/admin/perfil.astro`, `src/pages/api/admin/upload.ts:64`, `src/pages/api/leitores.ts:115`
  e nas rotas `src/pages/api/auth/*`.

Cuidado: `content.ts` usa o fallback também quando o Supabase não responde. Ao remover, trocar por
um retorno vazio explícito, para não quebrar a página.

## 3. Imagens de exemplo publicadas

- `public/covers/` tem 6 SVGs de exemplo sem uso no código: `avatar-cleide.svg`,
  `avatar-marcos.svg`, `avatar-rafael.svg`, `avatar-vinicius.svg`, `avatar-redacao.svg` e
  `submission-01.svg`. Mesmo sem link, estão acessíveis em `onioaquense.com/covers/…`, o que
  conflita com a regra de zero dados fictícios.
- `scripts/generate-placeholders.mjs` (e o script `npm run placeholders`) regera essas imagens com
  a paleta antiga da bandeira. Sugestão: apagar o script, o atalho do `package.json` e a pasta.

## 4. Scripts experimentais sem referência

- 14 arquivos `scripts/test-gn-*.cjs` e 2 `scripts/test-bing-*.cjs`: experiências de
  decodificação de links do Google News e do Bing News, já incorporadas em `src/lib/`.
  Candidatos a remoção.
- Utilitários manuais que podem ficar (rodam à mão, com `--apply` quando gravam no banco):
  `reclassify-transparencia.mjs`, `repair-articles.mts`, `update-article.mjs`,
  `check-articles.cjs`, `list-sources.cjs`, `check-encoding.mjs`, `check-quotes.mjs`,
  `fix-acentos.mjs`, `parse-rss.mjs`, `cleanup-content.sql`, `config-supabase.ps1`,
  `generate-icons.mjs`, `generate-pngs.mjs` e `gerar-artes-nioaquense.js`.

## 5. Banco de dados

- Duas migrações com o mesmo número: `supabase/migrations/002_admin_storage.sql` e
  `002_news_sources.sql`. A CLI do Supabase usa o prefixo como versão. Não renomear sem antes ver,
  no projeto de produção (`supabase_migrations.schema_migrations`), como elas foram registradas:
  renomear pode fazer o `db push` tentar reaplicar uma delas.
- SQL avulso na raiz de `supabase/`: `apply_007_a_009.sql` (cópia das migrações 007 a 009) e
  `fix_policies.sql` (patch idempotente de RLS). Provavelmente já aplicados; podem ir para
  `docs/` como histórico ou sair.

## 6. Arquivos locais não versionados

- `O Nioaquense - ID Visual Oficial/*.vectorcraft` (3 arquivos-fonte da logo e do cavaleiro):
  decidir se entram no git, já que os PNGs e SVGs derivados estão versionados.
- `.tmp/`, `build-log.txt` e `dev.log` agora estão no `.gitignore`. `supabase/.temp/` saiu do
  índice do git: os arquivos continuam no disco, só deixam de ser versionados.
