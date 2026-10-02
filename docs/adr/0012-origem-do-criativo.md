# ADR-0012 — Origem do criativo

**Status:** Aceito · **Data:** 01/10/2026
**Emenda:** [ADR-0003](0003-integracao-ads.md) §8 — a tabela de estados de onboarding ganha um quinto estado
**Resolve:** a lacuna entre o RF-12 (upload próprio) e o que o produto promete no WhatsApp

## Contexto

O MVP tinha uma única origem de criativo: o RF-12, upload pelo portal. A galeria em `/configuracoes/negocio/criativos` já está construída sobre ela.

Isso não cobre o caminho real do público-alvo. O dono de negócio local que o MND descreve **já tem conteúdo** — o perfil no Instagram com os posts que ele mesmo publicou — e a conversa no WhatsApp é onde ele está. Exigir que ele abra o portal e faça upload de um arquivo que já existe publicado é fricção inventada.

Em 01/10/2026 ficaram decididas três origens, e junto delas caiu a ideia de "não armazenar criativos inicialmente": a galeria já pressupõe armazenamento, e duas das três origens produzem arquivo nosso.

Marco levantou duas formas de o cliente escolher uma publicação existente e pediu para verificar qual é melhor:

1. O agente manda um link, o cliente vê os próprios posts no portal e escolhe.
2. O cliente compartilha o link do post na conversa e o agente identifica qual é.

## Decisão

### 1. Três origens, uma entidade

| Origem | Mecanismo | Módulo |
|---|---|---|
| Upload pelo portal | Já construído — RF-12 | `client-portal` |
| Publicação existente do Instagram | `source_instagram_media_id` | `ads-integration` |
| Imagem enviada pelo WhatsApp | Download da mídia da Cloud API | `whatsapp-channel` |

As três convergem para a mesma entidade `creative` e aparecem na mesma galeria. O resto do produto — plano de mídia, aprovação, escrita de campanha — não sabe de onde o criativo veio.

### 2. Publicação existente não é download e re-upload

O caminho certo é `source_instagram_media_id` no `POST /act_<id>/adcreatives`: a Meta usa a mídia orgânica diretamente, sem re-upload. Desde junho de 2023 não é mais preciso subir o vídeo de novo para a biblioteca.

Isso tem uma consequência de produto que vale nomear: o anúncio criado dessa forma **herda as curtidas e os comentários do post original**. É prova social de graça — e é também um risco, porque comentário negativo antigo vai ao ar junto. Ver Risco 2.

O creative exige `instagram_user_id` **e** `page_id` juntos, e quando a conta do Instagram está conectada a uma Página é obrigatório usar o id daquela Página. O campo `instagram_actor_id` está morto desde 09/09/2025; o campo é `instagram_user_id`.

### 3. Os dois caminhos de Marco rodam sobre a mesma chamada — então entram os dois

Não é preciso escolher, e a razão é técnica: **as duas formas precisam da mesma primitiva.**

`GET /{ig-user-id}/media` devolve cada publicação com `id`, `permalink`, `media_url`, `caption` e `media_type`. Com essa lista na mão:

- **O seletor no portal** é a lista renderizada em grade.
- **O link colado na conversa** é a mesma lista, casada pelo campo `permalink`.

O atalho sai quase de graça depois que o seletor existe. E ele precisa existir desse jeito: **não há endpoint público que converta o código curto de uma URL do Instagram em id de mídia.** Casar contra a listagem da própria conta é o caminho confiável, e tem o efeito colateral correto de recusar, por construção, link de post que não é do cliente.

**O seletor no portal é o principal.** Para quem tem baixa maturidade digital, ver as próprias fotos em grade e tocar numa é mais barato que achar, copiar e colar uma URL. O link na conversa atende quem já está com ele copiado.

### 4. O quinto estado de onboarding — e por que ele é urgente

A tabela do ADR-0003 §8 cobre quatro estados do cliente. Falta um, e ele só aparece por causa da exigência de `page_id` do §2 acima:

