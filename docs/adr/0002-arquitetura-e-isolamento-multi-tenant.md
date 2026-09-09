# ADR-0002 — Arquitetura e isolamento multi-tenant

**Status:** Aceito · **Data:** 03/09/2026

## Contexto

O produto tem duas superfícies com perfis de risco opostos:

- `app.semarketize.com` — cadastro público e gratuito. Cada usuário só pode ver os próprios dados.
- `gestor.semarketize.com` — acesso interno, com **acesso completo a todas as contas de clientes**, poder de bloquear usuários e de configurar a autonomia dos agentes.

Um vazamento entre contas de cliente é dano ao cliente. Um vazamento da superfície administrativa é dano existencial — expõe todas as contas de uma vez.

## Decisão

### 1. Monorepo com dois apps separados

```
apps/cliente/   → app.semarketize.com
apps/gestor/    → gestor.semarketize.com
apps/worker/    → agentes, jobs, webhooks
packages/       → db, auth, core, agents, ads, ui
```

Builds e deploys independentes, domínios independentes. **O bundle do app cliente nunca contém código, rota ou query administrativa** — é fronteira de build, não apenas checagem de papel em runtime.

### 2. Isolamento imposto pelo banco, não pela aplicação

- Toda tabela com dado de cliente carrega `account_id uuid not null`
- Toda tabela com dado de cliente tem RLS habilitada e ao menos uma política
- **`pnpm db:check-rls` falha o CI se existir tabela com `account_id` sem política**
- Todo módulo com dado de cliente tem teste que autentica como conta A e prova que não enxerga dado da conta B

Defesa em profundidade: mesmo que a aplicação esqueça um `where`, o motor do banco recusa.

### 3. Modelo de conta preparado para crescer

`account_id` é separado de `user_id` desde o início. O MVP é 1 usuário : 1 conta, mas suportar múltiplos usuários por conta depois não exige migração de dados.

### 4. Acesso administrativo é auditado, não invisível

O painel gestor **não** usa bypass silencioso de RLS. Usa papel próprio, e **todo acesso de operador a dados de conta de cliente grava em `audit_log`**: quem, o quê, quando, qual conta.

A equipe tem acesso total — mas acesso total *invisível* é passivo, não recurso. Numa disputa com cliente ("alguém mexeu na minha campanha"), o log é o que responde.

### 5. Segredos

A chave `service_role` nunca chega ao browser. Uso exclusivamente server-side, em `apps/worker` e em Server Components/Actions.

## Consequências

### Positivas
- Vazamento entre contas exige falhar RLS *e* falhar aplicação simultaneamente
- Superfície administrativa não é alcançável a partir do app cliente, nem por engano de roteamento
- Erosão de isolamento é detectada no CI, não em produção
- Auditoria protege a empresa e o cliente ao mesmo tempo

### Negativas
- Dois builds e dois deploys para manter
- RLS adiciona custo por query — mitigado por índices em `account_id`, obrigatórios
- Escrever política e teste de isolamento a cada tabela nova é trabalho recorrente. **É o trabalho, não overhead**
- `audit_log` cresce rápido — política de retenção definida na Fase 0

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| App único com roteamento por subdomínio | Admin e cliente compartilham runtime e build; uma falha de guard de papel expõe superfície administrativa. Risco desproporcional dado o poder do painel gestor |
| Dois repositórios separados | Isolamento máximo, mas duplica CI e versionamento de schema e tipos. Overhead alto demais para time pequeno |
| Isolamento só na aplicação, sem RLS | Um `where` esquecido vira vazamento. Não atende ao requisito de cibersegurança declarado |
| Banco separado por cliente | Isolamento perfeito, custo e operação inviáveis na escala projetada |
