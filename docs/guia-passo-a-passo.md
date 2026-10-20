# Guia passo a passo — o que só você pode fazer

*Para o beta de 20/10/2026. Atualizado em 11/10/2026, à noite.*

> **Em 12/10:** as chaves estão nos três sites da Hostinger, o webhook do WhatsApp foi trocado do sistema antigo para `worker.semarketize.com/whatsapp` (pelo MCP da Meta), e o agente respondeu ao primeiro "oi". As Partes 3 e 4 estão **feitas**. Falta **colocar crédito no OpenRouter** (Parte 1, passo 2): a chave existe, mas sem crédito o agente só responde frases prontas.
>
> **O que já fiz por você em 11/10:** o ID do app de login (`4382828092045838`, o mesmo do app antigo) e a chave que protege os tokens (Parte 3) já estão no seu `.env`; as tabelas novas já foram criadas no banco de produção (Parte 7). **O que ainda é seu:** o segredo do app de login (Parte 2.1, passo 5), a chave do OpenRouter (Parte 1), e copiar as chaves para a Hostinger (Partes 2.5, 3 e 4).

Este guia é para quem nunca mexeu nesses painéis. Cada parte diz **onde clicar**, **o que copiar**, **onde colar** e **como saber que deu certo**. Os painéis mudam de nome de vez em quando: se um botão não estiver exatamente onde o guia diz, procure por um nome parecido. Se travar, me mande um print da tela.

As partes estão na ordem em que vale a pena fazer. As partes 1, 2 e 3 destravam o meu trabalho, então comece por elas.

---

## Antes de tudo: o que é o `.env` e o que é a Hostinger

- **`.env`** é um arquivo na pasta do projeto, no seu computador, com as senhas e chaves. Ele **nunca vai para o GitHub**. Abra no VS Code: na barra lateral esquerda, arquivo `.env`, na raiz da pasta Marketize.
- **Hostinger** é onde o sistema roda de verdade, na internet. Ela tem a **própria** lista de chaves, separada do `.env`. Toda chave nova vai **nos dois lugares**: no `.env` (para testar no seu computador) e na Hostinger (para funcionar no ar).

**Como colocar uma chave na Hostinger** (você vai repetir isso várias vezes):

