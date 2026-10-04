# ADR-0015 — Entrada por código, ao lado do link, e a sessão que renova de verdade

**Status:** Aceito · **Data:** 04/10/2026
**Emenda:** `ADR-0014` §4 (o link deixa de ser a única porta; a promessa de renovação passa a ser cumprida, e o teto absoluto é recusado por decisão)

## Contexto

O ADR-0014 §4 fixou o link mágico como a porta única do portal do cliente: código de 32 bytes na URL, 15 minutos, uso único, amarrado à finalidade, só o resumo no banco. Está construído e funciona.

A tabela de alternativas daquele ADR rejeitou "código de seis dígitos", e vale reler **o que** ela rejeitou:

> | Código de seis dígitos por SMS | Um passo a mais que o link, custo por mensagem, e o SMS é o canal mais visado por fraude de interceptação. O WhatsApp já está ali e é criptografado ponta a ponta |

As três objeções são **do canal**, não do código. Pelo WhatsApp nenhuma delas se sustenta: a mensagem já sai de qualquer forma, então não há custo adicional; não há o problema de interceptação de SMS; e o "passo a mais" só é pago por quem escolhe digitar em vez de tocar. O que o ADR-0014 recusou foi SMS. Código pelo WhatsApp é outra proposta.

**E existe um caso que nenhuma quantidade de link resolve: a pessoa está no computador e o WhatsApp está no celular.** Tocar no link no celular abre o portal no celular — não no navegador onde ela estava trabalhando. Para quem quer olhar as métricas numa tela grande, o link é um beco sem saída, e a única saída é digitar algo.

Um segundo caso, menor mas real: o link toca e abre no navegador *interno* do WhatsApp. A sessão nasce ali e não existe no navegador principal do aparelho. Quem fecha aquela janela perdeu a sessão sem entender por quê.

## Decisão

### 1. Uma linha, duas chaves

Link e código são **o mesmo direito de entrar**, então moram no mesmo registro e qualquer resgate queima os dois.

```sql
links_magicos
  id                uuid primary key default gen_random_uuid()   -- já existe
  resumo            text not null unique      -- já existe: sha256 do código de 32 bytes
+ resumo_do_codigo  text unique               -- sha256 dos 6 dígitos; nulo fora de 'entrar'
+ tentativas        smallint not null default 0
  expira_em         timestamptz not null      -- já existe: 15 min, um prazo para os dois
  usado_em          timestamptz               -- já existe: queima compartilhada
```

Dois registros independentes criariam o caso em que a pessoa digita o código, entra, e o link continua válido na conversa dela pelos 15 minutos restantes. Uma linha com duas chaves não tem esse estado.

**Não há coluna nova para identificar o pedido:** o `id` serve, porque ele não autoriza nada sozinho — precisa do código junto. E uuid v4 tem 122 bits, então não é enumerável.

**Só a finalidade `entrar` ganha código.** As outras três de `FinalidadeDoLink` — `cadastro`, `conectar_conta`, `revisar_briefing` — nascem de iniciativa do agente, e não existe tela onde digitar o código delas: quem vai se cadastrar não tem conta para pedir código, e as duas sensíveis são confirmações dentro de uma sessão já aberta. Dar código a elas seria criar uma chave curta sem fechadura.

### 2. Seis dígitos, numéricos, pelo WhatsApp

O link carrega 256 bits de entropia e por isso não precisa de nada em volta: adivinhar é impossível por construção. **Seis dígitos têm cerca de 20 bits** — um milhão de possibilidades. A diferença não é de grau, é de categoria, e tudo no §3 existe para compensá-la.

Numérico e não alfanumérico. Alfanumérico sem caracteres ambíguos ganharia uns 11 bits, e custaria a confusão entre `O` e `0` num público que o PRD descreve com baixa maturidade digital. O modelo mental aqui é o código do banco: teclado numérico, nada para interpretar. Os 11 bits são comprados de volta pelo limite de tentativas, que é mais barato e mais verificável.

**Um campo, não seis caixinhas.** `inputMode="numeric"` com `autoComplete="one-time-code"` — é o que faz o celular oferecer o código sem a pessoa trocar de app. Seis caixinhas quebram o colar e atrapalham leitor de tela.

