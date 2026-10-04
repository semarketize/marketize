# SPEC — Marketize

*Versão 1.0 · 03/09/2026 · Deriva de `PRD.md`*

Este documento é o **capability map** da iniciativa mais os contratos transversais que todo módulo precisa honrar. As specs por módulo (`SPEC-<module-id>.md`) são escritas em ordem de dependência, **depois** que este mapa for aprovado.

---

## 1. Capability map

| Module id | Responsabilidade | Depende de |
|---|---|---|
| `platform-foundation` | Monorepo, CI, config, deploy, observabilidade base | — |
| `identity` | Contas, **telefone como identidade**, ligação usuário ↔ contas, sessão por **link mágico ou código de seis dígitos** (ADR-0015), renovação em middleware, papéis, bloqueio, base de RLS, audit log | `platform-foundation` |
| `business-context` | Onboarding, questionário, versionamento do contexto do negócio | `identity` |
| `autonomy-policy` | Motor de política: avalia toda ação de agente antes de executar | `identity` |
| `campaigns` | Entidade campanha e sua máquina de estado | `identity` |
| `members-area` | Módulos, cursos, aulas, progresso | `identity` |
| `requests` | Solicitações do cliente, fila, aprovação, devolutiva | `identity`, `autonomy-policy` |
| `agents-core` | Runtime dos agentes, prompts, base de conhecimento, harness de avaliação | `business-context`, `autonomy-policy` |
| `ads-integration` | OAuth, adapter Meta, ingestão de métricas, listagem de mídia do Instagram, escrita de campanha | `campaigns`, `autonomy-policy` |
| `agent-strategist` | Agente Estrategista — plano estratégico | `agents-core` |
| `billing-fee` | Cálculo de fee, cobrança, webhook, gate de ativação | `campaigns`, `ads-integration` |
| `agent-media-manager` | Agente Gestor de Mídia — plano de mídia e mapa de necessidades | `agents-core`, `agent-strategist` |
| `client-portal` | UI de `app.semarketize.com` | `business-context`, `requests`, `campaigns`, `billing-fee`, `members-area` |
| `admin-console` | UI de `gestor.semarketize.com` | `requests`, `autonomy-policy`, `campaigns`, `agents-core` |
| `whatsapp-channel` | **O produto** (ADR-0013). Gateway, identidade pelo número, cadastro por link, roteamento de intenção, recebimento de imagem como criativo, entrega do PIX, relatórios, régua de reativação | `identity`, `requests`, `agents-core`, `campaigns` |

**Ordem de construção.** A dependência entre módulos é esta; a **ordem das fases** está no `ROADMAP.md` e mudou em 02/10/2026 — o `whatsapp-channel` subiu para logo depois da fundação, porque é o produto (ADR-0013).

```
platform-foundation
  └─ identity
       ├─ business-context ─┐
       ├─ autonomy-policy ──┤
       ├─ campaigns ────────┤
       └─ members-area      │
                            ├─ requests
                            ├─ agents-core ─→ agent-strategist ─→ agent-media-manager
                            └─ ads-integration ─→ billing-fee
                                                    │
                            ┌───────────────────────┘
                            ├─ client-portal
                            ├─ admin-console
                            └─ whatsapp-channel
```

**Notas de fronteira** — decisões que evitam ciclo e que valem sua revisão:

- **`campaigns` não depende de `billing-fee`.** A campanha é dona do próprio estado; o `billing-fee` é quem *chama* a transição quando o pagamento confirma. A seta aponta de billing para campaigns, nunca o contrário. Isso mantém a máquina de estado testável sem provedor de pagamento.
- **`ads-integration` depende de `autonomy-policy`**, não o inverso. O motor de política não sabe o que é Meta; ele avalia tipos de ação abstratos.
- **`agents-core` não depende de `ads-integration`.** Os agentes produzem *intenções de ação*; quem as traduz em chamada de API é o `ads-integration`. Isso permite testar agente sem tocar plataforma de anúncio.
- **`requests` e `whatsapp-channel` são separados de propósito.** Uma solicitação é a mesma entidade tenha vindo do painel ou do WhatsApp; o canal é transporte, não domínio.

