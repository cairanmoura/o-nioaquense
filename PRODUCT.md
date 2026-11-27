# Product

<!-- impeccable:product-schema 1 -->

> **Provenance note:** first compiled by an automated pass from repository evidence, then
> revised on 27/11/2026 to match the shipped site (design system of 04/11/2026, zero-mock rule,
> automated news and transparency pipelines). Facts marked *(inferred)* should be confirmed by
> the product owner. Visual decisions live in `design-system/project/` and `DESIGN.md`; house
> rules live in `AGENTS.md` and `CLAUDE.md`.

## Platform

web

## Users

- **Readers: residents of Nioaque (MS) and the surrounding region.** They are mostly on mobile
  phones (target: 360px–430px screens) and on cellular connections. They often need immediate
  practical information (weather, lottery results, market quotes, what the Prefeitura and the
  Câmara decided) as much as news. *(inferred from the mobile-first mandate and the
  public-utility features)*
- **The newsroom: one Editor-Chefe and a roster of columnists** *(role names from
  `src/lib/auth.ts` RBAC)*. They work from the `/admin` panel, curating automatically captured
  news, moderating comments and reader tips, and publishing under time pressure. The panel must
  work on a phone.
- **Local merchants** *(inferred)*: advertisers who buy banner slots and "Ofertas do Dia",
  reached through WhatsApp click tracking.

## Product Purpose

O Nioaquense is a hyperlocal news portal for Nioaque (MS), also covering Mato Grosso do Sul,
Brazil and the world. It gives a small town its own newsroom: local news, columns, a plain-language
public transparency section (Prefeitura and Câmara spending, payroll, sessions and legislative
output) and daily services (weather, lotteries, agro quotes). Every story is transparent about its
source. Success means three things: the resident checks it daily, columnists publish under
editorial control, and local advertising and AdSense pay for the operation.

## Positioning

The portal offers a genuinely local newsroom that a regional portal cannot copy:

- **Nioaque-first coverage.**
- **"Radar Oficial":** what the Prefeitura, the Câmara and the Diário Oficial decided, in plain
  language.
- **Transparência page:** explains the municipality's spending, payroll and the Câmara's work with
  data pulled from the official portals (Quality, Instar, SICONFI, Governo de MS, Portal da
  Transparência federal, IBGE).
- **Authority profiles:** one page per public official.
- **"Boca no Trombone":** a reader-submission channel that turns resident tips into vetted stories.

Editorial-commercial separation is a stated house rule, not a slogan.

## Operating Context

- **Language:** Brazilian Portuguese everywhere: UI, content, and dates (`pt-BR` formatting,
  timezone `America/Campo_Grande`).
- **Zero fictitious data (inviolable, `CLAUDE.md`):** no mocks, invented seeds, estimates or
  fake examples anywhere (site, database, API), not even for layout. When real data is missing,
  the page shows an honest empty state.
- **News pipeline:** a Cloudflare cron fires every 10 minutes and splits the work over Cloudflare
  Queues into small jobs: sweep → source → article.
  - Each article is extracted (Readability/Jina) and rewritten by a multi-provider AI router
    (Google, NVIDIA, Groq, Mistral, Cohere, OpenRouter, Workers AI).
  - It is classified by location and editoria, deduplicated, and either published or held for
    curation, depending on the source.
  - A dead-letter queue records failures per source.
- **Transparency pipeline:** a weekly round (Sundays plus one extra day, configurable in
  `/admin/transparencia`) refreshes the official data in steps through the same queue and caches
  it in `transparencia_cache`.
- **Newsroom workflow:** columnists without `can_publish_directly` submit to a review queue, and
  the Editor-Chefe approves or returns. Publishing is enforced in four layers (UI, API, RLS, DB
  trigger). A "Kit WhatsApp" formats each story for WhatsApp groups.
- **Monetization workflow:** the Editor-Chefe registers local ads with a flight period and a
  WhatsApp contact, and every reader click goes through a tracked redirect. AdSense runs with a
  publisher ID and a live `ads.txt`.
- **Distribution context:** readers arrive via Google News, WhatsApp links and direct/PWA installs.
  Traffic spikes are absorbed at the Cloudflare edge (`s-maxage` + `stale-while-revalidate`).
- **Deployment:** Cloudflare Workers (Astro 5 SSR, `@astrojs/cloudflare`) + Supabase (Postgres,
  Auth, Storage). Images are resized at the edge (`/img`).

## Capabilities and Constraints

**Confirmed capabilities:**

- **Home:** editorial home with lead and sub-leads, and the sections Plantão, Loterias, Cotação Agro
  de Nioaque, Radar Oficial and Boca no Trombone.
- **Articles:** reading page with the "Direto ao Ponto" summary, Web-Speech audio, comments
  (anti-spam, profanity filter, moderation) and full SEO (canonical, OG, NewsArticle JSON-LD).
- **Listings:** `/materias` with search, filters and pagination; editorial sections
  (`/editoria/[scope]`); columnist pages and an X/Twitter columns carousel.
- **Transparência** (`/transparencia`):
  - Prefeitura and Câmara in tabs;
  - first-tier payroll and monthly salary history;
  - diárias;
  - the vereadores' legislative output;
  - Câmara sessions (YouTube + portal);
  - PNG/PDF exports.
- **Authority profiles** (`/autoridades/[slug]`) and a public-utility directory (`/utilidade`).
- **Weather** (`/clima`): 48-hour and 10-day forecast plus history.
- **Lotteries and quotes:** lottery results refreshed hourly from an external API; dollar and agro
  quotes.
