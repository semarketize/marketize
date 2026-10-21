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

/**
 * Qual frase fixa disparou.
 *
 * Existe porque duas destas são **promessas de socorro humano** — a conta
 * suspensa diz "alguém da equipe já foi avisado", e a falta de modelo diz "a
 * equipe foi avisada e volta com você". Até a migration 0010 não havia a quem
 * avisar, e o worker não tinha como distinguir uma frase da outra depois de
 * `decidirResposta` devolver só o texto: comparar o texto da resposta com a
 * constante seria amarrar o aviso à redação da frase.
 *
 * Obrigatório no ramo `texto` de propósito. Frase fixa nova passa a ter de
 * declarar o que é, e o compilador pergunta — que é como se decide, na hora de
 * escrever a frase, se ela promete gente.
 */
export type MotivoDaFraseFixa =
  'apresentacao' | 'conta_suspensa' | 'tipo_que_nao_leio' | 'audio' | 'sem_modelo';

export type Resposta =
  | { tipo: 'texto'; texto: string; motivo: MotivoDaFraseFixa }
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
 * O áudio que **não deu** para ouvir — ADR-0022.
 *
 * Desde 21/10/2026 o agente ouve: a voz é transcrita antes de tudo e segue
 * como texto. Esta frase deixou de ser a regra e virou a exceção, e por isso
 * mudou de teor: ela não diz mais que a gente não ouve áudio (diria uma
 * mentira, e ensinaria a pessoa a não mandar), e sim que **este** áudio não
 * deu. O convite a escrever continua, porque é o que destrava a conversa agora.
 *
 * Vale sem chave de modelo, quando a Meta recusa o download, e quando o
 * fornecedor não lê o formato que chegou.
 */
export const NAO_OUVE_AUDIO =
  'Não consegui ouvir esse áudio agora. Pode escrever o que você precisa, ou mandar o áudio de novo?';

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
    return { tipo: 'texto', texto: APRESENTACAO, motivo: 'apresentacao' };
  }

  // Antes de qualquer outra coisa: conta suspensa não conversa.
  if (estado.tipo === 'cliente' && estado.bloqueado) {
    return { tipo: 'texto', texto: BLOQUEADO, motivo: 'conta_suspensa' };
  }

  if (mensagem.tipo === 'outro') {
    return { tipo: 'texto', texto: NAO_SEI_LER, motivo: 'tipo_que_nao_leio' };
  }

  if (mensagem.tipo === 'audio') {
    return { tipo: 'texto', texto: comSaudacao(nomeDe(estado), NAO_OUVE_AUDIO), motivo: 'audio' };
  }

  // O portão do RF-59: conversa é livre, agir exige cadastro.
  if (estado.tipo === 'contato') {
    const pediuAcao = mensagem.tipo === 'texto' && parecePedidoDeAcao(mensagem.texto);
    if (pediuAcao) return { tipo: 'convite_de_cadastro', texto: CONVITE };

    return {
      tipo: 'texto',
      texto: comSaudacao(estado.nome, AINDA_SEM_AGENTE),
      motivo: 'sem_modelo',
    };
  }

  return { tipo: 'texto', texto: comSaudacao(estado.nome, AINDA_SEM_AGENTE), motivo: 'sem_modelo' };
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
