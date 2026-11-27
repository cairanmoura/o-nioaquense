---
name: O Nioaquense
description: Design system do portal de noticias hiperlocal de Nioaque (MS). Fonte de verdade em design-system/project/ (README.md, api/tokens.md, tokens.json).
colors:
  papel: "#f7f5f0"
  branco: "#ffffff"
  pedra: "#e5e0d5"
  pedra-escura: "#bdb6a3"
  foto-reserva: "#d9d5c8"
  tinta: "#1b1f1c"
  tinta-suave: "#4a4f4a"
  tinta-muda: "#5c615c"
  verde-mata: "#0d4722"
  verde-institucional: "#166a34"
  verde-texto-forte: "#e8f0ea"
  verde-texto-suave: "#cfe0d3"
  vermelho: "#d92323"
  vermelho-texto: "#b01e1e"
  vermelho-claro: "#fca5a5"
  mercado-fundo: "#0f291e"
  mercado-rotulo: "#d9d5c8"
  ocre: "#d97706"
typography:
  display:
    fontFamily: "Bitter, Georgia, 'Times New Roman', serif"
    fontWeight: 800
  body:
    fontFamily: "Chivo, 'Helvetica Neue', Arial, sans-serif"
    fontWeight: 400
rounded:
  card: "4px"
  small: "2px"
  pill: "999px"
---

# Design System: O Nioaquense

> **Fonte de verdade:** `design-system/project/` (importado do Claude Design em 04/11/2026).
> Leia `design-system/project/README.md` antes de qualquer trabalho visual e, por item,
> `api/tokens.md`, `components/<Nome>/README.md` e `assets/<Grupo>/README.md`. Este arquivo
> resume o sistema e registra **como ele foi aplicado no código**. Em caso de divergência,
> vale o design system e o `AGENTS.md`. Valor que não está lá é palpite: não invente.

## Visão geral

Visual de jornal: fundo de papel quente, serifa pesada nas manchetes e verde e vermelho tirados
da logo. Sem sombras: a separação vem de borda `pedra` e de filetes. Mobile-first real (360 a
430 px); o desktop só acrescenta.

## Cores

Os tokens vivem no `@theme` de `src/styles/global.css`. Alguns nomes do código são anteriores ao
design system; a tabela mostra a correspondência.

| Token do sistema | Valor | Classe/variável no código | Uso |
| --- | --- | --- | --- |
| `papel` | `#f7f5f0` | `--color-editorial` | Fundo da página |
| `branco` | `#ffffff` | `--color-branco`, `--color-nioaque-white` | Cards, sempre com borda `pedra` |
| `pedra` | `#e5e0d5` | `--color-line`, `--color-pedra` | Bordas e divisores |
| `pedra-escura` | `#bdb6a3` | `--color-line-strong`, `--color-pedra-escura` | Contorno de cápsulas e da faixa branca do filete |
| `tinta` | `#1b1f1c` | `--color-ink` | Texto principal |
| `tinta-suave` | `#4a4f4a` | `--color-ink-soft` | Linha-fina e resumos |
| `tinta-muda` | `#5c615c` | `--color-ink-muted` | Metadados (fonte, "há 4h") |
| `foto-reserva` | `#d9d5c8` | `--color-foto-reserva` | Reserva de imagem sem foto |
| `verde-mata` | `#0d4722` | `--color-verde-mata` | Verde da logo: header, Boca no Trombone, anel de foco |
| `verde-institucional` | `#166a34` | `--color-nioaque-green` | Pílula ativa, Plantão, Loterias, dezenas, filetes |
| `vermelho` | `#d92323` | `--color-nioaque-red` | Ação, bolinhas de chapéu, fio dos filetes |
| `vermelho-texto` | `#b01e1e` | `--color-nioaque-red-dark` | Texto vermelho pequeno sobre papel/branco |
| `vermelho-claro` | `#fca5a5` | `--color-nioaque-red-light` | Bolinha do título Plantão sobre verde |
| `mercado-fundo` | `#0f291e` | `--color-mercado` | Faixa Cotação Agro |
| `ocre` | `#d97706` | `--color-ocre` | Rótulo MERCADO, filete e ícones da faixa agro |

Regras:

- Verde e vermelho sempre acompanhados de palavra ou posição: a cor nunca é a única marca de um estado.
- Contraste mínimo de 4,5:1 para texto e 3:1 para marcas gráficas.
- Não use `vermelho` como texto pequeno sobre claro: use `vermelho-texto`.

## Tipografia

- **Bitter** (serif) em manchetes e títulos: 800 em manchetes e títulos de card, 700 em títulos de seção.
- **Chivo** (sans) em interface, resumos, dados e tags (400 a 700).
- As fontes são auto-hospedadas via `@fontsource/bitter` (400, 400 itálico, 500, 700, 800) e
  `@fontsource/chivo` (400, 400 itálico, 500, 600, 700), importadas no topo de `global.css`.
