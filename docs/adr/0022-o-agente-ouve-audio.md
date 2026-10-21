# ADR-0022 — O agente ouve áudio

**Data:** 21/10/2026
**Estado:** aceito
**Pedido:** *"Eu gostaria muito que ele entendesse áudio. Que a gente consiga mandar um áudio e ele entender e subir a campanha a partir desse áudio."*

## Contexto

Dono de negócio local manda áudio. Não é preferência de interface: é o meio em
que ele já fala com fornecedor, cliente e funcionário, muitas vezes dirigindo ou
atendendo no balcão. Até aqui o agente respondia *"ainda não consigo ouvir
áudio, pode escrever?"* — e cada áudio era uma pessoa adiando a conversa.

## Decisão

**A voz é transcrita no começo do atendimento, e segue como texto.**

```
webhook → idempotência → recibo de leitura → TRANSCREVER → quemE → …
```

Dali para frente, nada no produto sabe que houve áudio.

### Por que transcrever antes, e não ouvir dentro da conversa

O caminho óbvio seria mandar o áudio junto do pedido da conversa: uma chamada
em vez de duas. Três motivos contra, e o terceiro decide:

1. **O principal da conversa não aceita áudio.** O `gpt-6-luna` lê texto,
   imagem e arquivo. Ouvir na conversa obrigaria a trocar o modelo dela por
   mensagem, e a avaliação do ADR-0019 deixaria de valer para metade delas.
2. **A conversa é histórico de texto.** Transcrito antes, o que a pessoa disse
   entra em `conversa_mensagens` como fala dela e a próxima volta continua de
   onde parou. Ouvido lá dentro, o áudio teria de ser reenviado a cada volta —
   ou a conversa esqueceria o que foi dito em voz.
3. **Metade do produto decide antes do modelo.** O SIM que sobe a campanha, o
   PAUSAR, o "como estão meus anúncios": todos reconhecidos pelo código, sem
   IA, de propósito — a pausa não pode depender de crédito de IA (ADR-0020).
   Transcrevendo primeiro, **a voz atravessa o produto inteiro**: dizer "sim"
   num áudio sobe a campanha pelo mesmo caminho que digitar SIM. Ouvindo dentro
   da conversa, nada disso funcionaria por voz.

### O modelo: escolha por capacidade, não por preço

Dos modelos do OpenRouter, **46 aceitam áudio** — uma minoria. O
`google/gemini-2.5-flash-lite` é o mais barato que também serve a conversa, e
**já era a reserva dela**: nenhum fornecedor novo entra na conta. Entra como
tarefa própria (`transcricao`), com `MODELO_TRANSCRICAO` para trocar sem deploy,
como manda o ADR-0019.

Medido em 20/10/2026, fala de onze segundos em português: **US$ 0,0001** por
mensagem de voz — transcrição e extração dos campos da campanha na mesma
chamada. O teste confirmou também o que era o risco real: áudio conviver com
`json_schema` estrito, `require_parameters` e `data_collection: 'deny'`.

### Nenhum desfecho é silêncio

| O que aconteceu | O que a pessoa recebe |
|---|---|
| ouviu | a resposta normal, como se ela tivesse escrito |
| áudio sem fala (toque sem querer, música) | o agente diz que não ouviu fala e pede de novo |
| áudio longo demais (acima de 8 MB) | o agente diz que foi longo demais |
| download recusado, formato que o modelo não lê, sem chave | a frase fixa, que **degrada para o comportamento de antes** |

A frase fixa mudou de teor junto: ela dizia que a gente não ouve áudio, o que
agora seria mentira e ensinaria a pessoa a não mandar. Hoje diz que **este**
áudio não deu, e convida a escrever ou repetir.

## Consequências

- **Dois pedidos para baixar a mídia**, e a URL temporária da Meta **não é
  pública**: baixá-la sem `Authorization` volta 401. É o erro que se comete uma
  vez, porque a URL parece um link comum.
- **Teto de 8 MB.** A Meta aceita 16, e cinco minutos de voz em Opus pesam menos
  de 1 MB — mas o áudio viaja em base64, que cresce um terço, e 16 MB viram
  21 MB de JSON. O tamanho é conferido na descrição, **antes** de baixar.
- **O formato vem do mime da Meta**, não de palpite: a mensagem de voz chega
  como `audio/ogg; codecs=opus`, e o parâmetro `codecs` é descartado porque
  quem decodifica olha os bytes.
- **Uma chamada a mais por áudio.** A US$ 0,0001, menos que o custo de a pessoa
  desistir de escrever.
- **A voz não passa a decidir mais do que o texto decide.** Transcrição é
  entrada, não autorização: campanha continua subindo só com SIM confirmado, e
  o diff antes da escrita continua valendo (ADR-0010).

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Áudio junto do pedido da conversa | Os três motivos acima; o decisivo é a voz não alcançar o SIM, o PAUSAR nem os resultados |
| Transcrever com Whisper na OpenAI direto | O ADR-0019 fechou em OpenRouter; e o Gemini faz por menos, já estando na nossa pilha |
| Transcodificar OGG para WAV antes de mandar | `ffmpeg` no servidor da Hostinger, para resolver um formato que o fornecedor aceita |
| Pedir que a pessoa escreva | É o que havia, e é o que esta decisão remove |
