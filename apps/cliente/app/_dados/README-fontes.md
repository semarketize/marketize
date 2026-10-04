# Os módulos de dado das telas

Cada arquivo aqui é **uma fronteira**. A tela chama a função; quem busca o dado
é este módulo. Hoje ele lê `@marketize/fixtures`; amanhã lê o banco, e nenhuma
tela muda.

Era o contrário até 04/10/2026: 36 telas aqui e 14 no gestor importavam
fixtures direto, e integrar o backend significaria editar cinquenta arquivos,
cada um com sua forma de buscar dado. A regra que evita a volta disso é de
lint, e vale nos dois apps: **nenhuma tela importa de `@marketize/fixtures`.**

O gestor tem o seu próprio funil, em [`apps/gestor/app/_dados/`](../../../gestor/app/_dados/README-fontes.md),
e não um módulo compartilhado: a diferença entre os dois não é de formato, é de
quem pode ver o quê.

## Três regras

**Toda função é `async`.** Hoje devolvem dado de memória e não precisariam ser
— mas a implementação real vai ao banco, e trocar síncrono por assíncrono
depois mudaria todo call site de novo. O custo de já serem assíncronas é um
`await`; o de não serem é a segunda migração.

**Devolvem tipos do domínio** (`@marketize/core/dominio`), nunca tipos daqui. É
o contrato, e ele sobrevive à morte das fixtures.

**Componente de cliente não chama daqui.** Estes módulos são `server-only` — o
build quebra se um `'use client'` alcançar um deles. Quem precisa do dado no
navegador recebe por prop, de um componente de servidor acima.

## Onde o `account_id` entra

Ainda não entra: as fixtures são de uma conta só. Quando o banco chegar, cada
função passa a abrir a sessão e usar `comContexto()` — e é por isso que elas
nascem assíncronas e server-only. O isolamento continua sendo do banco, não
daqui.
