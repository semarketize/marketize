# A análise do app da Meta — o que manter, o que excluir, e o que colar

*Escrito em 13/10/2026, a partir do que o painel da Meta mostrou nesse dia pelo MCP. Complementa o [guia passo a passo](guia-passo-a-passo.md), Parte 2.*

**Qual app:** só o **App da Marketize** (`4382828092045838`), o do login do cliente. O **WABA MARKETIZE** (`836703908824082`), que manda e recebe o WhatsApp, não precisa de análise: ele só fala pelo número da própria Marketize, e já funciona.

**Por que a análise importa:** sem ela, só quem tem papel no app (administrador ou testador) consegue conectar a conta de anúncios. Com ela, qualquer cliente conecta.

---

## 1. O que manter e o que excluir

O rascunho que está no painel tem cerca de 70 permissões, quase todas de um app antigo. Pedir permissão que o app não usa é o motivo mais comum de recusa: o revisor procura no vídeo onde cada uma aparece, e não acha.

### Manter — e pedir **acesso avançado**

São as seis que o código pede no login (`packages/ads/src/oauth.ts`), mais um recurso:

| Permissão | Para que o produto usa |
|---|---|
| `ads_management` | Criar, ligar, pausar e retomar a campanha, o conjunto, o criativo e o anúncio na conta de anúncios do cliente; procurar a cidade para o público |
| `ads_read` | Ler os números da campanha (gasto, alcance, conversas) para responder "como estão meus anúncios?" e para o painel |
| `business_management` | Listar as contas de anúncios que pertencem ao portfólio empresarial do cliente, e não só as pessoais |
| `pages_show_list` | Listar as Páginas do cliente para ele escolher qual anuncia |
| `pages_read_engagement` | Ler o endereço da Página e qual Instagram está ligado a ela; é pré-requisito do `ads_management` |
| `instagram_basic` | Ler a conta do Instagram e os últimos posts, para o cliente escolher qual vira anúncio |
| **Marketing API Access Tier** (*Ads Management Standard Access*) | Sair do limite de uso de desenvolvimento da API de anúncios. A Meta só libera depois de um histórico de chamadas sem erro — o próprio painel mostra quanto falta. Peça quando o painel deixar |

Mantenha também **`public_profile`**: vem com todo login e não passa por análise.

### Um login só: o do Facebook

O cliente **não** precisa entrar com o Instagram separado. O Instagram que anuncia é o **Instagram profissional ligado à Página** — e é por isso que o criativo exige os dois juntos (ADR-0012). Entrando com o Facebook e escolhendo a Página, o `instagram_basic` já lê a conta e os posts dela.

- **Instagram Public Content Access** serve para ler conteúdo público de **outras** contas (busca por hashtag, perfil de concorrente). Os posts do próprio cliente não precisam dele. Pedir sem usar é motivo de recusa.
- As **`instagram_business_*`** são de outro caminho: o login direto com o Instagram, para contas sem Página. Não é o nosso — o anúncio da Meta exige a Página.

### Excluir do rascunho

Todo o resto. Em especial, porque são as que mais aparecem:

- **WhatsApp:** `whatsapp_business_messaging`, `whatsapp_business_management` — moram no outro app.
- **Instagram por outros caminhos:** todas as `instagram_business_*` (são do login do Instagram, que não usamos), `instagram_manage_comments`, `instagram_manage_insights`, `instagram_manage_messages`, `instagram_manage_contents`, `instagram_content_publish`, `instagram_manage_engagement`, `instagram_manage_upcoming_events`, `instagram_shopping_tag_products`, as de conteúdo de marca (`instagram_branded_content_*`) e de criadores (`instagram_creator_marketplace_discovery`), e **Instagram Public Content Access**.
- **Página além do necessário:** `pages_manage_posts`, `pages_manage_engagement`, `pages_manage_metadata`, `pages_manage_ads`, `pages_read_user_content`, `pages_messaging`, `pages_utility_messaging`, `pages_user_locale`, `pages_user_timezone`, `pages_user_gender`, `read_insights`, `publish_video`.
- **Outros produtos:** todas as `threads_*`, `catalog_management`, `leads_retrieval`, `marketing_messages_messenger`, `paid_marketing_messages`, `facebook_branded_content_ads_brand`, `facebook_creator_marketplace_discovery`, `manage_fundraisers`, `manage_app_solution`, **Human Agent**, **Meta oEmbed Read** e **Business Asset User Profile Access**.
- **`email`:** o produto não lê o e-mail do Facebook (o e-mail vem do cadastro). Pode tirar.