1. Entre em [hpanel.hostinger.com](https://hpanel.hostinger.com).
2. Menu **Sites** → clique no site (por exemplo, `worker.semarketize.com`) → **Gerenciar**.
3. Procure **Node.js** e, dentro dele, **Variáveis de ambiente**.
4. **Adicionar variável**: no nome, o que está à esquerda do `=` no `.env` (por exemplo, `OPENROUTER_API_KEY`); no valor, o que está à direita.
5. Salve. A Hostinger reinicia o site sozinha.

> **Cuidado:** a lista da Hostinger é substituída inteira quando você salva. Confira se as chaves que já estavam lá continuam lá.

---

## Parte 0 — As suas diretrizes de campanha (o tempo que precisar)

O agente monta a campanha seguindo as **suas** regras. Escreva do seu jeito, como explicaria para um funcionário novo, e cole aqui na conversa. Não precisa ser bonito nem técnico. Responda pelo menos isto:

1. **O que o agente analisa** antes de propor uma campanha.
2. **Que objetivo escolher** em cada situação (mensagens no WhatsApp, alcance na região, visitas ao perfil, cadastros…) e por quê.
3. **Verba:** mínimo por dia ou por mês, e o que fazer quando a pessoa quer investir menos que isso.
4. **Público e região:** idade, raio, interesses — quando restringir e quando deixar aberto.
5. **O que desligar** na Meta (por exemplo, as melhorias automáticas que a Meta faz no criativo).
6. **O que o agente nunca pode fazer.**

Elas vão para o arquivo `packages/agents/knowledge/diretrizes-de-campanha.ts`. Ele já existe, com um rascunho que mostra a estrutura.

**A sua conta de teste não paga taxa:** o beta com você funciona sem PIX nem Asaas.

---

## Parte 1 — OpenRouter: a conta dos modelos de IA (15 minutos)

O OpenRouter é a "tomada" por onde o agente fala com a inteligência artificial. Você coloca crédito lá (em dólar, no cartão), e cada mensagem que o agente responde gasta uma fração de centavo. **Sem esta chave o agente só responde frases prontas e não monta campanha** — é a IA que entende o pedido do cliente.

**Você vai precisar de:** um cartão de crédito internacional e uns 15 minutos.

1. **Criar a conta.** Abra [openrouter.ai](https://openrouter.ai). No canto superior direito, clique em **Sign in** (Entrar) e escolha **Continue with Google** (continuar com o Google), com o seu e-mail da Marketize.
2. **Colocar crédito.** Depois de entrar, clique na **sua foto**, no canto superior direito. No menu que abre, clique em **Credits** (Créditos). Clique no botão **Add Credits** (Adicionar créditos), escreva **20** (são US$ 20, uns R$ 110) e pague com o cartão. O OpenRouter cobra cerca de 5,5% de taxa. US$ 20 dá para meses de beta.
3. **Deixar a recarga automática desligada.** Na mesma tela de Credits, procure **Auto Top-Up** (recarga automática). Se estiver ligada, desligue. Assim o gasto nunca passa do que você colocou.
4. **Proibir que guardem as conversas dos clientes.** Clique na sua foto → **Settings** (Configurações) → procure a seção **Privacy** (Privacidade). Desligue toda opção que fale em *training* (treinar) ou *logging* (guardar) — por exemplo *"Enable training and logging"*. O código já pede isso em toda chamada; aqui é a segunda trava.
5. **Criar a chave — a certa, não a de provisionamento.** Clique na sua foto → **Keys** (Chaves) → botão **Create Key** (Criar chave). Na mesma página existe uma segunda lista, **Provisioning API Keys**, logo abaixo. **Não é essa.** As duas começam com `sk-or-v1-` e são indistinguíveis ao olho, mas a de provisionamento só serve para administrar chaves: usada pelo agente, o OpenRouter responde `401 User not found` em toda mensagem, e o WhatsApp cai nas frases prontas sem dizer por quê. Foi o que aconteceu em 14/10/2026. Na janelinha que abre:
   - **Name** (nome): escreva `marketize-producao`.
   - **Credit limit** (limite de crédito): escreva `15`. É uma trava: se algo der errado, a chave para sozinha depois de US$ 15.
   - Clique em **Create** (Criar).
6. **Copiar a chave — atenção, ela aparece uma vez só.** Vai aparecer um texto comprido que começa com `sk-or-v1-`. Clique no botão de copiar ao lado dele (ou selecione o texto inteiro e aperte Cmd+C). **Não feche a janela antes de colar.** Se fechar sem copiar, não tem problema: apague essa chave e crie outra.
7. **Colar no `.env`.** No VS Code, abra o arquivo `.env` (barra lateral esquerda, na raiz da pasta Marketize). Vá até o **final do arquivo**: tem um bloco escrito **">>> COLE AQUI AS DUAS CHAVES <<<"**. Na linha `OPENROUTER_API_KEY=`, clique logo depois do `=` e cole (Cmd+V). Fica assim, tudo numa linha só, sem espaço e sem aspas:

   ```
   OPENROUTER_API_KEY=sk-or-v1-a-chave-inteira-aqui
   ```

8. Salve o arquivo (**Cmd+S**) e me avise. Eu levo a chave para a Hostinger e rodo um teste que custa centavos.

**Erros comuns:** colar com um espaço depois do `=`; colar só um pedaço da chave (ela é longa — confira que termina igual ao que aparecia na tela); colar a chave numa linha nova em vez de na linha que já existe.

---

## Parte 2 — O app de login do cliente, na Meta (20 minutos)

É o app em que o cliente clica em "Conectar com a Meta" e autoriza a Marketize a cuidar dos anúncios dele. **Não é o app do WhatsApp.** Na sua conta da Meta existem dois apps, e é fácil confundir:

| Nome do app | ID | Para quê |
|---|---|---|
| **App da Marketize** | `4382828092045838` | **Este.** O login do cliente |
| WABA MARKETIZE | `836703908824082` | O número do WhatsApp — não mexa nele aqui |

### 2.1 Copiar a chave secreta do app

*Esta eu não consigo puxar sozinho: o sistema antigo guardava a chave no Supabase, que só mostra um resumo dela, nunca o valor — e o MCP da Meta não entrega a chave.*

1. Abra [developers.facebook.com/apps](https://developers.facebook.com/apps) e entre com o seu Facebook.
2. Na lista de apps, clique em **App da Marketize** (confira o número **4382828092045838** embaixo do nome).
3. No menu da esquerda, clique em **Configurações do app** (pode aparecer como **App settings**) e depois em **Básico** (**Basic**).
4. No alto da página aparecem dois campos lado a lado: **ID do app** (`4382828092045838` — esse já está no seu `.env`) e **Chave secreta do app** (**App secret**), que aparece escondida com bolinhas.
5. Ao lado da chave secreta, clique em **Mostrar** (**Show**). O Facebook vai pedir a **sua senha do Facebook** — é normal, é uma proteção. Digite e confirme.
6. Agora aparece a chave: **32 letras e números misturados** (por exemplo, algo como `3f9a1c7e…`). Selecione o texto inteiro com o mouse e copie (Cmd+C).
7. **Colar no `.env`.** No final do arquivo `.env`, no mesmo bloco **">>> COLE AQUI <<<"**, na linha `META_LOGIN_APP_SECRET=`, clique logo depois do `=` e cole. Fica assim:

   ```
   META_LOGIN_APP_SECRET=as-32-letras-e-numeros
   ```

8. Salve (**Cmd+S**) e me avise.

**Nunca mande essa chave para ninguém** nem cole em outro lugar além do `.env` e da Hostinger: com ela, alguém se passa pelo app da Marketize.

**Aproveite que está nessa tela (Configurações do app → Básico) e troque três endereços** que ainda apontam para o sistema antigo, `marketize-app.lovable.app` (conferido pelo MCP da Meta em 12/10). A análise da Meta visita esses endereços. Apague o que está em cada campo e cole o novo:

- **URL da Política de Privacidade:** `https://app.semarketize.com/privacidade`
- **URL dos Termos de Serviço:** `https://app.semarketize.com/termos`
- **URL de instruções para exclusão de dados** (pode aparecer como "Exclusão de dados do usuário"): `https://app.semarketize.com/privacidade`

Role até o fim da página e clique em **Salvar alterações**.

### 2.2 Para onde o cliente volta depois do login — já resolvido

**Não precisa fazer nada aqui.** O app já tinha cadastrado `https://app.semarketize.com/instagram/callback` (do sistema antigo), e em 12/10 o portal passou a voltar exatamente por esse endereço.

*Só se um dia você quiser testar a conexão no seu computador:* em **Login do Facebook** → **Configurações** → **URIs de redirecionamento do OAuth válidos**, acrescente `http://localhost:3000/instagram/callback`.

### 2.3 Se o app usa "Facebook Login for Business"

1. Menu da esquerda: procure **Facebook Login for Business** → **Configurações** (ou **Configurations**).
2. Se existir uma configuração criada, copie o **ID da configuração** (um número) e cole no `.env`:

   ```
   META_LOGIN_CONFIG_ID=o-numero
   ```

3. Se **não** existir nenhuma, pule esta etapa: o código usa o login comum, que é o que o app antigo fazia.

### 2.4 As permissões — esta é a parte mais importante

> **Conferido pelo MCP da Meta em 12/10/2026: o app de login nunca passou pela análise da Meta.** Nenhuma das seis permissões abaixo tem acesso avançado — só `public_profile`, `email` e `openid` estão aprovadas. O app está publicado, mas "publicado" não é "aprovado". Na prática: **o login com essas permissões só funciona para quem tem papel no app** (você, e quem você adicionar como testador). Para o beta, isso basta — veja "testador" abaixo. Para abrir para qualquer pessoa, é preciso pedir a análise.

Para conferir você mesmo:

1. Menu da esquerda: **Revisão do app** → **Permissões e recursos**.
2. Procure cada uma da lista abaixo e veja o que aparece na coluna de acesso:

   | Permissão | Precisa estar |
   |---|---|
   | `ads_management` | Acesso avançado |
   | `ads_read` | Acesso avançado |
   | `business_management` | Acesso avançado |
   | `pages_show_list` | Acesso avançado |
   | `pages_read_engagement` | Acesso avançado |
   | `instagram_basic` | Acesso avançado |

**Para o beta — cada cliente vira testador do app** (é o que vale enquanto não houver acesso avançado):

1. Menu da esquerda: **Funções do app** → **Funções** → **Adicionar pessoas** → **Testadores**.
2. Digite o nome ou o e-mail do Facebook da pessoa.
3. A pessoa precisa aceitar o convite em [developers.facebook.com/requests](https://developers.facebook.com/requests). Mande o link para ela.

**Para abrir a todos — pedir a análise da Meta.** *Atualizado em 13/10/2026:* o que manter e o que excluir no rascunho, os textos para colar em cada permissão, o roteiro do vídeo e o que fazer antes de enviar estão em [`analise-do-app-da-meta.md`](analise-do-app-da-meta.md). O resumo, como estava: em **Revisão do app** → **Permissões e recursos**, clique em **Solicitar acesso avançado** só nas seis permissões da tabela. A Meta pede, para cada uma, um vídeo mostrando o uso (o cliente clicando em "Conectar com a Meta" e a campanha subindo) e um texto explicando por quê. Peça **só as seis**. O rascunho de análise que existe hoje no app (nunca enviado) tem umas setenta permissões marcadas — Threads, jogos, publicação no Instagram… Desmarque as outras antes de enviar: pedir o que o app não usa é o jeito mais comum de ter tudo recusado.

### 2.5 Colocar na Hostinger

As três chaves (`META_LOGIN_APP_ID`, `META_LOGIN_APP_SECRET` e, se existir, `META_LOGIN_CONFIG_ID`) vão nos sites **`app.semarketize.com`** e **`worker.semarketize.com`**.

---

## Parte 3 — A chave que protege os tokens dos clientes (2 minutos)

O token que a Meta devolve quando o cliente conecta dá acesso à conta de anúncio dele. Ele é guardado embaralhado no banco, e esta chave é o que embaralha.

**Eu já gerei a chave e coloquei no seu `.env`** (linha `CHAVE_DOS_TOKENS_META`). O que falta é seu:

1. Abra o `.env` no VS Code e copie o valor que está depois de `CHAVE_DOS_TOKENS_META=`.
2. Coloque **o mesmo** valor na Hostinger, nos sites `app.semarketize.com` e `worker.semarketize.com`, com o nome `CHAVE_DOS_TOKENS_META`.

> **Nunca troque esta chave depois que houver cliente conectado.** Com outra chave, os tokens guardados não abrem mais, e todo cliente teria de conectar de novo.

---

## Parte 4 — Ligar o WhatsApp de verdade (20 minutos)

Hoje o número recebe as mensagens, mas elas vão para um sistema antigo que não existe mais. O worker novo está no ar, só sem as chaves.

### 4.1 As chaves do worker

No site **`worker.semarketize.com`**, na Hostinger, confira se existem estas variáveis. Os valores estão no seu `.env`: copie de lá.

```
DATABASE_URL
WHATSAPP_APP_SECRET
WHATSAPP_VERIFY_TOKEN
WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_TOKEN
URL_DO_PORTAL
OPENROUTER_API_KEY
META_LOGIN_APP_ID
META_LOGIN_APP_SECRET
CHAVE_DOS_TOKENS_META
```

### 4.2 As chaves do portal

No site **`app.semarketize.com`**, acrescente estas, com os valores do `.env`:

```
URL_DO_PORTAL
WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_TOKEN
WHATSAPP_NUMERO_DO_AGENTE
META_LOGIN_APP_ID
META_LOGIN_APP_SECRET
CHAVE_DOS_TOKENS_META
```

`URL_DO_PORTAL` é o que faz a Meta devolver o cliente para o endereço certo depois do login — tem de ser exatamente `https://app.semarketize.com`.

### 4.3 Trocar o endereço do webhook

**Só depois da 4.1**: sem as chaves, o worker não responde, e a Meta recusa o endereço novo.

**Opção fácil:** me avise "pode trocar o webhook", que eu troco pela API.

**Ou, no painel:**

1. [developers.facebook.com/apps](https://developers.facebook.com/apps) → app **WABA MARKETIZE** → **WhatsApp** → **Configuração**.
2. Em **Webhook**, clique em **Editar**.
3. **URL de retorno:** `https://worker.semarketize.com/whatsapp`.
4. **Token de verificação:** o valor de `WHATSAPP_VERIFY_TOKEN` do `.env`.
5. **Verificar e salvar.**

**Como saber que deu certo:** mande "oi" do seu celular para o número da Marketize. O agente responde em poucos segundos.

---

## Parte 5 — O nome "Marketize" no WhatsApp (30 minutos, mais a espera da Meta)

A Meta recusou o nome de exibição. Enquanto ele não for aprovado, o envio fica limitado e as mensagens chegam sem nome, só com o número.

### 5.1 Pôr o site `semarketize.com` no ar

A causa provável da recusa é o domínio principal não ter site. O mais rápido é mandar quem abrir `semarketize.com` para a sua página que já existe (`lp.semarketize.com`):

1. Hostinger → **Domínios** → `semarketize.com` → **Redirecionamentos** (ou **Redirects**).
2. Redirecione `semarketize.com` e `www.semarketize.com` para `https://lp.semarketize.com`, tipo **301 (permanente)**.
3. Confira que a página mostra o nome **Marketize** e tem link para a política de privacidade.

**Como saber que deu certo:** abra `semarketize.com` no navegador; ele precisa abrir a página com o cadeado, sem aviso de segurança.

### 5.2 Reenviar o nome

1. [business.facebook.com](https://business.facebook.com) → **Configurações** → **Contas** → **Contas do WhatsApp** → Marketize → **Gerenciador do WhatsApp**.
2. **Números de telefone** → clique no número → aba **Perfil**.
3. Em **Nome de exibição**, clique em **Editar**, escreva **Marketize** e envie.
4. A resposta da Meta costuma chegar em um a três dias.

---

## Parte 6 — Asaas: receber a taxa por PIX (40 minutos, mais a aprovação da conta)

*Atualizada em 13/10/2026.* O código da cobrança está pronto: quando alguém que paga responde **SIM** a uma proposta, o agente manda o PIX da taxa em três mensagens (o valor, o código para copiar e o QR), e a campanha sobe sozinha quando o PIX cai. Se a campanha não subir, a taxa é devolvida pelo próprio sistema. **Falta só a sua conta no Asaas.** Sem a chave, quem não é isento ouve que a cobrança ainda não está ligada, e nada é cobrado.

**O que eu já deixei pronto no seu `.env`:** a linha `ASAAS_CHAVE=` vazia, esperando a chave; a linha `ASAAS_BASE=` apontando para o **sandbox** (o Asaas de teste, sem dinheiro de verdade); e o `ASAAS_TOKEN_WEBHOOK=` **já preenchido** com um código que eu gerei. Você não precisa gerar nada.

### 6.1 Testar primeiro no sandbox (recomendado, 15 minutos)

1. Crie uma conta de teste em [sandbox.asaas.com](https://sandbox.asaas.com). Não pede documento.
2. No menu, **Integrações** → **Chave de API** → **Gerar chave**. Copie e cole no `.env`, depois do `=` da linha `ASAAS_CHAVE=`. Salve (**Cmd+S**).
3. Ainda em **Integrações** → **Webhooks** → **Adicionar**:
   - **URL:** `https://worker.semarketize.com/asaas`
   - **Token de autenticação:** abra o `.env`, copie o valor que está depois de `ASAAS_TOKEN_WEBHOOK=` e cole aqui.
   - **Eventos:** marque os de **cobrança** (pagamento recebido, confirmado e vencido).
4. **Ponha as três na Hostinger**, nos sites `worker.semarketize.com` **e** `app.semarketize.com` — `ASAAS_CHAVE`, `ASAAS_BASE` e `ASAAS_TOKEN_WEBHOOK`. O caminho no painel está na Parte 10; eu não consigo fazer isso por você, porque a API da Hostinger só sabe substituir o conjunto inteiro de variáveis de um site.
5. Me avise quando terminar. Eu faço o teste com uma conta que **não** é isenta: proposta, SIM, PIX de mentira pago no painel do sandbox, campanha subindo — e acompanho pelo banco e pelo log do worker.

### 6.2 Virar a chave para produção (20 minutos)

*Atualizada em 20/10/2026.* O sandbox já passou: proposta, SIM, PIX, campanha subindo. O que falta é trocar a chave — e eu reduzi a sua parte ao mínimo que a Hostinger e o Asaas me deixam.

**Passo 1 — a chave de produção (no Asaas, 2 minutos).**
Entre em [asaas.com](https://www.asaas.com) com a conta do CNPJ já aprovada. Menu **Integrações** → **Chave de API** → **Gerar chave**. Copie.

**Passo 2 — o `.env`, aqui no VS Code (1 minuto).**

1. Abra o arquivo `.env` na raiz do projeto.
2. Na linha `ASAAS_CHAVE=`, apague a chave antiga e cole a nova.
3. Encontre a linha `ASAAS_BASE=` e **apague a linha inteira**. Sem ela o sistema usa o Asaas de verdade.
4. Salve (**Cmd+S**). Não mexa no `ASAAS_TOKEN_WEBHOOK` — ele continua o mesmo nos dois ambientes.

**Passo 3 — o webhook (um comando, 10 segundos).**
No terminal do VS Code:

```
pnpm --filter @marketize/pagamento preparar-asaas
```

Ele confere a chave, diz de quem é a conta, cadastra o webhook com a URL, o token e os cinco eventos certos, e avisa se você trocou chave e base ao contrário. **Não precisa abrir a tela de webhooks do Asaas.** Rodar de novo não duplica nada.

O que você deve ler:

```
Ambiente: PRODUÇÃO (dinheiro de verdade)
Conta no Asaas: <o nome da sua empresa>
Webhook criado (...) em https://worker.semarketize.com/asaas
```

Se aparecer `Ambiente: sandbox`, a chave que você colou é a de teste — volte ao passo 1.

**Passo 4 — a Hostinger: duas edições, num site só (5 minutos).**
Em [hpanel.hostinger.com](https://hpanel.hostinger.com) → **Sites** → **worker.semarketize.com** → **Node.js** → **Variáveis de ambiente**:

1. `ASAAS_CHAVE` → cole a chave de produção.
2. `ASAAS_BASE` → **apague a variável** (o ícone de lixeira na linha dela).
3. Clique em **Reiniciar** (ou **Restart**) no painel do Node.js.

**Passo 5 — tire o Asaas do portal (2 minutos). Importante.**
No mesmo painel, agora em **app.semarketize.com** → **Node.js** → **Variáveis de ambiente**, **apague as três**: `ASAAS_CHAVE`, `ASAAS_BASE` e `ASAAS_TOKEN_WEBHOOK`. Depois **Reiniciar**.

> **Por que tirar, se o guia antes dizia para pôr.** O portal tem uma tela antiga de "Subir campanha" que cria uma cobrança e **nenhum código transforma essa cobrança em campanha** (ADR-0020, registro de 13/10, item 9). Com chave de sandbox isso era inofensivo. Com chave de produção, seria dinheiro de verdade entrando sem nada sendo entregue — exatamente o que o ADR-0009 §6 proíbe. Sem a chave, o portal cai no andaime, que não move dinheiro e grita no log. **A cobrança de verdade mora no worker, na conversa, que é onde o PIX e a campanha andam juntos.**

**Passo 6 — me avise.** Eu confiro no banco e no log que a primeira cobrança real nasceu, foi paga e subiu a campanha, e te digo o que vi.

> **A trava que continua valendo:** chave de produção com `ASAAS_BASE` de sandbox não funciona, e chave de sandbox sem `ASAAS_BASE` **cobra gente de verdade**. As duas andam juntas, e o comando do passo 3 recusa as duas combinações erradas antes de qualquer dinheiro se mover.

---

## Parte 7 — Criar as tabelas novas no banco (1 minuto)

*Em 11/10 eu mesmo apliquei as migrations 0005, 0006 e 0007 no banco de produção, e em 13/10 a 0008 e a 0009 (a cobrança na conversa). Esta parte só volta a valer quando eu disser "tem migration nova".*

Toda vez que eu disser "tem migration nova", rode no terminal do VS Code:

```
pnpm db:migrate
```

**Como saber que deu certo:** a última linha diz que aplicou, sem a palavra *error*.

---

## Parte 8 — Publicar o que eu fiz (nada para você fazer)

*Atualizada em 20/10/2026.* **A publicação é automática e você não precisa clicar em nada.** Os três sites estão ligados à branch `main` do GitHub com implantação automática: todo envio para a `main` dispara o build dos três, e em uns dois minutos está no ar.

O que isso quer dizer na prática:

1. Me peça: **"faz o commit e o push"**. Eu salvo no GitHub e envio para a `main`.
2. Eu acompanho os três builds pela API da Hostinger e te digo quando terminaram, com o número do commit que está no ar.

> **Por que isso já deu confusão.** Eu trabalho numa branch separada (`fase-3/agente-com-ia`), e commit nela **não publica nada** — só o que chega na `main` publica. Em 20/10 havia 19 commits parados na branch, e coisas que pareciam quebradas em produção já estavam consertadas aqui. Quando você pedir publicação, eu levo para a `main` e confiro.

---

## Parte 9 — O teste que só você faz (no celular, 15 minutos)

Na ordem, com a sua conta de anúncio de verdade e **verba mínima** (R$ 10 por dia):

- [ ] Mandar "oi" para o número. O agente responde.
- [ ] Dizer "quero anunciar". Chega o link de cadastro. Fazer o cadastro.
- [ ] **Me avisar o e-mail que você usou**, para eu marcar a sua conta como isenta de taxa (é um comando meu, com registro de quem fez).
- [ ] No computador, abrir `app.semarketize.com/entrar`, digitar o seu número e **entrar com o código de 6 números** que chega no WhatsApp.
- [ ] Num navegador anônimo, abrir `app.semarketize.com/criar-conta` e fazer um cadastro de teste com **outro** número (de alguém da família, com permissão). O código chega no WhatsApp desse número.
- [ ] O agente manda o link de conexão. Clicar em **Conectar com a Meta** e autorizar.
- [ ] Pedir a campanha por texto ("quero anunciar o bolo de pote, R$ 10 por dia"). O agente pergunta o que faltar e manda a proposta.
- [ ] Responder **SIM**. Sua conta de teste não paga taxa.
- [ ] A campanha aparece no seu **Gerenciador de Anúncios** da Meta, ligada, e o aviso chega no WhatsApp.
- [ ] Repetir pedindo por **áudio**, e mandando uma **foto** pela conversa.
- [ ] Perguntar "como estão meus anúncios?". O agente responde com os números.

**Me mande print de qualquer passo que não fizer o que está escrito.**

---

## Parte 10 — As variáveis que faltam na Hostinger (10 minutos)

Estas duas eu não consigo pôr no lugar: a API da Hostinger só sabe **substituir o conjunto inteiro** de variáveis de um site, o que exigiria eu reescrever também as nove que já estão lá — e um erro em qualquer uma derruba o site. Pelo painel você acrescenta uma de cada vez, sem tocar nas outras. É mais seguro assim.

**O caminho, igual para os dois sites:** entre na [Hostinger](https://hpanel.hostinger.com) → **Sites** → clique no site → no menu da esquerda, **Node.js** → aba **Variáveis de ambiente** → botão **Adicionar variável**.

### 10.1 No site `worker.semarketize.com` — a chave nova do OpenRouter

A que está lá é a de provisionamento, que não faz o agente pensar (Parte 1, passo 5). A nova já está no seu `.env`.

1. No VS Code, abra o `.env` e procure a linha que começa com `OPENROUTER_API_KEY=`. Copie **tudo o que vem depois do `=`**, da primeira letra à última.
2. Na Hostinger, no site `worker.semarketize.com`, procure `OPENROUTER_API_KEY` na lista. Clique no lápis (editar), apague o valor antigo, cole o novo e salve.
3. Clique em **Implantar** (ou **Rebuild**) para o worker subir com a chave nova.

### 10.2 No site `app.semarketize.com` — a porta do revisor da Meta

Duas variáveis novas, que só existem enquanto a análise do app durar (`docs/analise-do-app-da-meta.md`, seção 5.5). Os valores estão no seu `.env`, no bloco "Porta do revisor da Meta".

| Nome | Valor |
|---|---|
| `REVISOR_TOKEN` | o que está no `.env`, depois do `=` |
| `REVISOR_TELEFONE` | `+5500000000001` |

Depois de salvar as duas, clique em **Implantar**. Para conferir, abra num navegador anônimo o endereço `app.semarketize.com/entrar/revisor-meta/` seguido do token: tem de abrir a tela **Conectar a conta de anúncios** já logado, sem pedir código. Se cair na tela de entrar, alguma das duas variáveis saiu diferente do `.env` — um espaço a mais no começo ou no fim é o erro comum.

**Quando a análise terminar, apague as duas.** Sem elas a porta deixa de existir.

---

## Parte 11 — O DNS da página da feira (5 minutos, e é o último passo dela)

**A página já está no ar.** Ela foi publicada na Hostinger, o build passou, e ela responde certo no servidor. O que falta é uma linha no Cloudflare, e essa eu não consigo fazer: o DNS do `semarketize.com` está lá, e eu não tenho acesso.

**Por que ela ainda não abre.** Existe um registro curinga (`*`) no Cloudflare que pega qualquer subdomínio que não tenha registro próprio e manda para um lugar que não responde — por isso `finc.semarketize.com` devolve **erro 522** hoje. Um registro só para o `finc` tem prioridade sobre o curinga e resolve.

### O que fazer

1. Entre no [Cloudflare](https://dash.cloudflare.com) → clique em **semarketize.com** → **DNS**.
2. Clique em **Add record** e preencha exatamente assim:

   | Campo | Valor |
   |---|---|
   | Type | `CNAME` |
   | Name | `finc` |
   | Target | `finc.semarketize.com.cdn.hstgr.net` |
   | Proxy status | **DNS only** (a nuvem **cinza**, não a laranja) |
   | TTL | Auto |

3. Salve.

> **A nuvem tem de ficar cinza.** É assim que o `app`, o `gestor` e o `worker` estão configurados. Com a nuvem laranja o Cloudflare passa a atender no lugar da Hostinger, e o certificado de segurança da página não consegue ser emitido — o sintoma é o cadeado quebrado, ou um erro 526.

### Depois de salvar

O endereço leva de **2 a 30 minutos** para começar a funcionar. Quando funcionar, me avise: o certificado de segurança (o cadeado) é emitido sozinho pela Hostinger assim que o endereço apontar para lá, e eu confiro se saiu. Se não sair em uma hora, eu peço a emissão de novo — é um clique do meu lado.

**Como saber que deu certo:** abra `https://finc.semarketize.com` no celular. Tem de aparecer a primeira pergunta — "Primeiro, como a gente te chama?" — com o logotipo em cima.

### Enquanto isso, duas coisas sobre a página

**Onde os leads caem hoje.** Num arquivo no servidor, `/home/u255142883/leads/finc.jsonl`, uma linha por pessoa. Isso é provisório e combinado: o destino final (a tabela no banco e o CRM no painel) a gente decide depois da feira, e nenhum lead se perde no caminho — o arquivo já guarda o telefone no formato que o banco vai querer.

**O endereço do QR.** Se o material da feira for impresso com `finc.semarketize.com`, ele só funciona depois do passo acima. Faça o registro **antes** de mandar imprimir, e teste no seu próprio celular.

---

## Parte 12 — Fazer os leads da feira caírem no banco (10 minutos)

**O que está acontecendo hoje:** a página `finc.semarketize.com` está no ar e funcionando, mas os leads caem num **arquivo** no servidor, não no banco. Por isso eles ainda não aparecem no painel.

Isso foi feito de propósito: um lead é alguém de pé num corredor de feira que não volta, então a página nunca recusa um cadastro por causa de banco. Agora é hora de ligar o banco — e os leads que já estiverem no arquivo **não se perdem**, eu trago todos.

São três passos. Os dois primeiros são um comando cada, no terminal do VS Code.

---

### Passo 1 — Criar as tabelas novas (1 minuto)

No terminal do VS Code, rode:

```
pnpm db:migrate
```

**O que vai aparecer:** algumas linhas, e no fim uma dizendo quantas migrations foram aplicadas. Devem entrar a **0010**, a **0011** e a **0012** — as três que estavam esperando.

**Deu certo se:** a última linha diz `OK` e não aparece a palavra `error`.

> **O que esse comando faz, em português:** cria no banco as três tabelas onde os leads vão morar, e cria dois "crachás" de acesso novos. O crachá da página da feira é o mais fechado que existe no sistema: ele só sabe criar lead. Explico no passo 2 por que isso importa.

---

### Passo 2 — Gerar a senha da página da feira (1 minuto)

No mesmo terminal:

```
pnpm senha:captacao
```

**O que vai aparecer:** uma caixa com uma linha longa começando em `postgresql://`. Essa linha é o endereço com senha que a página da feira vai usar para falar com o banco.

**Copie essa linha inteira agora.** Ela aparece uma vez só — não fica salva em lugar nenhum.

Guarde também no seu gerenciador de senhas, por garantia.

> **Por que a página tem uma senha só dela.** Os três sites (app, gestor, worker) usam uma senha que enxerga o banco inteiro. A página da feira é pública — qualquer pessoa do mundo alcança ela. Se alguém invadisse aquele servidor com a senha dos outros, leria toda a sua carteira de clientes.
>
> Com a senha nova, o que essa pessoa conseguiria fazer é: **criar lead**. Só isso. Eu testei uma por uma — ela não lê os leads (nem os que ela mesma criou), não lê contas, não lê conversas, não lê cobranças, não lê a auditoria, e não consegue trocar de crachá. O banco recusa.

---

### Passo 3 — Colar a senha na Hostinger (5 minutos)

1. Entre na [Hostinger](https://hpanel.hostinger.com).
2. **Sites** → clique em **`finc.semarketize.com`**.
3. No menu da esquerda, **Node.js**.
4. Aba **Variáveis de ambiente**.
5. Botão **Adicionar variável**:
   - **Nome:** `DATABASE_URL`
   - **Valor:** a linha que você copiou no passo 2
6. **Salvar**.
7. Volte para a aba principal do Node.js e clique em **Implantar** (ou **Rebuild**).

Espere uns dois minutos até terminar.

> **Atenção, e esse é o único jeito de errar feio aqui:** não copie a `DATABASE_URL` que está nos outros sites. Aquela é a que enxerga tudo. Usar ela aqui desfaz justamente a proteção do passo 2. Use **só** a linha que o comando do passo 2 imprimiu.

---

### Passo 4 — Me avisar

Me diga "fiz os três passos". Eu então:

- confiro no banco se a conexão está funcionando;
- trago para a tabela qualquer lead que tenha caído no arquivo enquanto isso;
- e te digo quando o painel estiver pronto para você ver a lista.

---

### Uma coisa que ainda não aparece, e por quê

A tela do CRM (**Marketing → Leads** no painel) está pronta e testada, mas o `gestor.semarketize.com` publica a partir da branch `main`, e o código está em `fase-3/agente-com-ia`.

Então ela aparece quando essa branch for para a `main` — o que leva junto todo o trabalho das últimas semanas. **Me diga quando quiser que eu prepare isso**, porque vale a gente olhar o que mais vai no pacote antes de apertar o botão.

---

### Se der errado

| O que aconteceu | O que fazer |
|---|---|
| O passo 1 diz `error` | Me mande a mensagem inteira. Não tente de novo. |
| O passo 2 diz que o papel não existe | O passo 1 não funcionou. Rode ele de novo e me avise. |
| A página da feira parou de abrir | Me avise na hora. Ela volta tirando a variável `DATABASE_URL` que você acabou de pôr — sem ela a página funciona, só volta a gravar no arquivo. |
| Fiz um cadastro de teste sem querer | Me avise. **Não existe botão de apagar lead** (foi decisão de desenho: exclusão passa por um caminho que registra quem apagou). Eu removo pelo banco. |

---

## Parte 13 — O agendador do PIX (5 minutos, e é o último pendente do dinheiro)

*Criada em 20/10/2026, quando a chave de produção do Asaas entrou.*

Há uma porta no worker, `/tarefas/lembretes`, que faz três coisas que ninguém mais faz:

- manda o **lembrete do minuto 20**, quando o PIX está perto de vencer;
- **expira** a cobrança não paga depois de 30 minutos;
- **mata o QR Code** da cobrança expirada no Asaas.

Essa porta está de pé e protegida (eu conferi: ela responde `401` sem token, que é o certo). **Falta só alguém bater nela de minuto em minuto** — e esse alguém é o agendador da Hostinger. Sem ele, o QR do PIX continua pagável para sempre, muito depois de o prazo ter passado.

> **Por que isso ficou urgente só agora.** Com o sandbox, um PIX pagável para sempre era dinheiro de mentira. Com a chave de produção, é dinheiro de verdade entrando depois do prazo — o caso que o sistema já sabe devolver, mas que é melhor não acontecer.

**O que fazer:**

1. Em [hpanel.hostinger.com](https://hpanel.hostinger.com), vá em **Hospedagem** → o plano → menu **Avançado** → **Tarefas Cron** (*Cron Jobs*).
2. **Adicionar nova tarefa cron.**
3. Em **Tipo de comando**, escolha **Comando personalizado** (ou *Custom command*).
4. Em **Comando**, cole a linha abaixo, trocando `COLE_O_TOKEN_AQUI` pelo valor que está no seu `.env`, na linha `TAREFAS_TOKEN=` (copie o que vem depois do `=`, sem espaços):

```
curl -fsS -X POST -H "Authorization: Bearer COLE_O_TOKEN_AQUI" https://worker.semarketize.com/tarefas/lembretes
```

5. Em **Intervalo**, escolha **personalizado** e use: `*/5 * * * *` — a cada cinco minutos. Se o painel só oferecer opções prontas, escolha a de **5 minutos**.
6. Salve e **me avise**. Eu confiro na próxima cobrança que o lembrete saiu e que a expiração rodou.

**Como saber que deu certo sem esperar um PIX:** o painel mostra a saída da última execução. A nossa porta responde com uma linha curta de `ok`. Se aparecer `token recusado`, o token foi colado errado — é o erro mais comum, e costuma ser um espaço no fim.

| Se aparecer | O que significa |
|---|---|
| `token recusado` | O token do comando é diferente do da Hostinger. Copie de novo do `.env`, sem espaços. |
| `503` ou `indisponível` | A variável `TAREFAS_TOKEN` saiu do site `worker.semarketize.com`. Me avise. |
| Nada, saída vazia | A tarefa não rodou ainda. Espere cinco minutos. |
