import type { MensagemRecebida } from '@marketize/whatsapp';

/**
 * O que o produto sabe sobre quem mandou a mensagem, no momento em que ela
 * chega. Vem do banco, resolvido pelo número (ADR-0014 §6, camada 1).
 */
export type EstadoDeQuemFala =
  /** O número nunca falou com a gente. */
  | { tipo: 'desconhecido' }
  /** Falou, não se cadastrou. Conversa, mas não age (RF-59). */
  | { tipo: 'contato'; nome: string | null }
  /** Cadastrado, com seus negócios. */
  | { tipo: 'cliente'; nome: string; bloqueado: boolean; contas: string[] };

export type Resposta =
  | { tipo: 'texto'; texto: string }
  /** Texto mais um link de cadastro, que o worker gera e encaixa. */
  | { tipo: 'convite_de_cadastro'; texto: string }
  /** Nada a responder. Status de entrega, por exemplo. */
  | { tipo: 'silencio' };

/**
 * Palavras que, sozinhas, indicam intenção de **agir** — e não de conversar.
 *
 * **Isto é andaime, e tem data para sair.** O ADR-0013 põe os agentes na Fase
 * 3; até lá, o portão do RF-59 precisa de algum critério, e uma lista de
 * palavras é o critério mais honesto que existe sem modelo: ela erra de forma
 * previsível e é fácil de ler. O que ela não faz é fingir que entende.
 *
 * Quando o Estrategista chegar, `decidirResposta` troca esta função por ele e
 * o resto deste módulo não muda — é para isso que a decisão é pura.
 */
const PALAVRAS_DE_ACAO = [
  'campanha',
  'campanhas',
  'anunciar',
  'anuncio',
  'anúncio',
  'anuncios',
  'anúncios',
  'impulsionar',
  'impulsiona',
  'divulgar',
  'investir',
  'patrocinar',
];

export function parecePedidoDeAcao(texto: string): boolean {
  const normalizado = texto.toLowerCase();
  return PALAVRAS_DE_ACAO.some((palavra) => normalizado.includes(palavra));
}

const APRESENTACAO =
  'Oi! Eu sou o agente da Marketize. Eu subo e cuido dos anúncios do seu negócio no Instagram e no Facebook — você me conta o que quer vender, eu monto a estratégia e ponho no ar.\n\n' +
  'Conversar comigo é de graça. Você só paga quando decidir investir, e a taxa aparece antes, sem letra miúda.\n\n' +
  'Me conta: o que o seu negócio vende?';

const CONVITE =
  'Para eu poder cuidar disso, preciso do seu cadastro primeiro — leva um minuto, e já vai quase tudo preenchido.';

/**
 * Quem chega já pedindo para anunciar recebe as duas coisas de uma vez.
 *
 * A alternativa seria responder só a apresentação e esperar que a pessoa
 * repita o pedido — fazendo-a dizer duas vezes o que já disse na primeira
 * mensagem, que é como se perde alguém que chegou decidido.
 */
const APRESENTACAO_CURTA =
  'Oi! Eu sou o agente da Marketize — eu subo e cuido dos anúncios do seu negócio. Já entendi que você quer anunciar.';

const BLOQUEADO =
  'Sua conta está suspensa no momento. Alguém da equipe já foi avisado e vai falar com você.';

const AINDA_SEM_AGENTE =
  'Recebi sua mensagem. Ainda estou aprendendo a responder por aqui — a equipe foi avisada e volta com você.';

const NAO_SEI_LER =
  'Recebi, mas ainda não consigo abrir esse tipo de mensagem. Pode me mandar por escrito?';

/**
 * Áudio ainda não é entendido — nem aqui nem pelo agente com IA.
 *
 * A API do modelo não recebe áudio, e a transcrição (RF-63) depende de um
 * fornecedor que ainda não foi escolhido (`docs/AI-SPEC-agente.md`, "Fora deste
 * AI-SPEC"). Até lá, convidar a pessoa a mandar áudio seria pedir o que a gente
 * não consegue ouvir.
 */
export const NAO_OUVE_AUDIO =
  'Ainda não consigo ouvir áudio por aqui. Pode me mandar por escrito? Pode ser curtinho.';

/**
 * A decisão de resposta, pura.
 *
 * Pura de propósito: é o encaixe onde o agente entra na Fase 3, e é o que
 * permite testar cada estado sem banco, sem Meta e sem modelo.
 */
export function decidirResposta({
  estado,
  mensagem,
}: {
  estado: EstadoDeQuemFala;
  mensagem: MensagemRecebida;
}): Resposta {
  if (estado.tipo === 'desconhecido') {
    if (mensagem.tipo === 'texto' && parecePedidoDeAcao(mensagem.texto)) {
      return { tipo: 'convite_de_cadastro', texto: `${APRESENTACAO_CURTA}\n\n${CONVITE}` };
    }
    return { tipo: 'texto', texto: APRESENTACAO };
  }

  // Antes de qualquer outra coisa: conta suspensa não conversa.
  if (estado.tipo === 'cliente' && estado.bloqueado) {
    return { tipo: 'texto', texto: BLOQUEADO };
  }

  if (mensagem.tipo === 'outro') {
    return { tipo: 'texto', texto: NAO_SEI_LER };
  }

  if (mensagem.tipo === 'audio') {
    return { tipo: 'texto', texto: comSaudacao(nomeDe(estado), NAO_OUVE_AUDIO) };
  }

  // O portão do RF-59: conversa é livre, agir exige cadastro.
  if (estado.tipo === 'contato') {
    const pediuAcao = mensagem.tipo === 'texto' && parecePedidoDeAcao(mensagem.texto);
    if (pediuAcao) return { tipo: 'convite_de_cadastro', texto: CONVITE };

    return { tipo: 'texto', texto: comSaudacao(estado.nome, AINDA_SEM_AGENTE) };
  }

  return { tipo: 'texto', texto: comSaudacao(estado.nome, AINDA_SEM_AGENTE) };
}

function nomeDe(estado: EstadoDeQuemFala): string | null {
  return estado.tipo === 'desconhecido' ? null : estado.nome;
}

/**
 * "Marcos, recebi sua mensagem" em vez de "Recebi sua mensagem".
 *
 * Só o primeiro nome: o WhatsApp entrega o nome do perfil, que às vezes é
 * nome completo e às vezes é "Padaria Souza 🥖". Tratar alguém pelo nome
 * inteiro numa conversa soa como cobrança.
 */
function comSaudacao(nome: string | null, texto: string): string {
  if (nome === null || nome.trim() === '') return texto;
  const primeiro = nome.trim().split(/\s+/)[0] ?? nome;
  return `${primeiro}, ${texto.charAt(0).toLowerCase()}${texto.slice(1)}`;
}
