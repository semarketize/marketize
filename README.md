# Marketize

Agência de marketing operada por agentes de IA para negócio físico local — restaurante, clínica, loja, barbearia. O dono conversa pelo WhatsApp e o agente sobe e gerencia as campanhas de tráfego pago.

Monetiza por **taxa de gestão** sobre o investimento em mídia, sem taxa de adesão. A verba de mídia nunca passa pela Marketize: fica na conta de anúncio do próprio cliente.

**O produto é o agente no WhatsApp.** As duas interfaces web são apoio — o agente aponta para elas quando a conversa não resolve.

| Superfície | Para quem | O que faz |
|---|---|---|
| WhatsApp | Dono do negócio | **O produto.** Briefing, plano, campanha, relatório, pagamento |
| `app.semarketize.com` | Dono do negócio | Conectar conta, ver campanha, cobranças, criativos |
| `gestor.semarketize.com` | Equipe Marketize | Supervisão, fila de exceções, auditoria |

---

## Estágio

**Interface construída sobre dados fictícios. Sem backend.**

O monorepo roda: 31 rotas no app cliente, 17 no gestor, design system em `packages/ui`, cálculo da taxa em `packages/core`, e isolamento multi-tenant com RLS em `packages/db`, testado contra Postgres real.

O que **não** existe ainda: o canal do WhatsApp, os agentes, a integração com a Meta, e a origem real dos dados — tudo vem de `packages/fixtures`, que é andaime e será apagado.

A ordem de construção foi invertida de propósito: a interface inteira primeiro, para ser revisada e aprovada, e só depois a origem dos dados.

---

## Mapa do repositório

```
apps/
  cliente/      app.semarketize.com
  gestor/       gestor.semarketize.com
packages/
  ui/           design system — tokens, componentes, contraste calculado por código
  core/         domínio: cálculo da taxa, contrato de auditoria
  db/           schema, migrations, políticas de RLS
  fixtures/     dados fictícios — andaime, nenhum código de produção importa daqui
docs/
  PRD.md        o que o produto faz, para quem, requisitos
  SPEC.md       módulos, contratos, estratégia de teste
  ROADMAP.md    ordem de construção e critérios de aceite por fase
  adr/          por que cada decisão foi tomada
  ...
tasks/          o que fazer agora
```

Dentro de `apps/cliente/app/`, pastas com `_` não viram rota: `_componentes/` guarda o que é compartilhado entre telas, `_pagina/` os estados de página, `_dev/` o andaime de desenvolvimento.

---

## Abrir o produto

```
pnpm install
pnpm dev:completo
```

Sobe o Postgres, aplica as migrations, semeia um cliente e levanta os dois apps:

| | Endereço |
|---|---|
| **Portal do cliente** | `http://localhost:3000` |
| **Painel do gestor** | `http://localhost:3001` |
| Vitrine do design system | `http://localhost:3000/estilo` |

Sem sessão, qualquer rota manda para `/entrar` — e lá, **só em
desenvolvimento**, há um botão **"Entrar como Marcos Souza"** que cria a sessão
na hora. É o caminho mais curto para ver as telas.

A sessão vale 30 dias e sobrevive ao Ctrl-C, porque o banco mora em `.dev/` e o
segredo da sessão é fixo em desenvolvimento: da segunda vez em diante é só abrir
`localhost:3000`.

O terminal também imprime um **link de entrada**, que é o caminho de verdade —
o mesmo que o agente manda pelo WhatsApp. Ele é de uso único e vale 8 horas.

O terminal também imprime um link de **cadastro**, que abre o quiz de quatro
passos como quem chega pelo WhatsApp sem conta.

Em toda tela há uma barra no topo com os quatro estados — com dados, vazio,
carregando e erro. É por ela que se vê o que um cliente recém-chegado enxerga,
sem precisar de outro banco.

```
pnpm dev:completo --limpar    # zera o banco e recomeça
```

O painel do gestor ainda não tem autenticação (T0.13), então abre direto.

---

## Comandos

```
pnpm dev                 # os dois apps, sem banco
pnpm --filter cliente dev
pnpm build
pnpm test                # unidade e integração
pnpm typecheck
pnpm lint
pnpm format:check
pnpm db:migrate
pnpm db:check-rls        # falha se existir tabela com account_id sem política
```

Os cinco gates que precisam estar verdes antes de qualquer commit: `typecheck`, `lint`, `format:check`, `test` e `build`.

---

## Por onde começar

1. **`CLAUDE.md`** — as decisões travadas e os invariantes. É o que não se contraria em silêncio.
2. **`docs/PRD.md`** — o produto.
3. **`docs/adr/`** — o porquê de cada escolha. Antes de propor arquitetura, confira se já existe ADR sobre o assunto.
4. **`/estilo`** no app cliente — a vitrine viva dos componentes.
