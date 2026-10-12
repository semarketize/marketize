# ADR-0021 — O código sai pelo modelo aprovado, e o site ganha a segunda porta de cadastro

**Status:** Aceito · **Data:** 11/10/2026
**Emenda:** [ADR-0015](0015-entrada-por-codigo-e-sessao-que-renova.md) §1 (o resumo do código deixa de ser `unique`) e §3 (o limite de pedidos vai para o banco) · [ADR-0014](0014-identidade-cadastro-e-sessao.md) §3 (o cadastro deixa de nascer só do link do agente) · [ADR-0013](0013-o-whatsapp-e-o-produto.md) (o site passa a abrir conta; o produto continua sendo o agente)
**Emendado em 12/10/2026** — o login com o Google foi descontinuado. Ver a ressalva logo depois do parágrafo do botão.

## Contexto

Em 11/10/2026 o Marco pediu o sistema pronto para outras pessoas: entrar no portal com código pelo WhatsApp, cadastrar pelo site, e o agente subindo campanha. Três fatos apareceram no caminho, e cada um muda uma decisão anterior.

**1. Texto livre não chega a quem não falou com o agente nas últimas 24 horas.** O WhatsApp só entrega mensagem livre dentro da janela de 24 horas depois da última mensagem da pessoa. Fora dela, só sai **modelo aprovado** pela Meta. O `/entrar` mandava o link em texto livre — e quem abre o site para entrar quase sempre está fora da janela. O link simplesmente não chegava, e a tela dizia "o link já está no seu WhatsApp".

**2. O número digitado no site virava número de outro país.** A conversão de telefone (`paraE164`) foi escrita para o número que a Meta entrega, que já vem com o 55. Digitado no site, "(31) 99999-8888" virava `+31999998888` — um número da Holanda. O `/entrar` nunca achou ninguém por esse caminho.

**3. O WhatsApp guarda muitos celulares brasileiros sem o nono dígito.** O número de quem fala com o agente pode chegar como `+55 31 9999-8888`, enquanto a pessoa digita `+55 31 99999-8888`. Procurar só a grafia digitada faria um cliente "não ter conta".

O modelo `codigo_de_verificacao` já estava aprovado na conta do WhatsApp (categoria autenticação, pt_BR, botão "Copiar código", validade de 15 minutos) — conferido pela API em 11/10/2026.

## Decisão

### 1. Quem abre o site recebe código, não link

O `/entrar` e o `/criar-conta` mandam **seis números pelo modelo `codigo_de_verificacao`**. O modelo de autenticação da Meta não aceita link no corpo, então pelo site a entrada é por código. O link continua existindo: é o que o agente manda **dentro da conversa**, onde a janela está aberta.

As guardas do ADR-0015 §3 continuam todas, e moram juntas em `packages/db/src/codigos.ts`: cerco ao pedido por cookie, cinco tentativas contadas no banco com `update … returning`, comparação em tempo constante, queima compartilhada com o link, pedido fantasma para número sem conta, reenvio que mata o código anterior. Mais duas, que apareceram agora:

- **A falha é uma só.** Código errado, vencido, esgotado ou fantasma respondem igual. Um "tentativas esgotadas" que o fantasma nunca dissesse entregaria quem é cliente.
- **O envio acontece depois da resposta** (`after()` do Next). Esperar o envio faria quem tem conta esperar centenas de milissegundos a mais que quem não tem — e o cronômetro viraria o conferidor de clientes.

### 2. Número digitado tem função própria, e a busca aceita as duas grafias

`telefoneDigitado` assume Brasil quando não há código do país. `grafiasDoNumero` devolve o celular com e sem o 9, e a entrada procura as duas. O código vai para o número **como está no contato** — a grafia que a Meta reconhece.

No cadastro pelo site, a resposta da Meta ao envio traz o `wa_id` canônico, e é ele que o contato recebe. É o que faz a pessoa, quando mandar "oi" para o agente, ser reconhecida como a mesma pessoa e não virar um segundo contato.

### 3. O resumo do código não é `unique` (emenda ao ADR-0015 §1)

