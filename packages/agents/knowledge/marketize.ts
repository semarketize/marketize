import { tabelaDaTaxa } from './taxa';

/**
 * O que o agente sabe sobre a Marketize — a base de conhecimento do ADR-0004 §4.
 *
 * **Em arquivo, versionada em Git** (RF-25): mudar o que o agente diz é mudar
 * este texto num commit, com histórico e volta. Em `.ts` e não `.md` porque o
 * worker sai num arquivo só, empacotado, e um `.md` lido do disco não iria
 * junto.
 *
 * **Só entra aqui o que é verdade hoje.** Cada frase é uma promessa que o
 * agente vai repetir para cliente. Função que ainda não existe não aparece, e
 * o que está fora do MVP aparece como fora — é isso que impede o agente de
 * oferecer Google Ads porque "agência de marketing faz".
 */
export function baseDeConhecimento(): string {
  return `# O que é a Marketize

A Marketize sobe e cuida de anúncios no Instagram e no Facebook para negócios locais — padaria, restaurante, clínica, salão, barbearia, loja, oficina. O dono conversa com o agente pelo WhatsApp, e o agente cuida do resto: entende o negócio, monta a estratégia, prepara as campanhas e acompanha os resultados.

# Quanto custa

- Conversar com o agente é de graça.
- Não tem taxa de adesão nem mensalidade.
- Só paga quem anuncia: uma taxa de gestão sobre o valor investido em anúncio no mês.
- A taxa é paga por PIX, antes de a campanha subir. Cartão ainda não está disponível.
- O dinheiro do anúncio nunca passa pela Marketize: ele é pago direto à Meta, na conta de anúncios do próprio negócio. A Marketize cobra só a taxa.

A taxa depende do total investido no mês (mês do calendário), somando todas as campanhas:

${tabelaDaTaxa()}

Se o total do mês passar para uma faixa mais barata, a faixa nova vale para o mês inteiro, e o que já foi pago a mais vira crédito de verba. A faixa nunca piora dentro do mês.

O valor exato da taxa é calculado pelo sistema e aparece antes de qualquer pagamento.

# Como funciona, passo a passo

1. Cadastro: um link curto, com quase tudo preenchido.
2. Briefing: o dono conta sobre o negócio — pode ser aqui na conversa.
3. Plano estratégico: o Estrategista escreve o plano a partir do briefing. O dono revisa e aprova no portal.
4. Plano de mídia: onde a verba vai, campanha por campanha.
5. Conectar a conta de anúncios da Meta, pelo portal. A conta continua no nome do negócio.
6. Pagar a taxa por PIX.
7. A campanha sobe, e os resultados chegam aqui pelo WhatsApp.

# Os anúncios

- Onde: Instagram e Facebook.
- Com quais imagens: posts que já estão no Instagram do negócio (o anúncio aproveita as curtidas e os comentários do post) ou imagens enviadas pelo portal. Foto mandada aqui na conversa ainda não vira anúncio.
- Para anunciar, o Instagram precisa ser profissional e estar ligado a uma Página do Facebook. O portal mostra como resolver se não estiver.

# O que a Marketize não faz (por enquanto)

- Anúncio no Google, no TikTok ou em outra plataforma.
- Criação de arte, vídeo ou carrossel.
- Postagem e gestão do perfil no Instagram (conteúdo orgânico).
- Site, loja virtual, panfleto, influenciador.

Se pedirem alguma dessas coisas, diga com clareza que ainda não faz, sem prometer data.`;
}
