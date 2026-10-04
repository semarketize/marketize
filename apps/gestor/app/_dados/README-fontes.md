# Os módulos de dado das telas do gestor

Mesma fronteira do app do cliente, e as [três regras](../../../cliente/app/_dados/README-fontes.md)
valem iguais: toda função é `async`, devolve tipos de `@marketize/core/dominio`,
e componente de cliente recebe por prop porque estes módulos são `server-only`.

## O que muda em relação ao cliente

**O escopo é a carteira, não a conta.** Lá `conta()` devolve a conta da sessão;
aqui `contas()` devolve todas, e as funções por conta recebem o id. Não dá para
reaproveitar os módulos do outro app: a diferença não é de formato, é de quem
pode ver o quê.

**`cursos.ts` é o oposto do homônimo.** No cliente a função filtra por
publicado; aqui devolve o catálogo inteiro, rascunhos incluídos — é esta a tela
onde o curso é escrito.

**A trilha de auditoria nunca é filtrada por quem olha.** Um operador que não
visse as próprias ações na trilha teria onde esconder uma.

## Onde o papel entra

Ainda não entra. Quando o banco chegar, estas funções abrem a sessão e usam
`comContexto()` com o papel `operador` — que no RLS lê qualquer conta e escreve
pouca coisa. É por isso que elas nascem assíncronas e server-only.

`contas/[id]/dados.ts` continua existindo e continua sendo o único lugar que
resolve "qual conta é": ele chama daqui e aplica o `notFound()`. Sete telas
fazendo `contas().find()` seriam sete lugares para esquecer o filtro.
