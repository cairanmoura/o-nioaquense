# O Nioaquense

Portal de notícias hiperlocal de **Nioaque (MS)**, com cobertura do Sul de Mato Grosso do Sul e do Brasil.

- **Site:** https://onioaquense.com
- **Stack:** Astro 5 (SSR) · Cloudflare Workers · Tailwind CSS v4 · React (ilhas) · Supabase

---

## Etapa 1 — Fundação (status: concluída)

| # | Entrega | Onde está |
|---|---------|-----------|
| 1 | Projeto Astro SSR + `@astrojs/cloudflare` + Tailwind + React + clientes Supabase | `astro.config.mjs`, `package.json`, `src/lib/supabase/*` |
| 2 | Tokens de cor e fontes (hoje: design system papel/verde-mata, Bitter + Chivo; ver [Identidade visual](#identidade-visual)) | `src/styles/global.css` (bloco `@theme`) |
| 3 | Componente `<LogoNioaquense />` (hoje: logo oficial como imagem de `public/brand/`) | `src/components/LogoNioaquense.astro` |
| 4 | Banco PostgreSQL com RLS completo | `supabase/migrations/001_initial_schema.sql` |
| 5 | ~~Dados mock/seed~~ removidos: regra de zero dados fictícios (`CLAUDE.md`) | `src/lib/mock-data.ts` (só listas vazias), `supabase/seed_complete.sql` (só schema) |

---

## Etapa 2 — Layout principal, serviços, anúncios e Home (status: concluída)

| # | Entrega | Onde está |
|---|---------|-----------|
| 1 | `MainLayout` + `Header` (logo, editorias, "Mande sua Notícia", busca rápida) | `src/layouts/MainLayout.astro`, `src/components/Header.astro` |
| 2 | Barra fixa de utilidade pública (farmácia, clima Open-Meteo, ônibus, alerta) | `src/components/NioaqueServiceBar.astro`, `src/lib/weather.ts` |
| 3 | Monetização sem CLS (AdSense + anúncios locais + rota de clique) | `src/components/{GoogleAdSlot,LocalAdBanner,LocalDailyDeal}.astro`, `src/lib/ads.ts`, `src/pages/api/ads/click/[id].ts` |
| 4 | Home editorial (manchete, submanchetes, colunistas, Radar Oficial, MS, Brasil) | `src/pages/index.astro` + componentes auxiliares |
| 5 | Busca do portal | `src/pages/busca.astro` |

### Barra de utilidade pública

Fica fixa logo abaixo do cabeçalho e, no celular, desliza na horizontal.

- **Farmácia de plantão** — nome, botão *ligar* (`tel:`) e botão *WhatsApp*;
- **Clima em tempo real** — Open-Meteo (lat `-21.1353`, lon `-55.8300`), cache de 15 min na borda
  (`locals.runtime.caches`), com fallback offline; os códigos WMO viram rótulos e ícones;
- **Horários de ônibus** — atalho para o painel `#servicos`;
- **Alerta da cidade** — aparece no topo em **vermelho** (`urgent`) ou **amarelo** (`warning`)
  quando `public_utilities.alert_active = true`.

### Monetização (zero CLS)

Todo slot reserva a altura mínima **antes** do criativo carregar (`src/lib/ads.ts`):

| Slot | Altura reservada |
|------|------------------|
| `header_billboard` | 160px |
| `home_middle` | 220px |
| `article_inline` | 280px |
| `sidebar` | 260px |
| `daily_deal` | 340px |
| AdSense leaderboard / rectangle / horizontal | 120px / 280px / 140px |

Sem `PUBLIC_GOOGLE_ADSENSE_CLIENT` configurado, o `<GoogleAdSlot />` renderiza um placeholder
com a **mesma** altura — o layout não muda entre dev e produção.

**Contagem de clique:** o botão "Chamar no WhatsApp" nunca aponta direto para o anunciante.
Ele passa por `GET /api/ads/click/[id]`, que incrementa `clicks_count` (RPC
`increment_ad_clicks`) e só então redireciona (302) para o WhatsApp com a mensagem pré-preenchida.

### Google AdSense

```ini
PUBLIC_GOOGLE_ADSENSE_CLIENT="ca-pub-XXXXXXXXXXXXXXXX"
PUBLIC_ADSENSE_SLOT_DEFAULT="XXXXXXXXXX"
```

---

## Etapa 3 — Leitura, colunistas, editorias e "Mande sua Notícia" (status: concluída)

| # | Entrega | Onde está |
|---|---------|-----------|
| 1 | Página de leitura (`/noticia/[slug]`) com "Direto ao Ponto", áudio e SEO | `src/pages/noticia/[slug].astro`, `src/components/AudioPlayer.tsx` |
| 2 | Perfis dos colunistas (listagem + individual) | `src/pages/colunistas/{index,[slug]}.astro`, `src/components/ColumnistCard.astro` |
| 3 | Radar Oficial e rota dinâmica de editorias | `src/pages/radar-oficial.astro`, `src/pages/editoria/[scope].astro` |
| 4 | Canal "Mande sua Notícia" (formulário + endpoint) | `src/pages/mande-sua-noticia.astro`, `src/components/leitores/EnviarPistaForm.tsx`, `src/pages/api/leitores.ts` |

### Página de leitura

- **Cabecalho**: pílula da editoria, título serifado de alto impacto, subtítulo, autor com foto
  (link para o perfil), data e botões de compartilhamento rápido (WhatsApp, Telegram, X, Facebook);
- **"Direto ao Ponto"** em destaque no topo, listando os 3 tópicos do resumo;
- **"Ouvir a Notícia"** — `AudioPlayer` usa a **Web Speech API** (`speechSynthesis`, voz `pt-BR`)
  para ler título, resumo e corpo, com play/pause/parar, velocidade 1x e 1.5x e barra de progresso;
- **Corpo** com tipografia confortável, anúncio intercalado (altura reservada) eBOX de
  matérias relacionadas de Nioaque;
- **SEO completo**: canonical, Open Graph, Twitter Card e **Schema.org `NewsArticle`**
  (headline, datePublished, author, publisher) em JSON-LD.

### Colunistas

`/colunistas` lista todos os colunistas com foto, coluna e número de textos.
`/colunistas/[slug]` mostra foto, bio, redes sociais e o histórico completo de textos assinados.

### Editorias

`/editoria/[scope]` cobre Nioaque, MS, Brasil e Colunas com destaque + grade.
`/radar-oficial` é a editoria especial: Prefeitura, Câmara, Concursos e Diário Oficial,
cada assunto com uma linha de explicação em linguagem simples.

### Mande sua Notícia ("Boca no Trombone")

Formulário mobile-first em `/mande-sua-noticia`: nome (opcional), WhatsApp, bairro/região,
relato e até 5 fotos — **comprimidas em WebP no cliente antes de qualquer upload**. O endpoint
`POST /api/leitores` valida, sobe as fotos no bucket `pistas` e grava em `reader_submissions`
com status `pending`. A página também tem o botão direto para o WhatsApp da redação
(`PUBLIC_REDACAO_WHATSAPP`).

### Nota técnica: `client:load` nos botões

As ilhas que carregam **botões clicáveis** usam `client:load` (e não `client:visible`).
Com `client:visible`, a hidratação depende do `IntersectionObserver` disparar — em páginas
profundas ele pode não disparar e o botão fica sem evento. Como são controles que o morador
precisa acionar assim que vê, `client:load` é o directive correto.

---

## Etapa 4 — Autenticação, painel /admin e portal do colunista (status: concluída)

| # | Entrega | Onde está |
|---|---------|-----------|
| 1 | Login com Supabase Auth + middleware protegendo `/admin/*` | `src/pages/admin/login.astro`, `src/middleware.ts`, `src/lib/auth.ts` |
| 2 | Dashboard com as duas visões (Editor-Chefe x Colunista) | `src/pages/admin/index.astro` |
| 3 | Editor rápido de publicação em 3 passos (com compressão WebP no cliente) | `src/pages/admin/artigos/{novo,[id]}.astro`, `src/components/admin/QuickPublishWizard.tsx` |
| 4 | "Kit WhatsApp" com o texto pronto e cópia em 1 clique | dentro do `QuickPublishWizard.tsx` |
| 5 | Gestão de colunistas + fila de aprovação em 1 clique | `src/pages/admin/{colunistas,revisao}.astro` |

### Telas do painel

| Rota | Quem acessa | O que faz |
|------|-------------|-----------|
| `/admin/login` | público | login por e-mail/senha (Supabase Auth) |
| `/admin` | ambos | dashboard (visão diferente por papel) |
| `/admin/artigos/novo` | ambos | editor de 3 passos |
| `/admin/artigos/[id]` | autor ou admin | edição |
| `/admin/revisao` | só admin | fila de aprovação (aprovar/devolver em 1 clique) |
| `/admin/colunistas` | só admin | cadastro + chave "pode publicar direto" |
| `/admin/pistas` | só admin | "Boca no Trombone" (pistas do leitor) |
| `/admin/servicos` | só admin | farmácia de plantão, alertas e ônibus |
| `/admin/anuncios` | só admin | anúncios locais (ativar/pausar) |
| `/admin/perfil` | ambos | foto, bio e nome da coluna |

### Trava de publicação (`can_publish_directly`)

A regra é aplicada em **quatro** camadas — o client nunca decide:

1. **UI** — o botão vira "Enviar para revisao" e aparece o aviso de "Revisão obrigatória";
2. **API** — `resolveStatus()` rebaixa `published` para `pending_review` e devolve `coerced: true`;
3. **RLS** — a policy de `articles` impede `published` para quem não tem a flag;
4. **Trigger** — `enforce_article_publish_rules` barra a transição para `published`.

### Editor de 3 passos

1. **Capa e título** — upload de imagem **comprimida para WebP no cliente** (canvas, máx. 1600px, qualidade 0.82) antes de qualquer upload; título, subtítulo, editoria, categoria e a marca de "Urgente";
2. **Resumo e texto** — os 3 tópicos do "Direto ao Ponto" e um editor limpo com barra de formatação (negrito, itálico, H2, lista, link) e prévia;
3. **Revisão e publicação** — resumo final, aviso da trava de publicação e o slug gerado pelo servidor.

### Kit WhatsApp

Após publicar, a tela mostra uma caixa pronta com o texto formatado (título em negrito, os 3 pontos
do resumo e o link) e o botão **"Copiar para grupos de WhatsApp"** (Clipboard API com fallback
para navegadores sem permissão). O link usa o slug **gravado pelo servidor**, então sempre abre
a matéria certa.

### Modo demonstração (desativado na prática)

O código do modo demonstração ainda existe (`src/lib/demo-store.ts`, `src/lib/mock-data.ts`,
`src/pages/api/demo/`), mas os perfis e dados de exemplo foram removidos pela regra de zero
dados fictícios. Sem Supabase, o painel não tem com quem entrar e o portal mostra estados
vazios. Com Supabase configurado (produção), o modo nunca é usado. Para desenvolver o painel,
conecte um projeto Supabase (ver [Conectando o Supabase](#conectando-o-supabase)).

### Storage das imagens

`supabase/migrations/002_admin_storage.sql` cria os buckets `covers` e `avatars` (públicos,
só WebP/JPEG/PNG) com politicas de escrita restritas a quem está autenticado, além das views
`review_queue` e `admin_overview`.

---

## Etapa 5 — Gestão comercial, utilidade pública, SEO e produção (status: concluída)

| # | Entrega | Onde está |
|---|---------|-----------|
| 1 | Tela rápida de utilidade pública (farmácia da semana, alerta, ônibus) | `src/pages/admin/utilidade-publica.astro` |
| 2 | Gestão de publicidade local + relatório de cliques | `src/pages/admin/anuncios.astro` |
| 3 | Caixa de entrada "Boca no Trombone" + transformar em rascunho | `src/pages/admin/leitores.astro` |
| 4 | Sitemap de notícias, robots.txt e PWA (manifest + service worker) | `src/pages/sitemap-news.xml.ts`, `src/pages/sitemap.xml.ts`, `src/pages/robots.txt.ts`, `public/manifest.json`, `public/sw.js` |
| 5 | Configuração de produção na Cloudflare + cache de borda | `wrangler.toml`, `public/_headers`, `src/lib/cache.ts` |

### Utilidade pública (`/admin/utilidade-publica`)

Uma tela, três blocos, feito para o dedo grande e a pressa da rua:

- **Alerta urgente** — liga/desliga, texto e nível (informativo/atenção/urgente). O alerta
  aparece no topo do site e na barra fixa, em verde, amarelo ou vermelho;
- **Farmácia de plantão da semana** — uma linha por dia (nome + telefone), salva de uma vez
  via upsert por `duty_date`;
- **Horários de ônibus intermunicipais** — tabela estruturada (linha, destino, horários,
  frequência), com cadastro, edição e remoção.

### Gestão comercial (`/admin/anuncios`)

Cadastro de **banners** e **"Ofertas do Dia em Nioaque"** com nome do comércio, foto/arte,
posição no site, WhatsApp do lojista, condição e período de veiculação.

O **relatório de cliques** mostra o total de cliques, quantos anúncios estão no ar, quantos são
ofertas do dia e o ranking dos 5 mais clicados — o número para apresentar ao comerciante.

#### Posições no site

| Slot | Onde aparece |
|------|--------------|
| `header_billboard` | Topo do portal, em todas as páginas públicas |
| `home_middle` | Meio da home |
| `daily_deal` | Bloco "Destaque do Comércio" (com selo e preço) |
| `sidebar` | Barra lateral da home e das matérias |
| `article_inline` | Dentro do corpo da matéria, acima do espaço do AdSense |

#### Regras de veiculação

- **Só aparece o que está no ar**: o anúncio precisa estar `active` **e** dentro do período
  (`starts_at` / `ends_at`). Um anúncio vencido continua cadastrado — com os cliques já contados —
  mas some do portal (o painel mostra a situação "Encerrado").
- **O mais recente vence o slot**: se dois anúncios disputam a mesma posição, entra no ar o
  cadastrado por último. Assim, o anúncio que o Editor-Chefe acabou de registrar aparece de
  imediato, em vez de ficar escondido atrás de um cadastro antigo.
- **Preço e condição aparecem para o leitor** nos banners e no Destaque do Comércio.
- **Todo clique é rastreado**: imagem, título e botão "Chamar no WhatsApp" passam por
  `/api/ads/click/[id]`, que incrementa `clicks_count` e só então redireciona para o WhatsApp
  do lojista (com a mensagem já formatada).

### Boca no Trombone (`/admin/leitores`)

Caixa de entrada com as fotos e os relatos enviados pelos moradores, resposta direta por
WhatsApp e o botão **"Transformar em Rascunho de Matéria"** — que cria o rascunho (nunca
publicado direto), marca a pista como `converted_to_article` e deixa o rascunho visível em
"Meus rascunhos", no dashboard do Editor-Chefe.

### Blocos de serviço da home

| Bloco | Origem |
|-------|--------|
| **Clima em tempo real** | Open-Meteo (lat `-21.1353`, lon `-55.8300`) — agora, mín/máx, sensação, vento, umidade, chance de chuva, nascer/pôr do sol e previsão de 6 dias. Cache de 15 min na borda |
| **Farmácia de plantão** | `public_utilities` — escala do dia ou da semana, com ligação e WhatsApp |
| **Horários de ônibus** | tabela `bus_schedules` (estruturada, editável no painel) |
| **Alerta da cidade** | `public_utilities.alert_active` + nível (verde / amarelo / vermelho) |
| **Resultados das loterias** | `lottery_results` — Mega-Sena, Quina, Lotofácil, Lotomania e Duplasena |
| **Cotações** | `market_quotes` — dólar, euro, bitcoin e Ibovespa |
| **Mais lidas** | ordenação por `articles.views_count` |

### Conteúdo

Todo o conteúdo vem do banco, alimentado pela captação automática (fila do Cloudflare, ver
`src/worker.ts` e `src/lib/pipeline.ts`) e pela redação. Não há semente de conteúdo: a regra
de zero dados fictícios (`CLAUDE.md`) proíbe mocks, seeds inventados e exemplos falsos, mesmo
em desenvolvimento. Sem dado real, a página mostra um estado vazio honesto.

```bash
node scripts/parse-rss.mjs <arquivo.xml>   # inspeciona os itens de um feed RSS
```

### SEO e PWA

| Arquivo | O que é |
|---------|--------|
| `/sitemap-news.xml` | Sitemap de Notícias no padrão do Google (`news:news` com `publication`, `publication_date` W3C e `title`), limitado às últimas **48 horas** e 1000 URLs |
| `/sitemap.xml` | Sitemap geral com todas as matérias publicadas |
| `/robots.txt` | Bloqueia `/admin` e `/api`, declara os dois sitemaps e o bloco do `Googlebot-News` |
| `/manifest.json` | PWA instalável: nome, ícones 192/512 + maskable, atalhos (Capa, Radar, Serviços), cores da marca |
| `/sw.js` | Service worker: rede primeiro nas páginas, cache primeiro nos estáticos, página offline |
| `/offline.html` | Página de fallback sem conexão, com a bandeira |

Os ícones PNG são gerados do logo SVG com `node scripts/generate-icons.mjs`.

### Cache de borda (picos de tráfego)

`src/lib/cache.ts` define a política por tipo de página, aplicada no middleware:

| Página | `s-maxage` | `stale-while-revalidate` |
|--------|-----------|---------------------------|
| Home | 60s | 300s |
| Matéria | 300s | 3600s |
| Editorias / busca | 120s | 600s |
| Sitemaps / robots | 900s | 3600s |
| `/admin/*` e `/api/*` | — | `private, no-store` |

As páginas HTML ainda são gravadas no `caches.default` do Cloudflare, então um pico de tráfego
não chega ao Supabase. Quem está autenticado **nunca** é servido do cache.

Os arquivos estáticos têm regras próprias em `public/_headers` (`/_astro/*` com `immutable` por
1 ano, `/sw.js` com `no-cache`).

### Deploy

```bash
npm run build
npx wrangler deploy                    # bloco [vars] do wrangler.toml
npx wrangler deploy --env production   # bloco [env.production.vars]
```

Variáveis secretas: `npx wrangler secret put PUBLIC_SUPABASE_URL` (idem para as outras).
As variáveis públicas ficam em `wrangler.toml` → `[vars]`. A tabela que mostra quais são lidas
em runtime (não exigem rebuild) e quais são fixadas no build está na seção
[Deploy (Cloudflare)](#deploy-cloudflare).

---


## Rodando localmente

```bash
npm install
cp .env.example .env      # preencha com as chaves do Supabase; sem elas o site sobe vazio
npm run dev               # http://localhost:4321
```

As chaves das IAs e das APIs externas (`GEMINI_API_KEY`, `CGU_API_KEY`, `YOUTUBE_API_KEY` etc.)
ficam em `.dev.vars` no ambiente local e em `wrangler secret put` em produção.

Comandos úteis:

```bash
npm run check             # astro check (TypeScript + templates)
npm run build             # check + build do Worker
npm run preview           # build + wrangler dev (simula o Cloudflare)
npm run deploy            # build + wrangler deploy
```

---

## Conectando o Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Copie `.env.example` para `.env` e preencha:

   ```ini
   PUBLIC_SUPABASE_URL="https://xxxx.supabase.co"
   PUBLIC_SUPABASE_ANON_KEY="eyJ..."
   SUPABASE_SERVICE_ROLE_KEY="eyJ..."   # somente servidor
   ```

3. Aplique o schema:

   ```bash
   supabase link --project-ref <seu-ref>
   supabase db push            # aplica supabase/migrations/*.sql
   ```

   Alternativa: colar `supabase/seed_complete.sql` (schema completo, sem dados) no SQL Editor.

   > Atenção: há duas migrações com o mesmo número (`002_admin_storage.sql` e
   > `002_news_sources.sql`). A CLI do Supabase usa o prefixo como versão; antes de rodar
   > `db push` num projeto novo, confira como elas foram aplicadas no projeto de produção.

4. Promova o primeiro admin (as demais contas nascem como `columnist`):

   ```sql
   update public.profiles
      set role = 'admin', can_publish_directly = true
    where id = (select id from auth.users where email = 'voce@email.com');
   ```

> **Sem chaves do Supabase o portal sobe, mas vazio**: `src/lib/content.ts` cai para
> `src/lib/mock-data.ts`, que só tem listas vazias (zero dados fictícios).
>
> **Cadastro aberto:** `supabase/config.toml` tem `enable_signup = true`, e o trigger de novo
> usuário cria um perfil `columnist` ativo. Confira no painel do Supabase
> (Authentication → Sign In / Providers) se o cadastro público está desligado em produção;
> se estiver ligado, qualquer pessoa com a chave anônima pode criar uma conta de colunista.

---

## Estrutura

Visão resumida (só as peças principais; a lista completa está no próprio `src/`):

```
src/
├─ worker.ts                   # entrada do Worker: fetch (Astro) + scheduled (cron) + queue (consumidores)
├─ middleware.ts               # sessao + protecao do /admin e das APIs + cache de borda
├─ components/
│  ├─ LogoNioaquense.astro     # logo oficial como imagem de public/brand/ (prop tone)
│  ├─ Header.astro / Footer.astro
│  ├─ ArticleCard.astro        # variantes: lead | standard | compact | column
│  ├─ AgroBand.astro           # Cotacao Agro de Nioaque (faixa D1)
│  ├─ LotteryResults.astro     # Loterias
│  ├─ RadarOficialBlock.astro  # Radar Oficial (colunata B2)
│  ├─ GoogleAdSlot.astro / LocalAdBanner.astro / AdStrip.astro  # anuncios com altura reservada
│  ├─ transparencia/           # PrefeituraView, CamaraView, graficos e exportacao PNG/PDF
│  └─ admin/ · islands/ · leitores/   # ilhas React do painel e dos formularios
├─ layouts/MainLayout.astro    # inclui o script do tema escuro no <head>
├─ lib/
│  ├─ content.ts               # camada de leitura do portal (Supabase)
│  ├─ pipeline.ts              # captacao: varredura -> fonte -> materia (fila)
│  ├─ ai-router.ts / ai.ts     # roteador multi-provedor de IA com fallback
│  ├─ extractor.ts / rss.ts / scraper.ts / clean-content.ts
│  ├─ transparencia*.ts / prefeitura.ts / folha*.ts / receitas.ts / externas.ts
│  ├─ camara-*.ts              # sessoes, dados abertos e producao dos vereadores
│  ├─ lotteries.ts / quotes.ts / weather.ts / clima*.ts
│  ├─ auth.ts / admin.ts       # sessao + RBAC (admin | columnist) e mutacoes do painel
│  ├─ mock-data.ts / demo-store.ts   # restos do modo demonstracao (listas vazias)
│  └─ supabase/{server,client}.ts
├─ data/autoridades.json       # autoridades de Nioaque (poderes, fotos, slugs)
├─ pages/
│  ├─ index.astro · materias.astro · busca.astro · noticia/[slug].astro
│  ├─ editoria/[scope].astro · radar-oficial.astro · mande-sua-noticia.astro
│  ├─ transparencia.astro · autoridades.astro · autoridades/[slug].astro · camara/sessoes/
│  ├─ clima.astro · utilidade.astro · colunistas/ · colunas/ · coluna/[id].astro
│  ├─ anuncie.astro · expediente.astro · politica-editorial.astro · privacidade.astro · termos.astro
│  ├─ sitemap.xml.ts · sitemap-news.xml.ts · robots.txt.ts · img.ts (capas na borda)
│  ├─ admin/                   # painel: curadoria, fontes, materias, revisao, comentarios,
│  │                           # leitores, anuncios, utilidade publica, transparencia, colunas
│  └─ api/                     # admin/, ai/, auth/, cron/, ads/, comentarios, leitores, debug/, demo/
└─ styles/global.css           # tokens Tailwind v4 (@theme), fontes e tema escuro

supabase/
├─ migrations/001…023_*.sql    # schema, RLS, triggers e storage (ha dois arquivos 002_*)
├─ seed_complete.sql           # schema completo em arquivo unico (sem dados)
└─ config.toml

design-system/project/         # sistema de design oficial (Claude Design): fonte de verdade
docs/                          # documentos internos (vereadores, backlog dos perfis)
```

---

## Identidade visual

A fonte de verdade é o sistema de design em `design-system/project/` (leia o `README.md` de lá
antes de qualquer trabalho visual). O `DESIGN.md` resume o sistema e registra como ele foi
aplicado no código. Resumo:

| Token | Valor | No código | Uso |
|-------|-------|-----------|-----|
| `papel` | `#F7F5F0` | `editorial` | fundo do portal |
| `branco` | `#FFFFFF` | `branco` / `nioaque-white` | cards, com borda `pedra` `#E5E0D5` |
| `tinta` | `#1B1F1C` | `ink` | texto principal |
| `verde-mata` | `#0D4722` | `verde-mata` | verde da logo: header, Boca no Trombone |
| `verde-institucional` | `#166A34` | `nioaque-green` | pílula ativa, Plantão, Loterias, dezenas |
| `vermelho` | `#D92323` | `nioaque-red` | ação, bolinhas, filetes |
| `vermelho-texto` | `#B01E1E` | `nioaque-red-dark` | texto vermelho pequeno sobre claro |
| `mercado-fundo` / `ocre` | `#0F291E` / `#D97706` | `mercado` / `ocre` | faixa Cotação Agro |

Tipografia: **Bitter** 800/700 (manchetes e títulos) + **Chivo** 400–700 (interface, resumos,
dados), auto-hospedadas via `@fontsource`. Sem sombras; cantos de 4 px. Tema escuro com
`data-theme="dark"` (botão no header).

### Logo

A logo oficial é sempre uma imagem de `public/brand/`, nunca redesenhada nem redigitada:

- `logo-branca` sobre verde-mata (header), `logo-verde` ou `logo-preta` sobre papel/branco,
  `logo-vermelha` só em destaque;
- cavaleiro isolado em `public/brand/cavaleiro-*.svg` (marca d'água do Radar Oficial, ícones);
- PNGs em vários tamanhos em `O Nioaquense - ID Visual Oficial/PNG/`.

```astro
<LogoNioaquense tone="branca" />
```

---

## Modelo de dados (RLS)

`supabase/migrations/001_initial_schema.sql` cria 5 tabelas, 6 enums, RLS em todas,
triggers, índices, RPCs e uma view de apoio.

| Tabela | Quem lê | Quem escreve |
|--------|---------|--------------|
| `profiles` | público (colunistas ativos), o próprio usuário, admin | o próprio usuário (sem alterar `role`/`can_publish_directly`), admin |
| `articles` | público (apenas `published`), o autor, admin | autor (status `draft`/`pending_review`), admin |
| `public_utilities` | público | admin |
| `local_ads` | público (anúncios ativos na janela) | admin |
| `reader_submissions` | admin | qualquer leitor (anônimo, status inicial `pending`) |

**Regra de ouro (AGENTS.md #3):** um colunista sem `can_publish_directly = true`
nunca consegue publicar. Isso é garantido em três camadas:

1. **RLS** — a policy de `articles` impede `status = 'published'` para quem não tem a flag;
2. **Trigger** `enforce_article_publish_rules` — barra a transição para `published` e zera `published_at` ao voltar para rascunho;
3. **Trigger** `guard_profile_privileges` — impede que um usuário altere o próprio `role`/`can_publish_directly`.

Funções auxiliares (`SECURITY DEFINER`, sem recursão de RLS):
`current_user_role()`, `is_admin()`, `is_staff()`, `current_user_publish_flag()`,
`current_user_may_publish()`, `slugify()`.

RPCs: `increment_article_views(uuid)` e `increment_ad_clicks(uuid)`.

---

## Deploy (Cloudflare)

```bash
npm run build
npx wrangler deploy
```

Variáveis: configure-as no Cloudflare (`wrangler secret put PUBLIC_SUPABASE_URL` etc.) ou em
`.dev.vars` para o ambiente local.

| Variável | Quando é lida | Observação |
|----------|---------------|------------|
| `PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY` | runtime (binding) | `readEnv()` prioriza o binding do Worker e cai para o valor do build |
| `SUPABASE_SERVICE_ROLE_KEY` | runtime (secret) | só no servidor; nunca no bundle do navegador |
| `PUBLIC_REDACAO_WHATSAPP` | runtime (binding) | WhatsApp do botão "Chamar a redação" — trocar no Cloudflare **não exige rebuild** |
| `PUBLIC_GOOGLE_ADSENSE_CLIENT` / `PUBLIC_ADSENSE_SLOT_DEFAULT` | build | vão para o bundle do navegador; mudar exige `npm run build` |
| `PUBLIC_SITE_URL` | build | URL canônica (canonical, sitemaps e OG). Em produção: `https://onioaquense.com` |

> O `astro.config.mjs` usa `session: { driver: 'memory' }` para não exigir um binding KV
> do Cloudflare. Se for usar `Astro.session`, troque para o driver KV do adaptador.

---

## Depois da Etapa 5 (outubro e novembro de 2026)

Entregas principais registradas no histórico do git:

- **Captação automática de notícias:**
  - Cloudflare Queues (varredura → fonte → matéria), cron a cada 10 min, Nioaque a cada ~30 min;
  - extrator Readability/Jina e roteador multi-provedor de IA (Google, NVIDIA, Groq, Mistral,
    Cohere, OpenRouter, Workers AI);
  - classificação por local e editoria, detecção de duplicadas e capa automática por prioridade;
  - fila de mensagens mortas (DLQ) que registra a falha em cada fonte.
- **Sistema de design do Claude Design** aplicado (04/11/2026) e **tema escuro** com botão no header.
- **Transparência** (`/transparencia`):
  - Prefeitura e Câmara em abas;
  - primeiro escalão com salários e histórico mensal da folha;
  - diárias, receitas (SICONFI), Governo de MS, Governo Federal e IBGE;
  - exportação PNG/PDF;
  - atualização semanal por fila, com agenda em `/admin/transparencia`.
- **Câmara:**
  - sessões (YouTube + portal) em `/camara/sessoes`;
  - dados abertos da Instar;
  - produção por vereador;
  - perfis das autoridades em `/autoridades/[slug]`.
- **Outros módulos:**
  - `/clima` (previsão de 48 h e 10 dias, histórico);
  - loterias automáticas;
  - Cotação Agro de Nioaque;
  - comentários com moderação;
  - colunas do X;
  - `/materias` com busca e paginação.
- **SEO e monetização:**
  - capas redimensionadas na borda (`/img`);
  - fontes auto-hospedadas e JSON-LD da organização;
  - Google AdSense com `ads.txt` e aviso de cookies (LGPD).

## Próximas etapas

- [ ] Migrar as imagens do Storage do Supabase para o **Cloudflare R2** + CDN
- [ ] Painel de relatórios do anunciante (impressões + cliques por período)
- [ ] Notificação de matéria urgente (WhatsApp/Telegram da redação)
- [ ] Cache por editoria no Cloudflare KV e invalidação ao publicar
- [ ] SEO: News Sitemaps validados no Search Console; incluir `/autoridades/[slug]` no `sitemap.xml`
- [x] Modo escuro (`data-theme="dark"`)
- [ ] Ajuste fino da tipografia fluida
- [x] Paginação da lista de matérias (`/materias`); as editorias usam `/editoria/[scope]`
- [ ] Histórico de versões do texto no painel (quem alterou o quê)
- [ ] Perfis das autoridades: fases em `docs/BACKLOG_PERFIL_AUTORIDADES.md` (TSE 2024, custo de
      gabinete, assiduidade e votações, emendas)
- [ ] Encontrar a fonte oficial das leis municipais
- [ ] Remover os endpoints de diagnóstico públicos (`/api/debug/env` e `/api/debug/session`) e
      o restante da lista em `docs/LIMPEZA_PENDENTE.md`