> **Se a Meta recusar a criação do anúncio por falta de permissão** no primeiro teste real, o erro diz qual falta. Aí ela volta para a lista — não antes.

---

## 2. Antes de enviar — nesta ordem

1. **A página de exclusão de dados no ar.** Ela está pronta no código (`/exclusao-de-dados`) e entra no ar com o próximo envio para o GitHub.
2. **Trocar o endereço de exclusão no painel.** Hoje ele aponta para `/privacidade`. Troque para `https://app.semarketize.com/exclusao-de-dados` (**Configurações do app** → **Básico** → **URL das instruções de exclusão de dados**). A política e os termos já apontam para o domínio certo.
3. **Verificar o e-mail de contato** do app (`semarketize@gmail.com`): o painel mostra que ainda não está verificado. Há um aviso em **Configurações do app** → **Básico** com o link para verificar.
4. **A primeira campanha real** (L4 do `tasks/todo.md`). A Meta exige que cada permissão tenha sido **usada** pelo app nos últimos dias — o passo que o painel chama de *teste de API* só fica verde depois disso. Conectar a sua conta, escolher o post e subir a campanha usa as seis.
5. **Gravar o vídeo** (seção 3).
6. **Limpar o rascunho** (seção 1) e **colar os textos** (seção 4). O painel hoje recusa o envio dizendo que há um envio anterior em análise; o histórico está vazio, então o que trava é esse rascunho. Limpo, o botão de enviar libera.
7. **O questionário de uso de dados** (seção 6) — é uma declaração sua, como responsável pelo app.

Eu faço os passos 2, 6 e o preenchimento do 7 pelo seu Chrome, com você olhando, se você quiser. O clique final de enviar é seu, ou meu com o seu OK.

---

## 3. O roteiro do vídeo (uns 3 minutos)

**Um vídeo só serve para as seis permissões** — no formulário de cada uma, envie o mesmo arquivo. O revisor quer ver, na tela, o momento em que cada permissão é pedida e o momento em que ela é usada.

**Como gravar:** no Mac, **Cmd+Shift+5** → **Gravar a tela inteira**. Grave no computador, em `app.semarketize.com`, com o WhatsApp Web aberto ao lado. Fale ou escreva em inglês: o revisor pode não ler português. O jeito mais simples é colar, antes de cada cena, um cartão de texto em inglês — as frases estão abaixo de cada cena.

| # | O que mostrar | Cartão em inglês |
|---|---|---|
| 1 | O WhatsApp: você escreve "quero anunciar" para o agente, e ele responde mandando o link para conectar | *Marketize is an AI marketing agency for local businesses. The client talks to our agent on WhatsApp and is sent a link to connect their Meta ad account.* |
| 2 | O link abre `app.semarketize.com/ativar/conectar`, e você clica em **Conectar com o Facebook** | *The client opens our portal and clicks "Connect with Facebook".* |
| 3 | A janela da Meta mostrando as permissões pedidas — **pare uns segundos aqui** | *Facebook Login asks for ads_management, ads_read, business_management, pages_show_list, pages_read_engagement and instagram_basic.* |
| 4 | De volta ao portal: a escolha da conta de anúncios e da Página | *business_management and ads_management list the ad accounts the client owns; pages_show_list lists their Pages so they choose which one advertises.* |
| 5 | A tela mostrando o Instagram ligado à Página | *pages_read_engagement reads the Page location and the linked Instagram account.* |
| 6 | No WhatsApp: o agente mostra a lista numerada dos últimos posts, e você responde "1" | *instagram_basic reads the client's recent Instagram posts so they pick which one becomes the ad.* |
| 7 | A proposta no WhatsApp (verba, prazo, público, taxa) e você respondendo **SIM** | *The agent shows the full proposal, including the budget cap. Nothing is created until the client replies YES.* |
| 8 | A mensagem "a campanha está no ar" e o **Gerenciador de Anúncios** aberto, mostrando a campanha criada | *ads_management creates the campaign, ad set, creative (from the chosen post) and ad in the client's own ad account, with a lifetime budget equal to what the client approved.* |
| 9 | No WhatsApp: "como estão meus anúncios?" e a resposta com os números | *ads_read reads the campaign insights so the client can follow results in plain language.* |
| 10 | No WhatsApp: "PAUSAR" e a resposta; a campanha pausada no Gerenciador | *ads_management also lets the client pause and resume the campaign from the chat.* |