O ADR-0015 desenhou `resumo_do_codigo text unique`. Seis dígitos têm um milhão de valores: com mil linhas na tabela, a chance de dois códigos iguais passa de 40%, e o `unique` faria o segundo pedido estourar. O resumo leva o `id` da linha como sal — `sha256(id:código)` —, e a busca é sempre pelo `id`, que é o cerco. Unicidade não protegia nada ali.

### 4. O limite de pedidos sai da memória do processo (Risco 4 do ADR-0015)

Três pedidos por número a cada dez minutos e **dez por dia**, contados no banco e **sobre as duas grafias do celular**. O `Map` em memória valia por instância, e não valia de verdade. Contar só a grafia digitada também não valia: o número da verificação é regravado na grafia da Meta depois do envio, e a revisão de segurança mostrou que isso zerava o limite para quem tem celular antigo. Com o teto diário, adivinhar o código de alguém fica em no máximo 50 palpites por dia — cada pedido manda uma mensagem ao dono do número.

### 5. O site abre conta — e pede o mesmo que o link do agente

O `/criar-conta` deixa de ser andaime. A sequência: nome e e-mail → WhatsApp → código → negócio e **CPF ou CNPJ**. A conta nasce no fim, numa transação só, e só com o número provado. **O CPF continua obrigatório**, como no ADR-0014 §3 — decisão do Marco em 11/10/2026, entre manter o CPF e movê-lo para o primeiro pagamento: as duas portas pedem a mesma coisa, e `users` continua nunca existindo pela metade.

A verificação do número tem tabela própria (`verificacoes_de_telefone`), presa ao telefone e não a um contato: o número digitado só vira contato quando o cadastro termina. **Quem já é cliente e prova o número não ganha sessão**: recebe "esse número já tem conta" e vai para o `/entrar`. A entrada em conta existente tem uma porta só — uma segunda porta que abrisse sessão seria uma segunda chance de adivinhar o código de alguém (achado da revisão de segurança de 11/10/2026).

O botão do Google fica **escondido** até o login com o Google existir (falta a rota de retorno e as credenciais do Google). Um botão que responde "ainda não" é pior que nenhum botão.

> **Ressalva de 12/10/2026.** O Marco **descontinuou** o login com o Google: ele não vai existir. As portas continuam as duas deste ADR — o código pelo WhatsApp no site e o link do agente —, e nenhuma depende de conta de terceiro. O botão escondido, a propriedade `googleLigado` do `/criar-conta` e o componente `BotaoDoGoogle` de `packages/ui` saem do código; a remoção está na lista de lançamento do `tasks/todo.md`.

**O produto continua sendo o agente** (ADR-0013). A tela final do cadastro leva para a conversa, e o `/entrar` oferece as duas portas a quem não tem conta: o site e o agente.

## Consequências

### Positivas

- O código chega a quem está fora da janela de 24 horas — ou seja, a quase todo mundo que abre o site.
- Quem já é cliente consegue entrar pelo site, o que antes não acontecia por causa do número convertido errado.
- O limite de pedidos passa a valer com várias instâncias.

### Negativas e riscos

**Risco 1 — Cada código é uma mensagem de modelo, e modelo de autenticação é cobrado pela Meta.** No Brasil, alguns centavos por mensagem. Os limites por número contêm o abuso contra uma pessoa; um robô trocando de número a cada pedido não é contido por eles. Se aparecer, o próximo passo é limite por endereço de origem, que hoje não existe.

**Risco 2 — O nome de exibição do número foi recusado pela Meta** (guia, Parte 5). Enquanto não for aprovado, o código chega com o número, sem o nome "Marketize", e o volume diário de modelos pode ficar limitado.

**Risco 3 — Duas portas de cadastro são duas superfícies.** Mitigado por elas criarem o usuário pela mesma função (`criarUsuarioEConta`), dentro da transação de cada uma.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Continuar mandando o link em texto livre | Não chega fora da janela de 24 horas, que é o caso comum de quem abre o site |
| Modelo de utilidade com o link no corpo | Precisaria de aprovação nova da Meta, e link de entrada em mensagem de utilidade é o formato que a Meta mais recusa. O de autenticação já está aprovado |
| Mover o CPF para o primeiro pagamento | Recusado pelo Marco em 11/10/2026: exigiria afrouxar a regra que garante que `users` nunca existe pela metade |
| Manter o botão do Google com "ainda não disponível" | Promete o que não entrega no primeiro passo do cadastro |
