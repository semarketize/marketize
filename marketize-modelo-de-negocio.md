# Marketize — Modelo de Negócio (documento de referência)

*Atualizado em 20/08/2026. Este documento consolida todas as decisões de negócio tomadas até aqui — serve de base pra definir o PRD e a spec técnica do MVP. Sempre que uma célula/número for citada, ela existe de verdade na planilha `projecao-financeira-gerente-marketing.xlsx`.*

---

## 1. Por que esse negócio, por que agora

Marco já validou, na prática, três vezes o núcleo do que esse negócio faz: a mãe (0 → 10K+ seguidores), um restaurante (0 → 40K+ seguidores, hoje referência na cidade) e clientes reais da Marketize. Ele também já teve uma agência de marketing tradicional e a fechou — não por falta de clientes, mas porque identificou três falhas estruturais do modelo: (1) não escala sem crescer equipe proporcionalmente, (2) o ticket de PME não sustenta um serviço bem feito e dedicado, (3) o cliente nunca fica resolvido de verdade — ou fica refém da agência, ou precisa internalizar um setor de marketing que a maioria não consegue montar sozinha.

O mercado precisa (negócio físico local com baixa maturidade digital) de uma forma que resolve as três falhas de cima: **um sistema agêntico automatizado operado por IA (agentic OS), com validação/supervisão humana só no ponto de confiança, vendido como resultado — não como hora de agência.**

Como se fosse de fato uma agência de marketing operada por inteligência artificial (marketing agentic OS ou CMO OS)

## 2. O problema que o negócio resolve

Dono de negócio físico local (restaurante, clínica, loja, barbearia) quer vender mais, mas confunde "estar no digital" com "postar no Instagram" ou "rodar um anúncio". Contrata agência tradicional esperando resultado, recebe entrega fragmentada (só social media, ou só anúncio), não vê venda subir, se frustra. Dado de mercado (Sebrae/FGV/Google): **74% dos MEIs priorizam IA pra marketing, mas a falta de orientação é o maior obstáculo.** Outro dado (RD Station): **71% das empresas brasileiras não bateram suas metas de marketing em 2024** — o gargalo é ausência de método integrado, não falta de ferramenta.

## 3. Por que IA muda o jogo aqui (a tese que sustenta o modelo)

Tese da Sequoia ("service-as-software"): a próxima empresa relevante parece empresa de serviço, mas opera como software por dentro. **Autopilot** (vende o resultado pronto) supera **copilot** (vende a ferramenta) porque toda melhoria de modelo de IA deixa o autopilot mais rápido e barato, em vez de virar commodity.

Dentro de marketing, nem toda tarefa tem a mesma natureza:

| Tipo de tarefa | Natureza | Quem faz |
|---|---|---|
| Subir e otimizar campanha, copy, relatório | Inteligência (regra, repetível) | IA — automatizável |
| Definir a oferta certa, diagnosticar por que não performou, posicionamento | Julgamento (contexto, aposta) | Humano — ainda insubstituível |

O produto é desenhado em cima dessa divisão: a execução vira grátis/automatizada; o julgamento estratégico vira o upsell pago.

## 4. O modelo de negócio (decidido, versão atual)

### Núcleo — Gestão de Tráfego Pago operado por agente de IA (sem taxa de adesão somente fee sob o valor investido)

Qualquer negócio pode usar a plataforma pra rodar e otimizar campanhas de mídia paga (Google Ads, Meta Ads e outras) **sem pagar nada de entrada.** Só paga quem investe em mídia, e só sobre o que investe — pela tabela de fee abaixo. Essa é a porta de entrada, sem fricção de venda.

**O agente de IA que gerencia a campanha é parte do MVP desde o início — não é uma aposta futura, é como o produto nasce.** O agente é acessível também pelo WhatsApp, que funciona como canal do produto, não só suporte:
- O dono do negócio solicita ações por lá (ex: "sobe uma campanha pra esse produto")
- Recebe relatórios de performance quando a campanha roda
- Pede suporte
- Recebe mensagens de reativação se cadastrou na plataforma mas nunca chegou a rodar uma campanha (fluxo de reengajamento)

