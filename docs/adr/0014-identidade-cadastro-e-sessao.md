# ADR-0014 — Identidade, cadastro e sessão

**Status:** Aceito · **Data:** 02/10/2026
**Emendado em 03/10/2026** — §8: quem ainda não se cadastrou **não é um usuário**, é um contato. Separação de tabela, e ela é o que permite `users` nunca existir pela metade.
**Emendado em 04/10/2026** — §4: o link deixa de ser a única porta. O [ADR-0015](0015-entrada-por-codigo-e-sessao-que-renova.md) acrescenta o código de seis dígitos pelo WhatsApp, faz a renovação de sessão deixar de ser promessa, e recusa o teto absoluto por decisão.
**Emenda:** `PRD.md` premissa 1 (derrubada), RF-01 e RF-57 (substituídos) · `ADR-0002` (o isolamento ganha a camada de identidade que faltava)

## Contexto

O ADR-0013 move o produto para o WhatsApp, e isso quebra a identidade que o projeto tinha.

O schema da Fase 0 identifica usuário por **e-mail** (`users.email text not null`) e não tem telefone em lugar nenhum. O PRD assume "1 usuário : 1 conta". A RF-01 prevê cadastro com e-mail e senha, e a RF-57 — acrescentada em 01/10 — prevê recuperação de senha.

Nada disso serve a um produto onde a pessoa chega por uma mensagem. E uma pergunta precisa de resposta antes de qualquer linha: **como o agente garante que a campanha sobe na conta certa, com os criativos certos, sem misturar com outro cliente?**

## Decisão

### 1. No WhatsApp, o número é a identidade

A mensagem chega com o número já verificado pela Meta — ela o validou quando a pessoa registrou o WhatsApp. O webhook entrega `wa_id` e `contacts[0].profile.name`, então **nome e telefone chegam de graça na primeira mensagem**, sem pedir nada.

Não existe tela de entrada no WhatsApp. Não existe senha. A pessoa fala, e já está identificada.

### 2. A conversa é livre; o cadastro é exigido para agir

O MND promete que o agente é gratuito e que só paga quem investe. Isso vale desde a primeira mensagem: o agente responde dúvida, explica como funciona, opina sobre o negócio — **sem pedir nada**.

O cadastro aparece quando a pessoa quer algo que mexe na conta: briefing, plano, campanha. Aí o agente manda o link.

A ordem importa. Pedir CPF antes de provar qualquer valor é o passo em que se perde quem ainda não decidiu.

### 3. O cadastro vem por link, pré-preenchido

Campos: **nome, e-mail, telefone, nome da empresa, CPF e CNPJ**. Nome e telefone chegam prontos, do §1 — sobram e-mail, empresa e documento.

**CPF obrigatório, CNPJ opcional.** Boa parte do público é informal, e o Asaas aceita um campo só: `name` e `cpfCnpj` são os obrigatórios para criar cliente lá. O `externalReference` do Asaas guarda o nosso `account_id`, que é o que mantém os dois lados ligados sem consulta por nome.

Cadastrar completo de uma vez — em vez de pedir documento só na primeira cobrança — é decisão do Marco, tomada para que o Asaas funcione de forma automatizada desde o início e para que assinaturas e produtos pagos futuros já encontrem o cliente registrado. O custo está no Risco 2.

### 4. O portal entra por link mágico, e a sessão não expira na cara da pessoa

Sem senha. Dois caminhos até o link:

- O agente manda, quando aponta para alguma coisa.
- A pessoa digita **o próprio número** no site, e o link chega na conversa que ela já usa.

O mecanismo:

```
servidor sorteia código aleatório (≥128 bits de CSPRNG)
  → guarda só o resumo criptográfico, com validade, finalidade e marca de uso
  → manda o link na conversa
  → ao abrir: confere existência, validade e uso, cria a sessão, QUEIMA o código
  → redireciona na hora para endereço limpo
```

Quatro regras que não são opcionais:

| Regra | Por quê |
|---|---|
| Validade de 15 minutos, uso único | O link **é** uma credencial |
| Amarrado à finalidade | Link para conectar conta não serve para ver cobrança |
| Só o resumo no banco | Banco vazado não entrega link utilizável |
| Troca por sessão e redireciona | Tira o código do histórico do navegador e do cabeçalho que o navegador conta a terceiros |

A sessão **renova a cada uso**. Quem abre o portal uma vez por mês nunca mais vê tela de entrada — que é o ponto, porque reidentificação constante é o que faz esse público desistir.