- **Admin panel** (Editor-Chefe × Colunista):
  - curation, sources and duplicates;
  - review queue and drafts;
  - comments and reader tips;
  - ads, public utilities, transparency schedule and columns.
- **Platform:** dark theme (`data-theme="dark"`, toggle in the header); news sitemap, robots and PWA;
  edge caching per page type.

**Hard constraints (house rules, from `AGENTS.md` and `CLAUDE.md`):**

1. **Zero fictitious data**: an honest empty state instead of any invented number, name, date or
   text.
2. **Zero CLS in ads**: every ad slot reserves its min-height before the creative loads.
3. **Mobile-first is real**: the public portal and `/admin` must be perfect on 360px–430px
   screens.
4. **RBAC is enforced server-side and via RLS**: the client never decides. Columnists without
   `can_publish_directly = true` can only save `draft` or `pending_review`.

**Technical constraints:**

- Astro 5 (`output: 'server'`) on `@astrojs/cloudflare`.
- React only as islands (admin panel, audio player, interactive forms).
- Tailwind CSS v4 (tokens in the `@theme` of `src/styles/global.css`).
- Supabase with RLS on every table.
- Cloudflare free-plan limits (CPU time and subrequests per invocation): this is why the work is
  split into queue jobs.

**Open roadmap items (not commitments):**

- images on Cloudflare R2;
- advertiser report panel (impressions + period);
- urgent-story notification (WhatsApp/Telegram);
- per-editoria KV cache with invalidation on publish;
- validated sitemaps in Search Console;
- text version history in the panel;
- authority-profile phases in `docs/BACKLOG_PERFIL_AUTORIDADES.md` (TSE 2024, cabinet cost,
  attendance and votes, amendments);
- a source for the municipal laws.

## Brand Commitments

- **Name:** "O Nioaquense" (onioaquense.com).
- **Identity:** the official design system in `design-system/project/` (imported from Claude
  Design on 04/11/2026) has these commitments:
  - **Look:** a newspaper look on warm paper (`#F7F5F0`).
  - **Colors:** `verde-mata` `#0D4722` and `vermelho` `#D92323` taken from the logo, with
    `verde-institucional` `#166A34` for interface.
  - **Typefaces:** Bitter (800/700) for headlines and Chivo for interface.
  - **Shape:** no shadows and 4 px corners.
- **Logo:** the logo is the official "O NIOAQUENSE" image with the Retirada da Laguna horseman
  monument.
  - It is always used as an image from `public/brand/`, via `<LogoNioaquense tone="...">`.
  - It is never redrawn or retyped.
- **Earlier identity, superseded:** the flag-based identity (green `#008026`, red `#E60000`,
  Newsreader / Plus Jakarta Sans, the Nexo/BHAZ references) predates the design system and is no
  longer binding.
- **Voice:** transparent, service-oriented and in plain language.
  - It clearly separates news, opinion and advertising.
  - Corrections are published with a clear notice, and sources are always identified.
  - AI tools may assist capture, rewriting and classification, but the editorial decision and
    the final check are human. *(from política editorial)*
- **House rule:** the newsroom and the commercial side are separated: "uma regra da casa, não
  uma sugestão".

## Evidence on Hand

- Full implementation in `src/`: the portal, the admin panel, the API routes, and the queue/cron
  handlers in `src/worker.ts`.
- Schema, RLS and triggers in `supabase/migrations/`; PWA, icons and brand files in `public/`.
- Real data only: the old demo mode and its mock-data module were removed on 27/11/2026; without
  Supabase the portal shows empty states and the panel refuses login.
- Editorial/legal pages already written: `/politica-editorial`, `/expediente`, `/privacidade`,
  `/termos`, `/anuncie`. The contact data on `/expediente` is the newsroom's real contact data.
- Reference documents: `docs/vereadores-nioaque.md` (the nine councilors' names and identifiers)
  and `docs/BACKLOG_PERFIL_AUTORIDADES.md`.
- **Absences that future work must not fabricate:** the repo holds no testimonials, audience
  metrics, advertiser names or revenue figures. The AdSense approval status is not recorded.

## Product Principles

1. **Nioaque first.** Local usefulness outranks volume. A resident should find the day's most
   important local fact, plus the services, in seconds, on a phone.
2. **Trust is the product.** The portal relies on real data with visible sources and dates,
   visible corrections, and a strict separation of news, opinion and advertising. Nothing
   publishes past editorial control, whoever the author is.
3. **Honest when data is missing.** An empty state beats a stale or invented number.
4. **Every pixel earns its keep on 360px.** Mobile-first is the test, not the fallback, and layout
   stability (zero CLS) is non-negotiable.
5. **The newsroom's tools serve the street.** Admin workflows are built for speed on a phone, and
   publishing feeds WhatsApp distribution, because that is where the town gathers.
6. **The operation pays for itself honestly.** Local advertising is tracked and transparent, and
   it is never allowed to blur into editorial content.

## Accessibility & Inclusion

- Content and interface language is Brazilian Portuguese at plain-language level; the Radar
  Oficial and the Transparência page explain official acts and spending for the general citizen.
- Contrast targets come from the design system: text at 4.5:1 minimum and graphic marks at 3:1,
  in both the light and dark themes. Focus is a solid 2 px ring.
- Every touch target is at least 44 px.
- Zero-CLS ad slots and reserved heights protect readers on slow connections. The offline page
  and PWA support intermittent connectivity.
- No formal WCAG conformance level is documented: it is an open decision.