### 3. As cinco guardas, e a quarta é a que se esquece

| Guarda | Como | O que impede |
|---|---|---|
| **Cerco ao pedido** | Cookie `httpOnly` com o `id` da linha, 15 min. Sem ele a tela volta para `/entrar` | Ver abaixo — é a guarda decisiva |
| **Cinco tentativas** | `update … set tentativas = tentativas+1 where id = ? and usado_em is null returning` | Força bruta nos 20 bits. Atômico: conferir antes e incrementar depois deixa dez requisições paralelas passarem todas |
| **Tempo constante** | `codigosConferem`, que já existe em `links.ts` | Descobrir o código byte a byte pelo tempo de resposta |
| **Queima compartilhada** | Mesma linha, mesmo `usado_em` | Link ainda válido depois de o código ter sido usado |
| **Pedido fantasma** | Número sem conta **também** recebe cookie, com um uuid que não aponta para linha nenhuma | Que o cookie, ou o redirecionamento, vire o conferidor de quem é cliente da Marketize |
| **Reenviar invalida o anterior** | O pedido novo marca `usado_em` no antigo antes de nascer | Que "reenviar" multiplique as cinco tentativas. Ver abaixo |

**Por que reenviar tem de matar o código anterior.** Sem isso, as cinco tentativas são por *registro* e reenviar cria um registro novo: vinte reenvios dariam cem tentativas, e o limite viraria decoração. Pior, haveria N códigos vivos ao mesmo tempo contra o mesmo pedido, e a chance de acerto por palpite multiplicaria por N. O limite de 3 pedidos por 10 minutos por número contém parte disso, mas ele é o limite errado para esse ataque — e, hoje, é o que está em memória de processo (Risco 4).

**Por que o cerco não é opcional.** Sem ele, a tela teria só o campo do código, e cada palpite seria testado contra *todos* os códigos ativos do sistema ao mesmo tempo. Com mil clientes com código válido naquele minuto, a chance de um palpite acertar o código de **alguém** é 1 em mil; em cinco tentativas, cerca de 1 em 200. Entrar na conta de um cliente qualquer com 1 em 200 de chance.

Com o cerco, o atacante só pode tentar contra o pedido que ele mesmo abriu. Para atacar a conta de outra pessoa ele teria de disparar uma mensagem de WhatsApp para a vítima primeiro — ruidoso, rastreável — e então acertar 1 em 1.000.000 com cinco chances.

**Por que o fantasma não é preciosismo.** O ADR-0014 §4 exige que a tela de entrada responda sempre a mesma coisa, exista a conta ou não, e o invariante está no CLAUDE.md porque o vazamento já apareceu uma vez na verificação (status 500 para quem tem conta, 200 para quem não tem). Se o cookie fosse gravado só quando a conta existe, todo esse cuidado cairia no primeiro `document.cookie`. Com o fantasma, quem não tem conta vê a mesma tela, digita, e as cinco tentativas falham exatamente como falhariam com código errado.

### 4. A sessão renova — e agora de verdade

O ADR-0014 §4 diz, em letras: *"A sessão **renova a cada uso**. Quem abre o portal uma vez por mês nunca mais vê tela de entrada."* **O código nunca fez isso.** O `valeRenovar` existe em `packages/auth/src/selo.ts` e não tem nenhum chamador; `app/_dados/sessao.ts` registra o motivo — o Next só deixa gravar cookie em Server Action ou Route Handler, e a leitura acontece no layout, que é componente de servidor.

A renovação passa a morar no **middleware**, que é a única camada que roda antes de toda requisição e pode gravar cookie.

Isso tem um custo que precisa estar escrito: o middleware do Next roda no runtime de borda, onde `createHmac` do `node:crypto` não existe. **A assinatura do selo passa para Web Crypto** (`crypto.subtle`, HMAC-SHA256), que funciona nos três lugares onde este código roda — Node, borda e Cloudflare Workers. `selar` e `abrir` ficam assíncronos. A mudança é contida em `packages/auth`, com os 14 testes que já existem.