---

## 4. Os textos para colar

O formulário de cada permissão pede **como o app usa** a permissão. Cole o texto em inglês da permissão correspondente.

**`ads_management`**

> Marketize manages Meta ad campaigns for small local businesses (restaurants, clinics, shops) on their behalf. After the business owner connects their Facebook account and chooses an ad account, our app uses ads_management to create a campaign, ad set, ad creative and ad in the owner's own ad account, always with a lifetime budget equal to the amount the owner approved in writing; to read the budget back and confirm it before activating anything; to search location keys for the audience; and to pause or resume the campaign when the owner asks. Every write is triggered by an explicit confirmation from the owner ("YES", "PAUSE", "RESUME"). The ad account stays owned by the client; we never move or hold their ad spend.

**`ads_read`**

> We use ads_read to read the insights (spend, reach, impressions, clicks and messaging conversations started) of the campaigns our app created in the client's ad account, so the business owner can ask "how are my ads doing?" on WhatsApp and see the numbers in plain language, and so our portal shows the results of each campaign. We only read campaigns that our app created for that client.

**`business_management`**

> Many small businesses own their ad account inside a Meta business portfolio rather than as a personal account. We use business_management only to list the ad accounts available to the business owner who connected, so they can choose which one our app manages. We do not create, edit or delete anything in the business portfolio.

**`pages_show_list`**

> After connecting, the business owner chooses which Facebook Page their ads run under. We use pages_show_list to list the Pages the owner manages, so they can pick one. The chosen Page is used as the identity of the ads we create for them.

**`pages_read_engagement`**

> We use pages_read_engagement to read two fields of the Page the owner chose: its location, to target the ads around the business address, and its linked Instagram business account, which our ads use as the Instagram identity together with the Page. It is also a prerequisite of ads_management.

**`instagram_basic`**

> We use instagram_basic to read the Instagram business account linked to the owner's Page and to list its most recent posts (caption, media type and permalink). The owner picks one of those posts in the chat, and our app uses it as the creative of the ad, so the ad keeps the post's likes and comments. We never post, comment or send messages on Instagram.

**Marketing API Access Tier (*Ads Management Standard Access*)**

> Marketize is an agency platform: each client is a different local business with its own ad account, and our app creates and reads campaigns in those accounts as described in ads_management and ads_read. We need standard access to serve clients beyond our own team's ad accounts, with the rate limits a growing number of clients requires.

---

## 5. Instruções para quem analisa (cole no campo de instruções de teste)

