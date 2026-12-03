# Transparência nas redes: como publicar dados públicos

Diretrizes para postar no @onioaquense os dados de órgãos públicos que o site reúne em
`onioaquense.com/transparencia`. Versão 1, novembro de 2026. É uma proposta da redação:
revise antes de adotar e, em caso de denúncia ou acusação, consulte um advogado.

## 1. Regra de ouro

Só publicamos número que está na fonte oficial. Nada estimado, arredondado "de cabeça",
completado ou deduzido. Se o dado não sincronizou, está incompleto ou parece errado, o post
espera. Todo post responde a quatro perguntas: **quanto, de quê, de quando e segundo quem**.

## 2. Fontes e o que cada uma sustenta

| Dado | Fonte a citar |
| --- | --- |
| Despesas, fornecedores, diárias e folha da Prefeitura | Portal da Transparência da Prefeitura de Nioaque (Quality Sistemas) |
| Despesas, diárias, contratos e folha da Câmara | Portal da Transparência da Câmara de Nioaque (Quality Sistemas) |
| Receitas da Prefeitura | Tesouro Nacional (SICONFI), declarado pela Prefeitura |
| Repasses, emendas e programas federais | Portal da Transparência federal (CGU) e Transferegov |
| Repasses do Estado | Portal de dados abertos de MS (dados.ms.gov.br) |
| População e indicadores | IBGE |

Cite a fonte **na arte** e **na legenda**, com a data de atualização e o período dos dados.

## 3. Antes de publicar (checklist)

- [ ] Conferi o valor no portal oficial, e não só no nosso site.
- [ ] A arte mostra o período ("janeiro a outubro de 2026") e a data de atualização.
- [ ] Não há mês faltando na fonte. Se houver, o post diz qual e que o total está incompleto.
- [ ] Usei o termo certo: **empenhado** (valor reservado), **liquidado** (produto ou serviço
      recebido) ou **pago** (dinheiro que saiu). Um não substitui o outro.
- [ ] A comparação é entre períodos iguais (mesmos meses) e entre coisas do mesmo tipo.
- [ ] Percentual acompanha o valor em reais e a base ("12% do total pago, R$ ...").
- [ ] Valor por habitante cita a população usada e o ano do IBGE.
- [ ] Zero é "nenhum registro no portal no período", nunca "não gastou".
- [ ] Título e legenda descrevem o dado, sem adjetivo e sem insinuação.
- [ ] Segunda pessoa conferiu nomes e números (ou uma releitura no dia seguinte).

## 4. Linguagem

| Evite | Prefira |
| --- | --- |
| "Vereador torra dinheiro com diárias" | "Diárias da Câmara somam R$ [valor] de [período]" |
| "Prefeitura paga empresa suspeita" | "[Empresa] é o maior fornecedor pago no período" |
| "Salário absurdo" | "Remuneração bruta de [cargo] em [mês]: R$ [valor]" |
| "Gastou" (para valor empenhado) | "Reservou (empenhou)" |

Gastar dinheiro público não é irregularidade. Só usamos "irregular", "desvio", "fraude" ou
"superfaturamento" quando há decisão ou documento oficial que diga isso, citado no post.
Opinião vai em coluna assinada, nunca na arte de dados.

## 5. Pessoas e dados pessoais

- **Pode:** nome, cargo, remuneração, diárias e viagens de agentes públicos, ligados à função.
  A publicação nominal de remuneração de servidor foi admitida pelo STF (Tema 483), com base
  na Lei de Acesso à Informação (Lei 12.527/2011).
- **Nos posts**, destaque agentes políticos e cargos de chefia (prefeito, vice, secretários,
  vereadores). Servidor comum só entra nominalmente quando houver interesse jornalístico claro;
  caso contrário, mostre o dado por cargo ou secretaria.
- **Nunca:** CPF, endereço, telefone, conta bancária, descontos pessoais (pensão, consignado),
  dado de saúde, nome de criança ou de beneficiário de programa social.
