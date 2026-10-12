# ADR-0001 — Infraestrutura e hospedagem

**Status:** Aceito · **Data:** 03/09/2026
**Emendado por:** [ADR-0011](0011-google-ads-fora-do-mvp.md) (01/10/2026) — com o Google fora do MVP, o gRPC deixa de justificar a Hostinger. A seção "Por que Hostinger Business para os workers" fica com ressalva, e a consolidação na Cloudflare é avaliada na Fase 4, com medição.
**Emendado em 12/10/2026** — os dois apps Next.js rodam na Hostinger Business desde 08/10, ao lado do worker, e não na Cloudflare. Ver a seção "Emenda de 12/10/2026".

## Contexto

A Marketize precisa de banco de dados, autenticação, hospedagem para dois apps Next.js e compute para os workers de agentes de IA. Restrições declaradas: menor custo em médio e longo prazo, liberdade de migração, padrão profissional, e evitar saturação do banco.

Ativos já existentes: hospedagem Hostinger Business (suporta até 5 apps Node.js), conta Cloudflare, domínio `semarketize.com`.

Projeção de usuários (MND seção 9): 100 no Ano 1, 500 no Ano 3, 5.000 no Ano 5, 15.000 no Ano 10.

## Decisão

**Motor de banco: PostgreSQL.**

| Camada | Onde | Custo |
|---|---|---|
| Banco, Auth, RLS, Storage | Supabase — **1 projeto** | US$25/mês |
| Os 2 apps Next.js, ~~Queues, Cron~~ | ~~Cloudflare Workers (OpenNext 1.0 GA)~~ Hostinger Business — **emenda de 12/10/2026** | ~~US$5/mês~~ R$0 marginal |
| Workers de agente, ~~cliente Google Ads~~ | Hostinger Business (já pago) — **ver emenda de 12/10/2026** | R$0 marginal |
| Site institucional | Hostinger Business | R$0 marginal |

Total ≈ US$30/mês (~R$170). **Depois da emenda de 12/10/2026:** ≈ US$25/mês (~R$140), só o Supabase.

## Justificativa

### Por que Postgres e não MongoDB

Um fator decide sozinho: **Row-Level Security**. No Postgres o isolamento entre clientes é imposto pelo motor do banco — um bug de aplicação não vaza dado do cliente A para o B. Mongo não tem equivalente; o isolamento seria inteiramente app-layer. Para um produto com painel administrativo que acessa todas as contas e um gate de pagamento travando ativação de campanha, isso é regressão de segurança.

Somado: o domínio é transacional (ACID no cálculo e confirmação de fee) e altamente relacional (conta → campanhas → solicitações → aprovações → auditoria). Onde falta schema fixo — logs de agente, payloads de Ads — `JSONB` resolve sem trazer um segundo motor.

### Por que Supabase gerenciado e não VPS própria

O break-even de self-hosting fica em torno de **200 mil usuários ou 200GB de dados**, e o primeiro ano de self-host consome 48–96h de DevOps. A projeção de **Ano 10 é 15.000 usuários** — o break-even não chega dentro de todo o horizonte modelado.

Em proporção à receita: no Ano 5, ~R$1.400/mês é **0,07% de um ARR de R$24,1M**. Otimizar essa linha é otimizar a linha errada.

Empresa grande não auto-gerencia banco para economizar; auto-gerencia quando a escala torna o preço gerenciado pior, ou por exigência regulatória. Nenhuma das duas se aplica aqui.

### Por que Cloudflare e não Vercel

O adapter OpenNext chegou a 1.0 GA em fevereiro de 2026 e é hoje a forma preferencial de rodar Next.js na Cloudflare. Além do custo menor (US$5 contra US$20/assento), traz **WAF, proteção contra DDoS e bot protection** na frente de `gestor.semarketize.com` — o ativo mais sensível do produto, já que o painel administrativo acessa todas as contas. Traz também Queues e Cron Triggers, que são a infraestrutura da ingestão de métricas e da régua de reativação.

> **Ressalva de 12/10/2026 (emenda).** Os apps não chegaram à Cloudflare. O DNS de `semarketize.com` segue nos servidores dela, mas `app`, `gestor` e `worker` apontam direto para a CDN da Hostinger, sem passar pelo proxy da Cloudflare — então o WAF e as proteções contra DDoS e robôs, que eram o argumento principal desta seção, **não estão na frente do gestor**. Queues e Cron Triggers também ficaram de fora. A comparação com a Vercel continua valendo: ela segue descartada.

### Por que Hostinger Business para os workers

O runtime dos Workers não é Node completo. O cliente Node do Google Ads usa gRPC, e a orquestração dos agentes pede processos longos. O Hostinger Business cobre exatamente essa lacuna com Node inteiro, a custo marginal zero.

> **Ressalva de 01/10/2026 (ADR-0011).** As duas metades desse argumento caíram. O gRPC saiu junto com o Google Ads, e "processos longos" não descreve estes agentes — o ADR-0004 estabelece que eles não são loop agêntico, e o que demora numa chamada é esperar a API da Anthropic, que é espera de rede e **não conta como tempo de CPU** no Worker (limite de 30s por padrão no plano pago, elevável a 5 minutos). A consolidação na Cloudflare é avaliada na Fase 4, com medição real. A conta total não muda: a Hostinger já está paga.

## Emenda de 12/10/2026 — os apps rodam na Hostinger