| Estado do cliente | O que acontece |
|---|---|
| **Instagram business sem Página do Facebook** | O creative não pode ser montado. Precisa criar ou conectar uma Página, orientado dentro do fluxo |

**Isso precisa ser detectado em `/ativar/conectar`, não na Fase 8.** Hoje esse cliente passaria pela conexão com sucesso, aprovaria o plano, **pagaria a taxa de gestão** e só então descobriria que a campanha não sobe. A ordem de descoberta é o problema, não a exigência da Meta.

Vale o critério que o ADR-0003 já impõe aos outros quatro: desfecho nomeado e caminho de recuperação, nunca erro genérico.

### 5. Armazenamos criativo, no Supabase Storage

Reverte a intenção de "não armazenar criativos inicialmente". Duas das três origens produzem arquivo que é nosso: o upload pelo portal e a imagem recebida pelo WhatsApp. A terceira não — publicação existente fica na Meta, e nós guardamos só a referência.

O Storage já está previsto no ADR-0001 e hoje não tem uso. Não acrescenta fornecedor nem custo.

### 6. Legenda e título gerados são sugestão, nunca escrita

Quando o criativo não tem legenda ou título, o agente propõe. **A proposta vai para a confirmação do cliente como qualquer outra mudança** — é o invariante do ADR-0010: pedido em texto livre nunca vira escrita direto.

Isso não amplia o escopo do MVP. O PRD exclui geração de **imagem, carrossel e vídeo** (premium, fase 2); texto é saída natural do agente Gestor de Mídia, que já produz plano de mídia em linguagem.

## Consequências

### Positivas

- A origem mais provável de criativo passa a ser a que o cliente já tem pronta, em vez da que ele precisa produzir.
- O `instagram_basic` entra na auditoria da T0.2 **antes** de qualquer código depender dele.
- O quinto estado deixa de ser uma falha paga para virar uma tela de onboarding.
- A prova social do post orgânico acompanha o anúncio sem trabalho nenhum.

### Negativas e riscos

**Risco 1 — A exigência de Página amplia o piso de onboarding.** O ADR-0003 aceitou "fricção maior para cliente sem presença na Meta" como custo da estrutura ficar no nome do cliente. Este ADR aumenta esse custo: agora Página do Facebook também é piso, não só conta business. Aceito pelo mesmo argumento, e atenuado por descobrir cedo em vez de depois do pagamento.

**Risco 2 — O anúncio herda o histórico do post.** Comentário negativo antigo vai ao ar junto com o impulsionamento, e some do nosso controle. Atenuação: a tela de escolha mostra a contagem de comentários, e a decisão continua sendo do cliente. Não é um problema que a engenharia resolve — é um que ela precisa deixar visível.

**Risco 3 — Nem toda publicação pode virar anúncio.** Música licenciada, conteúdo com parceria paga declarada e alguns formatos têm restrição de impulsionamento. **Não verificado na prática.** Entra na T0.2 junto com o resto da auditoria de escopo; até lá, a tela precisa tratar recusa da plataforma como desfecho esperado, não como erro.

**Risco 4 — Ler o conteúdo orgânico do cliente é tratamento de dado novo.** A listagem de mídia traz conteúdo que o cliente publicou para outra finalidade. Exige base legal registrada por finalidade (RNF-07) e retenção definida (RNF-09) antes de a Fase 6 ligar a chamada.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Só o seletor no portal | Deixa de fora quem já está com o link copiado, e o atalho custa quase nada depois da listagem |
| Só o link na conversa | Exige achar, copiar e colar URL — a operação mais cara que existe para o público-alvo |
| Resolver o link pelo código curto da URL | Não há endpoint público que faça isso. Casar pelo `permalink` da listagem é o caminho real |
| Baixar a mídia do Instagram e subir como criativo novo | Perde as curtidas e os comentários do post, gasta armazenamento e desfaz o que a Meta já resolve desde 2023 |
| Não armazenar criativo nenhum | Incompatível com o RF-12 e com a galeria já construída; e a imagem que chega pelo WhatsApp precisa morar em algum lugar |