> **Emenda de 04/10/2026 — isto era promessa, e não estava implementado.** O `valeRenovar` existia em `packages/auth/src/selo.ts` sem nenhum chamador: o Next só deixa gravar cookie em Server Action ou Route Handler, e a leitura acontece no layout, que é componente de servidor. O [ADR-0015](0015-entrada-por-codigo-e-sessao-que-renova.md) §4 move a renovação para o middleware e passa a assinatura do selo para Web Crypto, que é o que permite rodar ali.
>
> **E a sessão não tem teto absoluto** — decisão do Marco em 04/10/2026, tomada depois de o risco ser apresentado. Enquanto houver uso, ela não morre de velhice. Isso torna o parágrafo seguinte a **única** contenção, e não um conforto a mais.

**Ação sensível pede link novo**: desconectar a conta de anúncios, mudar dado de cobrança. É o que impede que um celular emprestado vire estrago.

> **Emenda de 04/10/2026 — isto passou a ser bloqueante.** As finalidades `conectar_conta` e `revisar_briefing` existem em `FinalidadeDoLink` e **nenhuma tela as usa**, porque nenhuma tela de ação sensível foi construída. Enquanto for assim, uma sessão imortal só consegue *ver*. No dia em que desconectar a conta de anúncios ou alterar dado de cobrança ganhar tela, aquela tela exige link novo antes de executar — não a sessão corrente. Sem teto de sessão, é aqui que o risco é contido. Registrado em `tasks/todo.md`.

**O painel do gestor não entra nisso.** Operador enxerga todas as contas; ali continuam e-mail e senha, com segundo fator. O PRD já separa as duas superfícies (RF-02).

A tela que pede o número responde **sempre a mesma coisa**, exista a conta ou não: senão o site vira um conferidor de quem é cliente da Marketize. E tem limite de tentativas por número, para ninguém encher o WhatsApp de outra pessoa de links.

### 5. Um usuário pode ter vários negócios

Dono de duas lojas fala pelo mesmo número. A premissa 1 do PRD — "1 usuário : 1 conta" — **cai**, e com ela a forma da tabela `users`, que hoje tem `account_id` como coluna única. Passa a existir uma tabela de ligação entre usuário e conta.

**Isso cria um passo de escolha, e o passo de escolha é onde a campanha sobe na conta errada.** A contenção é de produto, não de banco:

> **O agente nomeia o negócio em toda ação que envolve dinheiro.** Nunca "confirma?", sempre "confirma subir R$ 500 na **Padaria Souza**?".

### 6. As cinco camadas que impedem misturar clientes

Quatro delas já existiam no código desde a Fase 0 e nunca tinham sido escritas. Estão aqui porque são a resposta à pergunta do Contexto.

**Camada 1 — a conta nunca vem da conversa.** Chega mensagem do número X; **o nosso código** resolve de quem é e só então chama o modelo. O modelo não escolhe conta, não recebe conta como parâmetro e não tem como trocar: quando ele entra, a conta já está fixada.

**Camada 2 — o banco recusa o resto.** `comContexto()` em `packages/db/src/contexto.ts` é o único caminho para dado de cliente. Ele aplica `set local role` e grava os claims da transação, e as políticas leem `current_account_id()` **de lá — nunca de coluna que a aplicação passa**.

**Camada 3 — esquecer o contexto quebra, não vaza.** O papel de conexão `marketize_app` é `noinherit` e não tem permissão própria. Query fora do `comContexto` recebe *permission denied*. A falha é fechada: o erro possível é não funcionar.

**Camada 4 — o contexto morre com a transação.** `set local` é descartado no fim e não sobra para a próxima requisição que pegar a mesma conexão do pool — que é exatamente como um cliente herdaria o contexto de outro em servidor compartilhado.

**Camada 5 — o modelo não tem mão.** Ferramentas somente-leitura, e ele emite *intenção* (ADR-0004). Pedido em texto livre não vira escrita; o banco recusaria de qualquer jeito.

### 7. A única janela de papel amplo, e ela é curta

O webhook do WhatsApp chega **sem sessão**: ninguém está autenticado ainda. Ele roda como papel `sistema` **apenas para descobrir de quem é o número**, e troca para `cliente` com o `account_id` resolvido antes de qualquer outra coisa.

É a única passagem de papel amplo no produto. Regras: função própria, que não faz mais nada; nunca lê dado de negócio; e grava em `audit_log`.

### 8. Contato e usuário são coisas diferentes

**Acrescentado em 03/10/2026, depois de o problema aparecer no código.**

O §1 diz que o número é a identidade, e o §2 que a conversa é livre antes do
cadastro. As duas coisas juntas produzem um instante em que sabemos o telefone
e mais nada — e a primeira implementação resolveu isso criando um `users` com
e-mail nulo, esperando o cadastro chegar.