O agente e a integração com WhatsApp entram como requisito desde a primeira versão.

### Upsell — Assinatura Premium (garante acesso a outras funcionalidades) - vem na fase 2, por hora ficaremos apenas com a parte da gestão de mídia paga

| Cadência | Preço/mês |
|---|---|
| Mensal (único plano) | R$300 |

Inclui o que o plano grátis não tem:
- Acesso a consultor humano (o "programa de aceleração")
- Curadoria de criativos em tendência, prontos pra subir direto pela plataforma (no plano grátis, o cliente sobe o próprio criativo)
- Direcionamento estratégico contínuo
- Criação de imagens e carrosséis para postar no instagram ou rodar nos anúncios
- Roteiros de vídeos para postagens


Estimativa (não validada ainda): **~30% dos usuários da plataforma** assinam o premium. A maioria fica só na gestão de tráfego por uso.

### Tabela de fee de gestão de mídia (aplica a todo mundo, premium ou não) - assinantes premium pagam taxa reduzida (redução ainda não validada, precisa ser feita uma projeção ainda)

| Investimento mensal em mídia | Fee |
|---|---|
| Abaixo de R$2.000 | 30% |
| R$2.000 – R$9.999 | 20% |
| R$10.000 – R$99.999 | 15% |
| R$100.000 – R$999.999 | 10% |
| A partir de R$1.000.000 | A combinar (negociado caso a caso — nenhuma % fixa publicada nessa faixa) |

O dinheiro de mídia fica sempre na conta/cartão do próprio cliente — a Marketize nunca recebe nem intermedia esse valor, fatura só o fee de gestão.

O cliente primeiro paga à plataforma de mídia (Google Ads, Meta Ads, TikTok Ads, Mercado Livre Ads) e só depois o sistema calcula a taxa e gera para pagamento (as campanhas só são de fato subidas após o pagamento da nossa taxa de gestão ser confirmado, antes disso, fica como pendente e na fila de espera, após o pagamento, ativa - isso precisa inclusive ser feito via server-side para não ser possível de burlar)

## 5. Outras fontes de receita - fase 3 não vem agora na primeira versão

- **Marketplace de profissionais**: indicação de freelancers (design, vídeo, etc.) pros clientes, comissão de 15% sobre o valor contratado. Referência de mercado: Workana (5-20%, escalonado) e 99Freelas (5-20%) — 20% fica no topo da faixa validada, justificável pela indicação vir de uma relação de confiança, não de marketplace frio.
- **Marketplace de ferramentas** (CRM, chatbot de vendas, e acessórios do tipo): parceria com provedores existentes (Kommo, Digisac, Blip e etc) + um conector de dados próprio, construído uma vez, pra alimentar a IA com os dados de CRM/chat do cliente. **Não construir a ferramenta do zero** (Caminho A foi descartado — ver seção 7).

## 6. Concorrência mapeada

| Player | Preço | Observação |
|---|---|---|
| Freelancer básico | R$500-1.200/mês | Referência mental do cliente pequeno |
| Agência barata (social + tráfego) | R$1.500-4.000/mês | |
| ARKOM | R$1.797-4.298/mês | Ensina o dono a operar sozinho — não é "IA pensa por você" |
| Squad.com / Maky | R$2.000-6.000/mês | Bem capitalizada (Inner AI, R$50M captados), mas mascote visível, sem clareza sobre camada de aprovação |
| Agência tradicional full-service | R$5.000-30.000+/mês | |

Gap identificado: nenhum concorrente brasileiro mapeado faz especificamente "gestão de tráfego grátis + upsell de gerente de marketing com IA" pra negócio físico local pequeno.

## 7. Decisões já tomadas — o que está fora de escopo

