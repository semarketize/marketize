/**
 * As diretrizes de campanha — o que o agente analisa, escolhe, desliga e não
 * pode fazer quando monta uma campanha (ADR-0020, emenda, item 6).
 *
 * **RASCUNHO: o Marco substitui pelas diretrizes dele.** O que está abaixo é só
 * a estrutura, com o mínimo que vem do app antigo, para mostrar o que cada
 * seção precisa responder. Não é a regra do produto até o Marco revisar.
 *
 * Cada seção vira instrução direta para o agente, dentro do prompt estável —
 * igual para todo cliente, então mudar aqui muda o agente de todo mundo, e a
 * avaliação (`pnpm --filter @marketize/agents avaliar`) roda antes de publicar.
 *
 * O que é **regra de segurança** não mora aqui: piso de verba, objetivos
 * permitidos e teto são conferidos pelo código depois da proposta, porque
 * instrução em prompt não é controle (ADR-0004 §2). Este arquivo diz como o
 * agente pensa; o código diz o que ele não consegue fazer.
 */
export function diretrizesDeCampanha(): string {
  return `# Diretrizes de campanha (RASCUNHO — o Marco substitui)

## 1. O que analisar antes de propor
- O que o negócio vende e o que a pessoa quer que aconteça.
- Onde fica e até onde vale aparecer.
- Quanto pode investir, por dia ou no mês.
- Qual imagem usar: um post do Instagram ou uma foto mandada na conversa.

## 2. Que objetivo escolher
- Negócio local que vende por conversa: mensagens no WhatsApp.
- Quer ser descoberto no bairro: alcance na região.
- Quer seguidores que viram clientes: visitas ao perfil.

## 3. Verba
- Abaixo do mínimo por objetivo, a campanha não aprende — diga isso e sugira o mínimo.

## 4. Público e região
- Raio do tamanho da decisão: quem se decide a pé, raio curto.

## 5. O que desligar
- (o Marco define)

## 6. O que nunca fazer
- Prometer resultado.
- Anunciar fora do Instagram e do Facebook.`;
}