---

## 2. Tech stack

| Camada | Escolha | Porquê |
|---|---|---|
| Linguagem | TypeScript (strict) | Contrato de tipos entre os apps e os packages |
| Framework | Next.js 15 (App Router), React 19 | Server Components reduzem o que vai para o bundle do cliente |
| Monorepo | pnpm workspaces + Turborepo | Cache de build e fronteira explícita entre packages |
| Banco | PostgreSQL (Supabase) | RLS impõe isolamento no motor — ver ADR-0001 |
| Acesso a dados | Drizzle ORM | SQL-first, roda em edge runtime, não abstrai RLS |
| Auth | Supabase Auth atrás de port em `packages/auth` | Migração em ordem de dias — ver ADR-0001 |
| UI | Tailwind + shadcn/ui | Base compartilhada entre os dois apps |
| Deploy dos apps | Cloudflare Workers via OpenNext | WAF e DDoS na frente do painel admin |
| Workers de agente | Hostinger Business (Node completo) — **em revisão** | Motivo original era o gRPC do Google Ads, que saiu do MVP. Consolidação na Cloudflare avaliada na Fase 4, com medição (ADR-0011) |
| LLM | Claude | Modelo definido no AI-SPEC de cada agente |
| Testes | Vitest + Playwright | Unidade/integração e E2E |

---

## 3. Comandos

```
Instalar:     pnpm install
Dev:          pnpm dev                      # todos os apps
Dev (um):     pnpm --filter cliente dev
Build:        pnpm build
Testes:       pnpm test
Cobertura:    pnpm test -- --coverage
E2E:          pnpm test:e2e
Lint:         pnpm lint --fix
Tipos:        pnpm typecheck
Migração:     pnpm db:migrate
Checar RLS:   pnpm db:check-rls            # falha se tabela sem política
```

---

## 4. Estrutura do projeto

```
apps/
  cliente/          app.semarketize.com
  gestor/           gestor.semarketize.com
  worker/           agentes, jobs, webhooks
packages/
  db/               schema, migrations, políticas RLS
  auth/             port de autenticação + adapter
  core/             domínio: fee, autonomia, campanhas, solicitações
  agents/           prompts, base de conhecimento, evals
  ads/              interface comum + MetaAdsAdapter (Google entra pós-MVP)
  ui/               design system
docs/
  adr/              decisões arquiteturais
  spec/             specs por módulo
tasks/              planos e task lists
e2e/                testes end-to-end
```

---

## 5. Contratos transversais

Todo módulo honra estes contratos. Eles não pertencem a um módulo — são a regra da casa.

### 5.1 Convenção de dados e isolamento

- Toda tabela com dado de cliente carrega `account_id uuid not null`.
- Toda tabela com dado de cliente tem RLS habilitada e ao menos uma política.
- **`pnpm db:check-rls` falha o CI se existir tabela com `account_id` sem política.** Este é o primeiro gate de segurança real do projeto.
- Chaves primárias em `uuid`. Timestamps em `timestamptz`. Dinheiro em `numeric(14,2)`, nunca em float.
- O papel administrativo não usa bypass silencioso: usa role próprio, e leitura de conta de cliente grava em `audit_log`.

### 5.2 Máquina de estado da campanha

```
rascunho → aguardando_pagamento_fee → aprovada → ativa → pausada → encerrada
                                                    ↑         │
                                                    └─────────┘
```

- A transição para `ativa` acontece **exclusivamente** em worker server-side disparado por webhook de pagamento. Nenhuma origem no cliente pode causá-la.
- Toda transição é registrada com autor (usuário, operador ou agente), motivo e timestamp.
- Transição inválida é erro, não no-op silencioso.

### 5.3 Contrato do motor de autonomia

Toda ação de agente atravessa esta interface antes de executar:

```ts
type ActionKind =
  | 'ajuste_orcamento' | 'pausar_campanha' | 'retomar_campanha'
  | 'criar_campanha'   | 'alterar_publico' | 'trocar_criativo';

/**
 * Quem pediu. É o parâmetro que separa "a máquina decidiu" de "o cliente
 * decidiu e a máquina executou" — ADR-0010.
 */
type Origem = 'agente' | 'cliente';

type Decision =
  | { effect: 'auto' }
  | { effect: 'requer_aprovacao_humana'; motivo: string }
  | { effect: 'bloqueado'; motivo: string };

evaluate(accountId: string, action: ActionKind, origem: Origem, params: unknown): Decision
```

- `pausar_campanha` e `retomar_campanha` são `auto` nas duas origens.
- `ajuste_orcamento` é `auto` por conta, limitado a ±20% com teto absoluto em BRL quando `origem: 'agente'`. Com `origem: 'cliente'` o limite é o teto de gasto do ciclo, não o percentual — é a verba dele.
- `criar_campanha` é elegível a `auto` **por conta**, e a conta nasce **ligada** (ADR-0006 §2, default invertido pelo ADR-0010). Executa dentro do envelope de verba, prazo e criativo aprovado — ver abaixo.
- `alterar_publico` e `trocar_criativo` com `origem: 'agente'` **nunca** são `auto` no MVP, independentemente da configuração — o motor rejeita a configuração inválida. Com `origem: 'cliente'` são `auto`, **depois de o cliente confirmar o diff**: a interpretação do pedido em texto livre nunca vira escrita sem passar pela confirmação.

**Envelope de `criar_campanha` automático** (ADR-0006), verificado **antes** da chamada:

| Limite | Valor |
|---|---|
| Orçamento de uma campanha auto-criada | ≤ 20% da verba mensal aprovada da conta |
| Soma das auto-criadas no mês corrente | ≤ 40% da verba mensal aprovada |
| Frequência por conta | ≤ 2/semana e ≤ 5/mês |
| Prazo da campanha | data de término obrigatória, teto de 14 dias |
| Criativo | exige criativo aprovado na biblioteca da conta |

Divergência entre o dry-run e a intenção emitida **bloqueia** e cai na fila de aprovação.
- Toda decisão é persistida junto com a ação, para auditoria e para o eval dos agentes.

### 5.4 Contrato de auditoria

```ts
audit(actor, action, target, metadata): void
```
Obrigatório em: acesso de operador a dados de cliente, toda transição de estado de campanha, toda ação de agente, todo evento de cobrança, todo bloqueio de usuário.

### 5.5 Contrato de escrita em Ads

- Toda escrita carrega chave de idempotência derivada de `(account_id, action_id)`.
- Teto de gasto verificado **antes** da chamada, não depois.
- Kill switch global e por conta interrompe escrita imediatamente.
- Ingestão de métricas é incremental com rate limit e retry — **varredura completa é proibida** (é o principal risco de saturação identificado no plano).

---

## 6. Estilo de código

```ts
// packages/core/src/fee/calcular-fee.ts

/** Faixas conforme MND seção 4. Acima de R$1M o fee é negociado caso a caso. */
const FAIXAS = [
  { ate: 2_000,     percentual: 0.30 },
  { ate: 10_000,    percentual: 0.20 },
  { ate: 100_000,   percentual: 0.15 },
  { ate: 1_000_000, percentual: 0.10 },
] as const;

export type ResultadoFee =
  | { tipo: 'calculado'; percentual: number; valor: Decimal }
  | { tipo: 'negociado' };

export function calcularFee(investimento: Decimal): ResultadoFee {
  if (investimento.gte(1_000_000)) return { tipo: 'negociado' };

  const faixa = FAIXAS.find((f) => investimento.lt(f.ate));
  if (!faixa) throw new Error(`Investimento fora das faixas: ${investimento}`);

  return {
    tipo: 'calculado',
    percentual: faixa.percentual,
    valor: investimento.mul(faixa.percentual),
  };
}
```