Marco reclamou, e tinha razão. A reação natural é exigir o cadastro mais cedo,
e isso **não resolve**: a janela incompleta não fica entre "cadastro opcional"
e "obrigatório", fica entre a primeira mensagem e o cadastro preenchido.
Enquanto o agente conversar antes — que é o que sustenta "o agente é grátis" —
a janela existe.

O que resolve é a separação:

| | O que é | O que exige |
|---|---|---|
| `contatos` | Um número que falou com o agente | Telefone. Só |
| `users` | Uma pessoa cadastrada | Nome, e-mail e documento, sempre |

Com ela, `email` volta a ser obrigatório, `nome` passa a ser, e cliente sem
CPF é recusado pelo banco. E some `cadastro_completo_em`: **um `users` existir
é o cadastro estar completo.** Estado que não existe não é esquecido num
`where`.

`concluirCadastro` liga os dois numa transação só — usuário, negócio, vínculo
e o contato apontando para o usuário. Usuário sem conta é exatamente o estado
que esta separação existe para abolir, então ele não pode voltar pela porta de
uma falha no meio.

O link mágico aponta para o **contato**, não para o usuário: o primeiro link
que existe é o de cadastro, mandado para quem ainda não é usuário. Como todo
usuário tem um contato, a referência serve aos dois casos.

**Ganho que não era o objetivo:** a régua de reativação (RF-39) só alcançava
quem se cadastrou e não rodou campanha. Com `contatos` e `ultimo_contato_em`,
ela passa a alcançar quem **conversou e não se cadastrou** — que é o furo
maior do funil e não tinha onde ser registrado.

## Consequências

### Positivas

- Some a senha do caminho do cliente — e com ela o reuso de senha, a senha fraca, e a recuperação por e-mail, que é um link mágico com passos a mais no pior momento.
- O Asaas fica automatizado desde a primeira cobrança: o cliente já existe lá com documento.
- O isolamento ganha a camada que faltava, e as quatro que já existiam ficam escritas.
- O risco de conta errada fica nomeado, com contenção declarada.

### Negativas e riscos

**Risco 1 — Troca de chip.** Quem assumir o número recebe os links. Vale para qualquer sistema que use telefone como identidade. **O estrago é limitado por como o dinheiro anda:** a verba nunca passa pela Marketize e o PIX é pago dentro do banco da própria pessoa. Um invasor não desvia dinheiro — no máximo cria campanha que ele mesmo teria de pagar.

**Risco 2 — O cadastro completo antes de agir custa gente.** Pedir CPF, CNPJ e e-mail de uma vez é mais fricção do que pedir por partes. Decisão do Marco, tomada depois de eu sinalizar o custo; atenuada por três coisas: a conversa é livre antes, o formulário chega pré-preenchido, e o pedido só aparece quando a pessoa já quis fazer alguma coisa.

**Risco 3 — O link é uma credencial em trânsito.** Contido pelas quatro regras do §4. O que sobra é o aparelho — e quem tem o aparelho já tem a conversa com o agente, então o link não amplia a superfície além do que o canal já dá.

**Risco 4 — Mudar `users` é mexer na fundação.** A tabela de ligação e o telefone entram numa migration nova, com RLS e teste de isolamento, e a Fase 0 já tem o aparato para provar que não vazou.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| E-mail e senha (RF-01, como estava) | Cada link que o agente mandasse esbarraria numa senha que a pessoa não lembra. E a recuperação por e-mail acaba sendo link mágico de qualquer forma, por um canal que esse público usa menos |
| Código de seis dígitos por SMS | Um passo a mais que o link, custo por mensagem, e o SMS é o canal mais visado por fraude de interceptação. O WhatsApp já está ali e é criptografado ponta a ponta. **Revisto em 04/10/2026:** as três objeções eram do *canal*, não do código. Pelo WhatsApp nenhuma se sustenta, e existe um caso que o link não cobre — pessoa no computador com o WhatsApp no celular. Código pelo WhatsApp entra no [ADR-0015](0015-entrada-por-codigo-e-sessao-que-renova.md); código por SMS continua recusado |
| Link mágico com senha opcional depois | Dois caminhos de autenticação para manter e testar desde o primeiro dia, e a senha fraca volta pela porta dos fundos |
| Cadastro só na primeira cobrança | Menor fricção, mas deixa o Asaas sem cliente registrado e adia o cadastro formal que produtos pagos futuros vão precisar |
| Um número, um negócio | Mais simples e sem o passo de escolha — mas não atende o dono de duas lojas, que é caso real no público-alvo |