- **Caminho A (construir e vender plataforma de CRM/chatbot própria): descartado.** Com custo de liderança técnica realista (R$8-25K/mês por líder, escalando com o porte), a margem cai pra 8% mesmo em grande escala (Ano 10) — pior que os quase 100% de margem do Caminho C (parceria + conector). Decisão: seguir só com Caminhos B/C.
- **Produção de vídeo, social media completo, marketplace de influenciadores**: fase 3, via marketplace de parceiros — não entregue diretamente.
- **Modelo "assinatura primeiro"** (taxa de adesão obrigatória pra usar a gestão de tráfego): descontinuado. Motivado por um caso real — um cliente pagando R$700/mês (loja, ~R$300/mês de mídia) parou de pagar e pediu pra aprender sozinho, porque não tinha fôlego financeiro pro pacote completo. Isso motivou a virada pro modelo grátis + premium.

## 8. Clientes reais até agora (dados de campo, não hipóteses)

- **Canelone**: cliente legado, mantido em R$700/mês fixo (não migra pra tabela nova — orçamento de mídia pequeno, não vale o atrito de cobrar separado).
- **Revestbem / professora (gestora de marketing própria)**: cliente atual em negociação — proposta é só gestão de tráfego pago (sem "gerente de marketing", pra não conflitar com o papel dela), R$300 de taxa de adesão + 20% sobre R$2.000 de mídia = R$700/mês.
- **Loja (perdida)**: pagava R$700/mês, investia ~R$300/mês em mídia, não teve fôlego financeiro pro pacote e pediu pra aprender sozinho — hoje gera R$0 de receita pra Marketize. Seria ~R$90/mês (30% de R$300) no modelo novo.

## 9. Projeções financeiras — resumo (ver planilha completa)

| | Ano 1 | Ano 3 | Ano 5 | Ano 10 |
|---|---|---|---|---|
| Usuários da plataforma | 100 | 500 | 5.000 | 15.000 |
| Assinantes premium (~30%) | 30 | 150 | 1.500 | 4.500 |
| Receita total consolidada (ARR) | R$428K | R$2,14M | R$24,1M | R$80,5M |
| Margem líquida | 44,6% | 41,1% | 42,3% | 42,7% |

Trajetória de usuários (linha mais frágil do modelo, sem dado real ainda): Ano 1 pequeno e manual (você fazendo a gestão), Ano 3 em diante assume que o agente de IA já existe e reduz a fricção de entrada de verdade. **Tratar como hipótese a testar, não como previsão.**

## 10. MVP — o que entra desde o início

O MVP já nasce com o agente de IA gerenciando campanha e o WhatsApp como canal do produto (solicitação, relatório, suporte, reativação) — não é uma versão manual que depois vira automática. Isso é uma decisão de escopo maior do que "validar na mão primeiro", e vale ter isso explícito antes de qualquer spec técnica. Ou seja, será uma agente de IA que faz a gestão de mídia paga.

**Perguntas que essa definição de negócio deixa em aberto pra hora do PRD (a ser feito à parte, com Claude Code):**
1. O que exatamente o agente faz sozinho, sem validação humana, e em que ponto ele escala pra um humano (mesmo no plano grátis)?
2. Formato exato da interação por WhatsApp — o agente conversa em linguagem natural, ou é um fluxo mais guiado (menu/comandos)?
3. Como fica a régua de reativação: depois de quanto tempo sem rodar campanha o agente manda a mensagem, e quantas vezes?
4. Como o plano premium (consultor humano, criativos em tendência) se conecta tecnicamente com o plano grátis — mesma plataforma com feature flags, ou duas experiências diferentes?
5. Portal do cliente (se existir fora do WhatsApp): o que um usuário grátis vê/faz vs. o que um assinante premium vê/faz.
6. Área de Membros com cursos gratuitos de marketing para negócios, comunidade, aulas e tutorias da plataforma.


---

*Fontes: planilha `projecao-financeira-gerente-marketing.xlsx` (todas as abas).*