Convenções: domínio nomeado em português (é a linguagem do negócio), APIs técnicas em inglês. Union type discriminada em vez de booleano ou nulo. Erro explícito em vez de retorno silencioso. Sem `any`. Dinheiro nunca em `number`.

---

## 7. Estratégia de testes

| Nível | Ferramenta | Cobre |
|---|---|---|
| Unidade | Vitest | Cálculo de fee, motor de autonomia, transições de estado |
| Integração | Vitest + Postgres efêmero | **Políticas de RLS**, migrations, repositórios |
| E2E | Playwright | Jornadas de ativação, solicitação e supervisão |
| Eval de agente | Harness próprio | Qualidade de saída dos agentes — ver AI-SPEC |

**Testes de RLS não são opcionais.** Todo módulo com dado de cliente tem um teste que autentica como conta A e prova que não enxerga dado da conta B. É o único jeito de o isolamento não erodir conforme o schema cresce.

Cobertura mínima em `packages/core`: 90%. É onde mora dinheiro e autonomia.

---

## 8. Fronteiras

**Sempre:**
- Rodar `pnpm test` e `pnpm db:check-rls` antes de commit
- RLS + teste de isolamento ao criar tabela com dado de cliente
- Registrar em `audit_log` acesso administrativo e ação de agente
- Idempotência em todo webhook e toda escrita em Ads

**Perguntar antes:**
- Alterar schema de tabela existente
- Adicionar dependência nova
- Mudar contrato entre módulos
- Alterar faixa de fee ou default de autonomia
- Conceder novo escopo de OAuth

**Nunca:**
- Expor `service_role` no browser
- Ativar campanha por caminho que não seja o webhook server-side
- Calcular fee a partir de valor informado pelo cliente
- Marcar `alterar_publico` ou `trocar_criativo` como automáticos no MVP
- Executar `criar_campanha` automático fora do envelope do ADR-0006
- Fazer varredura completa na API de Ads
- Commitar segredo, token ou credencial

---

## 9. Critérios de sucesso do SPEC

- [ ] Toda tabela com `account_id` tem política de RLS e teste de isolamento
- [ ] `pnpm db:check-rls` roda no CI e falha corretamente quando provocado
- [ ] Campanha não ativa por nenhum caminho exceto webhook confirmado — provado por teste
- [ ] Fee calculado bate com as faixas do MND em teste de tabela, incluindo bordas (R$1.999, R$2.000, R$1M)
- [ ] Motor de autonomia rejeita configuração que marque ação proibida como automática
- [ ] Bundle do app cliente não contém rota nem query administrativa — verificado por análise de build
- [ ] Cada agente tem AI-SPEC com plano de avaliação antes de ir para produção

---

## 10. Módulo → fase → requisitos

| Módulo | Fase | RFs cobertos |
|---|---|---|
| `platform-foundation` | 0 | RNF-01, RNF-10, RNF-11, RNF-12 |
| `identity` | 0 | RF-01 a RF-05, RNF-02, RNF-03 |
| `business-context` | 1 | RF-06, RF-07, RF-08 |
| `client-portal` | 2 | RF-09 a RF-13 |
| `requests` | 2, 3 | RF-10, RF-11, RF-14, RF-15 |
| `admin-console` | 3 | RF-14 a RF-19 |
| `autonomy-policy` | 3 | RF-17, RF-24 |
| `agents-core` | 4 | RF-24, RF-25 |
| `agent-strategist` | 4 | RF-20, RF-21 |
| `agent-media-manager` | 5 | RF-22, RF-23 |
| `ads-integration` | 6, 8 | RF-31 a RF-35 |
| `campaigns` | 7 | RF-28 |
| `billing-fee` | 7 | RF-26 a RF-30 |
| `whatsapp-channel` | 9 | RF-36 a RF-39 |
| `members-area` | 10 | RF-40, RF-41 |

**Cobertura:** RF-01 a RF-41 mapeados, sem órfão. RNF-04 a RNF-09 e RNF-13 a RNF-16 são transversais e verificados por fase em `gsd-secure-phase`.