- Estilos nomeados (`manchete-web` 46/50, `manchete-mobile` 27/30, `titulo-card` 23/26,
  `titulo-secao` 30/34, `meta` 12/16, `chapeu` 11/14, `dezena` 12/12 etc.): valores completos em
  `design-system/project/api/tokens.md`.
- Números tabulares em horários, dezenas e valores.
- **Corpo da matéria (como está no código):** `.prose-editorial` em Bitter (`font-editorial`), peso
  500, 18 a 19 px, entrelinha 1,8 (`src/pages/noticia/[slug].astro`). O design system sugere Chivo
  18/1,65; a troca para Bitter foi uma decisão posterior ("fonte única nas matérias").

## Espaço e forma

- Espaçamentos `space-1` (4 px) a `space-7` (48 px); conteúdo com no máximo 1200 px.
- Margem lateral de 16 px no mobile e 24 px no desktop.
- Cantos de 4 px em cards, botões e pílulas (`--radius-card`); 2 px em miniaturas e dezenas.
- Sem sombras.
- Alvo tocável mínimo de 44 px.
- Barra de leitura de 4 px fixa no topo extremo.

## Marca

- Logo oficial sempre como imagem, via `<LogoNioaquense tone="...">`, com arquivos em `public/brand/`:
  - `logo-branca` sobre verde-mata (header);
  - `logo-verde` ou `logo-preta` sobre papel/branco;
  - `logo-vermelha` só em destaque.
- Nunca redesenhe nem redigite a logo com uma fonte.
- Cavaleiro isolado em `public/brand/cavaleiro-*.svg`: marca d'água a 9% no Radar Oficial e ícones PWA/favicon.
- PNGs em vários tamanhos em `O Nioaquense - ID Visual Oficial/PNG/`.
- Emoji só no clima do header. No resto, ícones de traço (1,6 a 2 px, pontas arredondadas).

## Elementos gráficos

- **A1 · Degraus:** filete sob as pílulas de editoria.
- **B2 · Colunata:** Radar Oficial (tags em cápsula, cavaleiro a 9%).
- **C1 · Megafone:** card Boca no Trombone em verde-mata, botão vermelho.
- **D1 · Filete cheio:** faixa Cotação Agro (`mercado-fundo` com filete de 4 px em ocre).
- Filete duplo verde e vermelho antes do rodapé.

## Componentes (implementação)

- **`ArticleCard.astro`:** variantes `lead`, `standard`, `compact` e `column`. A caixa "Direto ao
  Ponto" (`showSummary`) tem borda esquerda de 4 px em `verde-institucional`.
- **Seções especiais:** `RadarOficialBlock`, `MarketTicker`/`AgroBand` (Cotação Agro), `LotteryResults` (Loterias) e o bloco Plantão.
- **Anúncios (zero CLS):** todo slot reserva altura antes do criativo. Valores em `src/lib/ads.ts`:
  - locais: `header_billboard` 160 px, `home_middle` 220 px, `article_inline` 280 px, `sidebar` 260 px, `daily_deal` 340 px;
  - AdSense: `leaderboard` 120 px, `rectangle` 280 px, `horizontal` 140 px, `mobileBanner` 100 px.
- **Foco:** anel sólido de 2 px em `verde-mata` com deslocamento de 2 px (`:focus-visible`).

## Tema escuro (implementado)

- Ativado com `data-theme="dark"` na raiz (botão no header e script no `<head>` do `MainLayout`).
- Os tokens são redefinidos em `:root[data-theme='dark']` no fim de `global.css`:
  - papel `#0e1411`;
  - superfície `#17201a`;
  - pedra `#2a362f`;
  - tinta `#eceae3`.
- Não mudam: o header verde-mata, as barras Plantão e Loterias, a pílula ativa, o botão vermelho, o
  card Boca no Trombone e a faixa Cotação Agro.

## Conteúdo

- Português do Brasil, tom jornalístico direto.
- Manchetes em frase corrente (maiúscula só na primeira palavra e em nomes próprios).
- Horários relativos ("há 34 min").
- Nomes fixos de seção: Plantão, Loterias, Cotação Agro de Nioaque, Boca no Trombone ("Sua denúncia muda a cidade"), Radar Oficial.
- O box "Direto ao Ponto" é só da matéria aberta (ver divergência abaixo).
- Não usar "O que acontece em Nioaque" nem a data do dia no topo da Home.
- **Zero dados fictícios** (`CLAUDE.md`): sem dado real, mostrar estado vazio honesto.

## Divergências conhecidas entre sistema e código

- **"Direto ao Ponto" na Home:** a manchete mostra o box no desktop
  (`src/pages/index.astro`, `showSummary summaryClass="hidden lg:block"`), contra a regra
  "nunca na Home". Aguarda decisão de qual dos dois prevalece.
- **Corpo da matéria:** em Bitter 500/1,8 no código, contra Chivo 18/1,65 no sistema.
- **`--radius-pill`:** no código vale 4 px (tags retangulares); o sistema prevê cápsula de 999 px
  só no Radar Oficial.