**O que mudou.** Desde 08/10/2026, os dois apps Next.js rodam na Hostinger Business, ao lado do worker. Cada um é um site próprio com build próprio — o painel da Hostinger chama `pnpm run implantar:cliente`, `implantar:gestor` ou `implantar:worker` —, o que mantém os builds independentes do ADR-0002. Como a Hostinger roda processo Node comum e não monta o workspace do pnpm, cada app gera um servidor que se basta (`output: 'standalone'`). O deploy na Cloudflare (T0.16) não chegou a ser feito, e o OpenNext nunca entrou no código.

**Por quê.** A Hostinger já estava paga e roda Node inteiro. O servidor autossuficiente foi provado lá em 08/10, contra o banco real, enquanto o caminho da Cloudflare ainda pedia o adaptador OpenNext e o deploy inteiro.

**Conta.** A linha de US$5 da Cloudflare sai. O total fica ≈ US$25/mês (~R$140), só o Supabase. Os três apps ocupam três das cinco vagas de app Node.js do plano Business.

**O que isso muda no resto deste ADR:**
- A consolidação que o ADR-0011 mandava avaliar na Fase 4 aconteceu na direção contrária: tudo na Hostinger. Voltar para a Cloudflare deixa de ser avaliação e passa a ser migração.
- **O Risco 1 cresce.** A disputa de CPU e RAM da hospedagem compartilhada, que valia só para os workers, agora vale também para o portal e para o painel do gestor. O gatilho de saída não muda: VPS Hostinger (~R$55/mês).
- **O Risco 3 perde a mitigação.** A ingestão de métricas contava com Cloudflare Queues, com limite de taxa e nova tentativa. A fila e o agendamento precisam de outro lugar antes de a ingestão entrar (B9). A proibição de varredura completa continua.
- **O Risco 4 deixa de existir.** Não há teto de tamanho de Worker na Hostinger.
- **Em aberto: o WAF na frente do gestor.** Hoje a única camada é a CDN da Hostinger, que não foi avaliada aqui. Como o DNS já está na Cloudflare, ligar o proxy dela na frente dos três endereços é a primeira opção a testar (T0.29).

## Consequências

### Positivas
- Custo inicial ~R$170/mês, abaixo do alvo de RNF-15
- RLS disponível como primitiva de isolamento desde a Fase 0
- WAF e DDoS protegendo o painel administrativo sem custo adicional
- Aproveita hospedagem já paga

### Negativas e riscos aceitos

**Risco 1 — Hospedagem compartilhada pode derrubar processo longo.** CPU e RAM são disputados no Hostinger Business.
*Gatilho de saída:* se os workers de agente se mostrarem instáveis, migrar para VPS Hostinger (~R$55/mês). Movimento contido. Alternativa: o Google Ads também expõe API REST, o que permitiria rodar tudo na Cloudflare.

**Risco 2 — Saturação do banco.** As causas reais são três: exaustão de conexões (a nº 1, corrigida com pooler em modo transaction — conectar serverless direto na porta 5432 é erro de configuração), Disk IO Budget esgotado (quase sempre query sem índice) e egress alto em apps media-heavy (não é o perfil; vídeo fica no YouTube).
*Mitigação obrigatória na Fase 0:* pooler transaction mode, índices desenhados junto com o schema, alerta de IO e de conexões.
*Observação:* nenhuma dessas causas é específica do Supabase — são realidades do Postgres. Numa máquina própria elas aparecem sem dashboard e sem pooler gerenciado.

**Risco 3 — Ingestão de métricas de Ads mal feita.** É o maior risco de saturação real neste produto, e é decisão de arquitetura nossa, não do fornecedor.
*Mitigação:* Cloudflare Queues com rate limit e retry, sync incremental. Varredura completa é proibida por contrato no `SPEC.md`.

**Risco 4 — Limite de tamanho de Worker** (3 MiB no free, 10 MiB no pago) pode ser atingido por app Next.js com muitas dependências.
*Mitigação:* monitorar tamanho de bundle no CI.

## Liberdade de migração

| Camada | Portabilidade |
|---|---|
| Schema, dados, políticas RLS | **Total** — `pg_dump`/`pg_restore`; RLS é DDL padrão |
| Auth | Acoplada ao código, não ao dado → port em `packages/auth`; migrar = escrever 1 adapter |
| Storage | Portável, e será pouco usado |
| Realtime / Edge Functions | Mais acoplados → regra: lógica de negócio mora em `packages/core` |

O Supabase é open source e self-hostável: migrar para VPS pode significar rodar a mesma stack via Docker, levando auth e storage junto — saída que nem Neon nem AWS RDS oferecem.

**A liberdade vem da arquitetura, não do fornecedor.** Por isso o port de auth entra na Fase 0 mesmo que a permanência no Supabase dure anos.

### Gatilhos objetivos de migração

Revisar esta decisão quando **qualquer um** ocorrer:
- Conta de banco acima de R$2.000/mês sustentada por 3 meses
- Volume de dados acima de 100GB
- Necessidade de read replica ou de compliance específico não atendido

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Tudo em VPS Hostinger | Assume backup/PITR/HA/patching do banco que trava ativação de campanha atrás de pagamento. Economia de ~R$100/mês contra 48–96h de DevOps e risco operacional |
| Supabase + Vercel | Vercel custa US$20/assento e não traz WAF. Descartada após identificar os ativos Cloudflare e Hostinger |
| Neon + auth separado | Bom DX, mas fragmenta em 3 fornecedores (banco, auth, storage) sem ganho correspondente |
| AWS RDS + ECS | Piso de ~R$670/mês e complexidade alta. Faz sentido no Ano 5, não no Ano 1 |
| Postgres + Mongo híbrido | Dobra superfície operacional para resolver o que JSONB já resolve |