- **Fornecedor pessoa física:** não publique o documento; avalie se o nome é necessário.
- **Foto:** só de agente público, em imagem oficial ou autorizada, usada para identificar.

## 6. Ouvir o outro lado e corrigir

- Post informativo (resumo do mês, receitas) não exige consulta prévia.
- Post que aponta problema, salto incomum ou cita pessoa ou empresa específica: peça posição
  antes, com prazo (sugestão: 48 horas) e publique a resposta, ou que não houve resposta.
- Direito de resposta segue a política editorial do site e a Lei 13.188/2015.
- Erro confirmado: corrija o post ou apague e republique, sempre com a palavra **Correção** e o
  que mudou. Nunca apague em silêncio.
- Comentários: responda com o link da fonte; oculte ofensas e dados pessoais.

## 7. Formatos

| Formato | Quando usar | Estrutura |
| --- | --- | --- |
| Imagem única | um número principal | pergunta, valor, período, fonte |
| Carrossel (até 20 lâminas) | ranking, comparação, explicação, um quadro por autoridade | capa com a pergunta; 1 ideia por lâmina; "o que significa"; fonte e link |
| Story | aviso de atualização ou enquete sobre o tema | um número e o adesivo de link |
| Reels (30 s) | alcançar público novo com um único dado | pergunta e valor já no primeiro quadro; fonte visível o tempo todo |

Os botões **"Salvar como imagem"** da página de Transparência já geram PNG de 1080 x 1440 com
fonte e data: resumo, receitas, secretarias, áreas, fornecedores, primeiro escalão e
autoridade (Prefeitura); resumo, vereadores e vereador individual (Câmara).

Os **carrosséis para Instagram** (1080 x 1350) saem em `/admin/redes-transparencia` ou, no PC,
com `npm run redes:transparencia`:

| Órgão | Pautas |
| --- | --- |
| Câmara | diárias de cada vereador (um quadro por pessoa); produtividade de cada vereador (proposições, leis, aprovadas e mês a mês); salários; quanto gastou (o “Pago mês a mês” usa a data do pagamento, da tabela do portal; sem ela a lâmina não sai); contratos, fornecedores e licitações |
| Prefeitura | quanto gastou; diárias (e salários, quando a folha tiver valores) do prefeito, vice e secretários; fornecedores e licitações; receitas |

A primeira lâmina de cada pauta serve como post de imagem única. As lâminas por autoridade só
existem a partir de 2025 (mandato atual). Folha com valor zerado ou negativo não entra na arte.
Reels de transparência ainda não tem modelo.

Visual: verde-mata no cabeçalho, logo oficial, números tabulares, cor sempre acompanhada de
palavra. Gráfico começa no zero. Não destaque em vermelho uma pessoa ou gasto como se fosse
culpa.

## 8. Calendário sugerido

| Frequência | Pauta |
| --- | --- |
| Semanal | um dado explicado ("O que é empenho?", "Quem mais recebeu no mês") |
| Mensal | resumo de despesas da Prefeitura e da Câmara; receitas do mês disponível |
| Mensal | diárias dos vereadores, todos no mesmo quadro e no mesmo período |
| Quando sair | emenda ou repasse novo, licitação relevante, contrato de grande valor |
| Anual | balanço do ano, comparado com o anterior |

Mostre **todos** os do mesmo grupo no mesmo quadro (todos os vereadores, todas as secretarias),
com o mesmo critério, independentemente de partido. Em ano eleitoral, mantenha a mesma
frequência e o mesmo formato o ano inteiro.

## 9. Modelo de legenda

```
[O que é o dado] em [período]: R$ [valor].

[Uma frase explicando o termo ou o que está incluído.]

Fonte: [fonte oficial] · dados atualizados em [data].
Confira o detalhamento em onioaquense.com/transparencia (link na bio).
Encontrou algo errado? Escreva para a redação.

#ONioaquense #Nioaque #Transparencia
```

Os campos entre colchetes são preenchidos só com o que está na fonte.