> Marketize is used through WhatsApp: the business owner talks to our agent, and the agent sends links to our portal (https://app.semarketize.com) when a web step is needed, such as connecting the Meta ad account. Signing in to the portal uses a one-time code sent to the owner's WhatsApp number, so the screencast shows the complete flow end to end: the chat, the Facebook Login dialog with the requested permissions, choosing the ad account and Page, choosing an Instagram post, the proposal and the owner's confirmation, the campaign created in Ads Manager, the results question and the pause command. Nothing is written to the ad account without the owner's explicit confirmation. Privacy policy: https://app.semarketize.com/privacidade — Data deletion instructions: https://app.semarketize.com/exclusao-de-dados

> **Se o revisor pedir acesso para testar:** ele não recebe o código do WhatsApp, e é por isso que o vídeo mostra tudo. Se mesmo assim pedirem, me avise antes de responder — a saída segura é uma conta de demonstração com entrada própria, que eu construo; não dê o código de uma conta de verdade.

---

## 6. O questionário de uso de dados

O painel pergunta, para cada permissão, se os dados são usados só para o que o app faz, se são vendidos ou repassados, e por quanto tempo ficam guardados. **As respostas são uma declaração sua.** O que é verdade hoje, pelo código e pela política:

- os dados são usados **só para prestar o serviço** ao próprio cliente que conectou;
- **não são vendidos** nem repassados para publicidade de terceiros;
- o token de acesso fica **cifrado** no banco, e só o servidor o abre;
- o cliente pede a exclusão pelo WhatsApp ou pelo botão de ajuda, com resposta em até 15 dias (`/exclusao-de-dados`);
- a guarda segue a política de privacidade, §8.

Se alguma pergunta não couber nisso, me mostre antes de responder.

---

## 7. Permissões para funções que ainda não existem

**Não peça agora.** Cada permissão pedida precisa aparecer no vídeo, em uso; pedir para "depois" é o jeito mais comum de ter tudo recusado — inclusive as seis que importam. Quando a função existir, abre-se uma análise nova só com o que ela usa, e as aprovadas continuam aprovadas.

| Função futura | Permissão que ela vai pedir |
|---|---|
| Responder comentários dos anúncios e posts pelo agente | `pages_manage_engagement`, `pages_read_user_content`, `instagram_manage_comments` |
| Ler os números do Instagram orgânico (alcance dos posts) para o plano | `instagram_manage_insights`, `read_insights` |
| Anúncio de cadastro (formulário da Meta) e os contatos indo para o agente | `leads_retrieval`, `pages_manage_ads`, `pages_manage_metadata` |
| Responder o Direct do Instagram e o Messenger | `instagram_manage_messages`, `pages_messaging`, `Human Agent` |
| Publicar no feed pelo agente (criativo premium, Q7) | `instagram_content_publish`, `pages_manage_posts` |
| Anunciar produtos de catálogo (loja) | `catalog_management` |
| Ver concorrentes por hashtag e perfil público | **Instagram Public Content Access** |

---

## 8. A primeira campanha de teste — e o vídeo, gravados juntos

A campanha de teste é o que faz o passo *teste de API* de cada permissão ficar verde, e o vídeo é a gravação dela. Fazendo os dois de uma vez, uma tarde resolve.

**O que precisa estar pronto antes** (conferido em 13/10):

- [ ] **Crédito no OpenRouter.** A conta da chave que está no `.env` e na Hostinger mostra **US$ 0** de crédito e **nenhum limite de gasto**. Sem crédito, o agente responde com frases prontas e não monta a proposta. Ponha o crédito **na mesma conta da chave** (US$ 10 sobram para o teste) e um limite de US$ 15 na chave.
- [ ] **O segredo do app de login na Hostinger** (`META_LOGIN_APP_SECRET`, no site `app.semarketize.com`) — guia, Parte 2.5. Sem ele, o botão "Conectar com o Facebook" diz que a conexão não está ligada.
- [x] **A conta isenta:** "Decor Colors", pelo número 75 99201-0016. Isenta não paga taxa, mas **a verba dos anúncios é de verdade**, no cartão da sua conta de anúncios.

**A campanha:** objetivo **mensagens**, **R$ 15 por dia, por 1 dia** — o mínimo que a Meta aceita para esse objetivo. No fim do vídeo você manda **PAUSAR**, e o gasto real fica perto de zero.

**No dia:**

1. Abra o WhatsApp Web e o navegador lado a lado, e comece a gravar (Cmd+Shift+5).
2. Siga as dez cenas da seção 3, do número 75 99201-0016.
3. Me avise quando começar: eu acompanho pelo banco cada passo (conexão, proposta, campanha) e, se algo travar, corrijo na hora.
4. Depois, eu limpo o rascunho e colo os textos pelo seu Chrome; você anexa o vídeo e envia.