| | Valor |
|---|---|
| Validade | 30 dias |
| Renovação | ao passar da metade (15 dias), em middleware |
| Teto absoluto | **nenhum** |

### 5. Sem teto absoluto, e a condição que isso cria

Enquanto a pessoa usar, a sessão não morre de velhice. **Decisão do Marco, tomada depois de eu apresentar o risco:** celular vendido, perdido ou emprestado mantém acesso indefinido.

O risco é real e hoje é pequeno, por uma razão que não é mérito do desenho: **não existe tela de ação sensível.** As finalidades `conectar_conta` e `revisar_briefing` estão declaradas em `FinalidadeDoLink` e nunca foram usadas por nenhuma tela. Uma sessão imortal consegue *ver*; não consegue desconectar a conta de anúncios nem trocar dado de cobrança, porque esses controles não foram construídos.

**Então a condição é esta, e ela é bloqueante:** no dia em que desconectar a conta de anúncios ou alterar dado de cobrança ganhar tela, aquela tela exige **link novo** antes de executar — não a sessão corrente. É o que o ADR-0014 §4 já prometia ("ação sensível pede link novo"), e sem teto de sessão ela deixa de ser conforto e passa a ser a única contenção. Registrado em `tasks/todo.md` no lugar onde será cobrado.

## Consequências

### Positivas

- Quem está no computador consegue entrar. Era o caso sem saída, e nenhuma melhoria do link o resolveria.
- A promessa de renovação do ADR-0014 §4 deixa de ser texto e passa a ser comportamento.
- O selo em Web Crypto roda nos três runtimes, e some uma incompatibilidade que ia aparecer no deploy da Cloudflare de qualquer forma.
- O contador de tentativas fica no banco, que é onde ele funciona com várias instâncias.

### Negativas e riscos

**Risco 1 — Vinte bits.** Um código de seis dígitos é adivinhável se qualquer uma das cinco guardas falhar. A mais frágil é o cerco, porque depende de um cookie: navegador que bloqueia cookie não consegue usar o código. Esse caso cai de volta no link, que continua funcionando — mas a tela precisa dizer isso, em vez de falhar sem explicar.

**Risco 2 — Duas portas para a mesma sessão são duas superfícies para testar.** Mitigado por elas compartilharem o registro e a queima: o que é único é único para as duas, por construção, não por convenção.

**Risco 3 — Sessão sem teto.** Descrito no §5, com a condição que o contém. Vale notar o que o ADR-0014 já havia observado sobre o estrago possível: a verba nunca passa pela Marketize e o PIX é pago dentro do banco da própria pessoa, então o acesso indevido não desvia dinheiro.

**Risco 4 — O limite de pedidos por número continua errado.** Os 3 pedidos por 10 minutos vivem num `Map` na memória do processo (`app/_dados/entrar.ts`). Em Workers cada instância tem o seu, então o limite vale por instância e não de verdade. Precisa de Durable Object ou KV, e é item separado — **não** entra nesta mudança, mas fica declarado porque a entrada por código aumenta o valor de quem queira abusar dela.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Só o link, como está | Não resolve quem está no computador com o WhatsApp no celular, que é o caso que motivou esta decisão |
| Código sem cerco ao pedido | 1 em 200 de entrar na conta de alguém qualquer em cinco tentativas. É o erro clássico desse mecanismo |
| Oito dígitos em vez de seis | Ganha 6,6 bits e perde o reconhecimento imediato do padrão de banco. Com cinco tentativas, os seis dígitos já dão 1 em 200.000 — o gargalo não é o tamanho |
| Alfanumérico sem ambíguos | Mais 11 bits, ao custo de `O` contra `0` num público de baixa maturidade digital |
| Dois registros, um por forma | Cria o estado em que o link sobrevive ao uso do código |
| Renovar num Route Handler chamado pelo cliente | Depende de JavaScript e de a pessoa estar com a aba aberta. O middleware não depende de nenhum dos dois |
| Manter `node:crypto` e usar Node runtime no middleware | Experimental no Next, e não resolve o Cloudflare Workers. Web Crypto funciona nos três sem condicional |
| Teto absoluto de 180 dias | Recusado pelo Marco. Registrado no §5 com a condição que substitui a contenção |
