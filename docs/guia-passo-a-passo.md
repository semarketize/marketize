# Guia passo a passo — o que só você pode fazer

*Para o beta de 20/10/2026. Atualizado em 11/10/2026, à noite.*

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

O OpenRouter é por onde o agente fala com os modelos de IA. Você coloca crédito lá, e cada conversa gasta um pouquinho.

1. Entre em [openrouter.ai](https://openrouter.ai) e crie a conta (dá para entrar com o Google).
2. **Colocar crédito:** clique na sua foto (canto superior direito) → **Credits** → **Add Credits**. Comece com **US$ 20**. Eles cobram 5,5% de taxa no cartão.
3. **Desligar a recarga automática** para começar, na mesma tela (**Auto Top-Up**: desligado). Assim o gasto nunca passa do que você colocou.
4. **Proibir que guardem as conversas:** foto → **Settings** → **Privacy**. Desligue qualquer opção que permita aos fornecedores **guardar** ou **treinar** com os seus dados (algo como *"Enable training"* ou *"Allow providers that may train on inputs"*). O código já pede isso em toda chamada; aqui é a segunda trava.
5. **Criar a chave:** foto → **Keys** → **Create Key**.
   - Nome: `marketize-producao`.
   - **Credit limit**: `15` (dólares). Se algo der errado, a chave para sozinha.
   - Clique em **Create** e **copie a chave na hora**: ela começa com `sk-or-` e aparece **uma vez só**.
6. Cole no `.env`, numa linha nova:

   ```
   OPENROUTER_API_KEY=sk-or-...a-chave-inteira...
   ```

7. Cole também na Hostinger, no site **`worker.semarketize.com`**, com o mesmo nome.

**Como saber que deu certo:** me avise, que eu rodo um teste que custa centavos e confirma.

---

## Parte 2 — O app de login do cliente, na Meta (20 minutos)

É o app em que o cliente clica em "Conectar com o Facebook" e autoriza a Marketize a cuidar dos anúncios dele. **Não é o app do WhatsApp.**

### 2.1 Achar o app e copiar as duas chaves

1. Entre em [developers.facebook.com/apps](https://developers.facebook.com/apps).
2. Clique no app de login. O app antigo usava o ID **4382828092045838**; se for esse, é ele.
3. No menu da esquerda: **Configurações do app** → **Básico**.
4. Confira se o **ID do app** é `4382828092045838`. **Já está no seu `.env`** — se o ID for outro, me avise.

5. Na mesma tela, em **Chave secreta do app**, clique em **Mostrar** (vai pedir a sua senha do Facebook) e copie. *Esta eu não consigo puxar do sistema antigo: ele guardava a chave no Supabase, que só mostra um resumo dela, nunca o valor.* Cole no `.env`:

   ```
   META_LOGIN_APP_SECRET=a-chave-secreta
   ```

6. **Troque três endereços que ainda apontam para o sistema antigo** (conferido pelo MCP da Meta em 12/10 — hoje eles levam para `marketize-app.lovable.app`, que a análise da Meta vai visitar):
   - **URL da Política de Privacidade:** `https://app.semarketize.com/privacidade`
   - **URL dos Termos de Serviço:** `https://app.semarketize.com/termos`
   - **URL de instruções para exclusão de dados** (pode aparecer como "Exclusão de dados do usuário"): `https://app.semarketize.com/privacidade`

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

**Para abrir a todos — pedir a análise da Meta** (depois do beta, com o fluxo funcionando): em **Revisão do app** → **Permissões e recursos**, clique em **Solicitar acesso avançado** só nas seis permissões da tabela. A Meta pede, para cada uma, um vídeo mostrando o uso (o cliente clicando em "Conectar com a Meta" e a campanha subindo) e um texto explicando por quê. Peça **só as seis**. O rascunho de análise que existe hoje no app (nunca enviado) tem umas setenta permissões marcadas — Threads, jogos, publicação no Instagram… Desmarque as outras antes de enviar: pedir o que o app não usa é o jeito mais comum de ter tudo recusado.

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

Sem isto, o PIX funciona em modo de teste e **não cobra de verdade**.

1. Crie a conta em [asaas.com](https://www.asaas.com) com o CNPJ da Marketize e envie os documentos que eles pedirem. A aprovação pode levar um ou dois dias, então comece cedo.
2. **Chave da API:** no menu, **Integrações** (ou **Minha conta** → **Integrações**) → **Gerar chave de API**. Copie:

   ```
   ASAAS_CHAVE=$aact_...a-chave...
   ```

3. **Webhook** (para o Asaas avisar quando o PIX for pago): em **Integrações** → **Webhooks** → **Adicionar**.
   - **URL:** `https://worker.semarketize.com/asaas`
   - **Token de autenticação:** gere um no terminal com `openssl rand -base64 32` e use o mesmo valor no `.env`:

     ```
     ASAAS_TOKEN_WEBHOOK=o-token-gerado
     ```

   - **Eventos:** marque os de **cobrança** (pagamento recebido, confirmado e vencido).
4. Coloque `ASAAS_CHAVE` e `ASAAS_TOKEN_WEBHOOK` na Hostinger, nos sites `app.semarketize.com` e `worker.semarketize.com`.

---

## Parte 7 — Criar as tabelas novas no banco (1 minuto)

*Em 11/10 eu mesmo apliquei as migrations 0005, 0006 e 0007 no banco de produção. Esta parte só volta a valer quando eu disser "tem migration nova".*

Toda vez que eu disser "tem migration nova", rode no terminal do VS Code:

```
pnpm db:migrate
```

**Como saber que deu certo:** a última linha diz que aplicou, sem a palavra *error*.

---

## Parte 8 — Publicar o que eu fiz (5 minutos)

Quando eu disser "pronto para publicar":

1. Me peça: **"faz o commit e o push"**. Eu salvo no GitHub com a descrição certa.
2. Na Hostinger, em cada site (`app`, `gestor`, `worker`) → **Node.js** → **Implantar** (ou **Rebuild**), para a Hostinger pegar a versão nova.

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
