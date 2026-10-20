/**
 * As regras da campanha pedida na conversa — ADR-0020, emenda.
 *
 * O agente monta o pedido a partir da conversa; **este módulo decide se ele
 * pode virar proposta**. Instrução no prompt não é controle (ADR-0004 §2): o
 * modelo pode errar a conta, esquecer o piso ou aceitar uma idade proibida, e
 * nada disso chega à proposta porque a conferência mora aqui, em código puro e
 * testado.
 *
 * Os pisos de verba vêm do app antigo (`meta-ads-budget.ts`), que os usou
 * contra a Meta de verdade: abaixo deles a campanha não sai da fase de
 * aprendizado, e o cliente paga para não aprender nada.
 */

export type ObjetivoDaCampanha = 'mensagens' | 'alcance' | 'visitas_ao_perfil';

export const OBJETIVOS_DA_CAMPANHA: Record<
  ObjetivoDaCampanha,
  { rotulo: string; pisoDiarioEmReais: number }
> = {
  mensagens: { rotulo: 'conversas no WhatsApp', pisoDiarioEmReais: 15 },
  alcance: { rotulo: 'ser visto por quem está perto', pisoDiarioEmReais: 8 },
  visitas_ao_perfil: { rotulo: 'visitas ao perfil do Instagram', pisoDiarioEmReais: 10 },
};

export const LIMITES_DA_CAMPANHA = {
  diasMinimo: 1,
  diasMaximo: 30,
  idadeMinima: 18,
  idadeMaxima: 65,
  raioMinimoKm: 1,
  raioMaximoKm: 50,
  raioPadraoKm: 5,
  /**
   * Teto por campanha **no beta**. Um "3000 por dia" no lugar de "300 por
   * mês" passaria pelo SIM de quem lê rápido; com o teto, ele para aqui. Sobe
   * quando o beta mostrar que o resumo é lido de verdade.
   */
  verbaTotalMaximaEmReais: 3000,
} as const;

/** O que o modelo extraiu da conversa. Não confiável: tudo é conferido em `avaliarPedido`. */
export type PedidoDeCampanha = {
  oQueAnunciar: string | null;
  objetivo: string | null;
  verbaDiariaEmReais: number | null;
  dias: number | null;
  cidade: string | null;
  raioKm: number | null;
  /**
   * `true` quando a pessoa disse **só** a cidade — "anuncia só em Feira de
   * Santana", "não quero as cidades vizinhas". Sem isso, cidade sempre vinha
   * com raio em volta, e ela não tinha como pedir o contrário.
   */
  soACidade: boolean | null;
  /** O CEP, quando ela mirou um: "no CEP 44001-000". Oito dígitos. */
  cep: string | null;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  /** O número do post na lista que o sistema mostrou ("1, 2 ou 3?"). */
  post: number | null;
};

export type CampoDoPedido = keyof PedidoDeCampanha;

export type ValoresDaCampanha = {
  oQueAnunciar: string;
  objetivo: ObjetivoDaCampanha;
  verbaDiariaEmCentavos: number;
  verbaTotalEmCentavos: number;
  dias: number;
  cidade: string;
  raioKm: number;
  soACidade: boolean;
  /** Só os oito dígitos, sem máscara. `null` quando ela não mirou um CEP. */
  cep: string | null;
  idadeMinima: number;
  idadeMaxima: number;
  post: number;
};

export type PedidoAvaliado =
  | { tipo: 'pronto'; valores: ValoresDaCampanha }
  /** Falta o que só a pessoa pode dizer. O agente pergunta, um por vez. */
  | { tipo: 'faltando'; campos: CampoDoPedido[] }
  /** Fere uma regra. O motivo vai para a pessoa como está. */
  | { tipo: 'recusado'; motivo: string };

/**
 * Os campos sem padrão: o que anunciar, o objetivo, o dinheiro, o prazo, onde
 * e com que imagem. **Dinheiro nunca ganha valor padrão** — a verba é a
 * decisão da pessoa, e é ela que a taxa e o teto seguem.
 */
const OBRIGATORIOS: CampoDoPedido[] = [
  'oQueAnunciar',
  'objetivo',
  'verbaDiariaEmReais',
  'dias',
  'cidade',
  'post',
];

export function avaliarPedido(pedido: PedidoDeCampanha): PedidoAvaliado {
  const faltando = OBRIGATORIOS.filter((campo) => {
    const valor = pedido[campo];
    return valor === null || (typeof valor === 'string' && valor.trim() === '');
  });
  if (faltando.length > 0) return { tipo: 'faltando', campos: faltando };

  const objetivo = pedido.objetivo as string;
  if (!(objetivo in OBJETIVOS_DA_CAMPANHA)) {
    return {
      tipo: 'recusado',
      motivo:
        'Por enquanto eu subo três tipos de campanha: conversas no WhatsApp, ser visto por quem está perto, ou visitas ao perfil do Instagram.',
    };
  }
  const regra = OBJETIVOS_DA_CAMPANHA[objetivo as ObjetivoDaCampanha];

  const verbaDiariaEmCentavos = Math.round((pedido.verbaDiariaEmReais as number) * 100);
  if (verbaDiariaEmCentavos < regra.pisoDiarioEmReais * 100) {
    return {
      tipo: 'recusado',
      motivo: `Para ${regra.rotulo}, o mínimo que funciona é ${emReais(regra.pisoDiarioEmReais * 100)} por dia — abaixo disso a Meta não consegue aprender quem responde ao anúncio.`,
    };
  }

  const dias = Math.round(pedido.dias as number);
  if (dias < LIMITES_DA_CAMPANHA.diasMinimo || dias > LIMITES_DA_CAMPANHA.diasMaximo) {
    return {
      tipo: 'recusado',
      motivo: `A campanha pode durar de ${String(LIMITES_DA_CAMPANHA.diasMinimo)} a ${String(LIMITES_DA_CAMPANHA.diasMaximo)} dias. No fim, eu ofereço renovar.`,
    };
  }

  const verbaTotalEmCentavos = verbaDiariaEmCentavos * dias;
  if (verbaTotalEmCentavos > LIMITES_DA_CAMPANHA.verbaTotalMaximaEmReais * 100) {
    return {
      tipo: 'recusado',
      motivo: `Nesta fase do beta, cada campanha vai até ${emReais(LIMITES_DA_CAMPANHA.verbaTotalMaximaEmReais * 100)} no total. Quer diminuir a verba por dia ou o número de dias?`,
    };
  }

  const idadeMinima = Math.round(pedido.idadeMinima ?? LIMITES_DA_CAMPANHA.idadeMinima);
  const idadeMaxima = Math.round(pedido.idadeMaxima ?? LIMITES_DA_CAMPANHA.idadeMaxima);
  if (
    idadeMinima < LIMITES_DA_CAMPANHA.idadeMinima ||
    idadeMaxima > LIMITES_DA_CAMPANHA.idadeMaxima ||
    idadeMinima > idadeMaxima
  ) {
    return {
      tipo: 'recusado',
      motivo: `A idade do público vai de ${String(LIMITES_DA_CAMPANHA.idadeMinima)} a ${String(LIMITES_DA_CAMPANHA.idadeMaxima)} anos.`,
    };
  }

  const raioKm = Math.round(pedido.raioKm ?? LIMITES_DA_CAMPANHA.raioPadraoKm);
  if (raioKm < LIMITES_DA_CAMPANHA.raioMinimoKm || raioKm > LIMITES_DA_CAMPANHA.raioMaximoKm) {
    return {
      tipo: 'recusado',
      motivo: `O raio vai de ${String(LIMITES_DA_CAMPANHA.raioMinimoKm)} a ${String(LIMITES_DA_CAMPANHA.raioMaximoKm)} km.`,
    };
  }

  const post = Math.round(pedido.post as number);
  if (post < 1) return { tipo: 'faltando', campos: ['post'] };

  /*
    O CEP, conferido aqui porque o modelo extrai texto livre.

    Oito dígitos é o CEP brasileiro, com ou sem o traço. Qualquer outra coisa
    seria mandada à Meta como busca e voltaria sem resultado — e o cliente
    leria "não encontrei" sem entender que o problema era o número que ele
    digitou. Recusar aqui diz o que está errado.
  */
  const digitosDoCep = pedido.cep?.replace(/\D/g, '') ?? '';
  if (pedido.cep !== null && pedido.cep.trim() !== '' && digitosDoCep.length !== 8) {
    return { tipo: 'recusado', motivo: 'O CEP tem oito números. Pode conferir e mandar de novo?' };
  }
  const cep = digitosDoCep.length === 8 ? digitosDoCep : null;

  return {
    tipo: 'pronto',
    valores: {
      oQueAnunciar: (pedido.oQueAnunciar as string).trim(),
      objetivo: objetivo as ObjetivoDaCampanha,
      verbaDiariaEmCentavos,
      verbaTotalEmCentavos,
      dias,
      cidade: (pedido.cidade as string).trim(),
      raioKm,
      // O CEP ganha do "só a cidade": quem dá o CEP está mirando mais fino,
      // e as duas coisas juntas é a pessoa se corrigindo no meio da frase.
      soACidade: cep === null && pedido.soACidade === true,
      cep,
      idadeMinima,
      idadeMaxima,
      post,
    },
  };
}

/** `R$ 1.234,56` — sempre com R$ e duas casas, a partir de centavos inteiros. */
export function emReais(centavos: number): string {
  const inteiro = Math.trunc(Math.abs(centavos) / 100);
  const resto = Math.abs(centavos) % 100;
  const milhar = String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${centavos < 0 ? '-' : ''}R$ ${milhar},${String(resto).padStart(2, '0')}`;
}

/**
 * A proposta, do jeito que vai no WhatsApp.
 *
 * **O negócio aparece na pergunta final** (ADR-0014): com mais de um negócio,
 * "confirma?" é onde a campanha sobe na conta errada. "Responda SIM para subir
 * na Padaria Souza" não deixa dúvida.
 */
export function resumoDaProposta(proposta: {
  negocio: string;
  objetivo: ObjetivoDaCampanha;
  verbaDiariaEmCentavos: number;
  verbaTotalEmCentavos: number;
  dias: number;
  onde: string;
  idadeMinima: number;
  idadeMaxima: number;
  anuncio: string;
  termino: Date;
  /**
   * A taxa de gestão desta campanha, para quem paga. Ausente para a conta
   * isenta. **Aparece antes do SIM**: quem confirma precisa saber quanto vai
   * pagar, e a cobrança que vem depois nunca sai maior que esta — a faixa só
   * melhora dentro do mês.
   */
  taxa?: { valorEmCentavos: number; pontosBase: number } | undefined;
}): string {
  const termino = proposta.termino.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
  return [
    `Proposta de campanha para *${proposta.negocio}*:`,
    '',
    `• Objetivo: ${OBJETIVOS_DA_CAMPANHA[proposta.objetivo].rotulo}`,
    `• Anúncio: ${proposta.anuncio}`,
    `• Onde: ${proposta.onde}`,
    `• Quem: de ${String(proposta.idadeMinima)} a ${String(proposta.idadeMaxima)} anos`,
    `• Verba: ${emReais(proposta.verbaDiariaEmCentavos)} por dia, por ${String(proposta.dias)} dias — ${emReais(proposta.verbaTotalEmCentavos)} no total, pagos à Meta no cartão da sua conta de anúncios`,
    `• Termina em ${termino}, e a Meta nunca gasta mais que o total`,
    ...linhaDaTaxa(proposta.taxa),
    '',
    proposta.taxa === undefined || proposta.taxa.valorEmCentavos === 0
      ? `Responda *SIM* para eu subir a campanha na *${proposta.negocio}*. Para mudar alguma coisa, é só me dizer o quê.`
      : `Responda *SIM* para eu mandar o PIX da taxa e subir a campanha na *${proposta.negocio}* assim que ele cair. Para mudar alguma coisa, é só me dizer o quê.`,
  ].join('\n');
}

function linhaDaTaxa(taxa: { valorEmCentavos: number; pontosBase: number } | undefined): string[] {
  if (taxa === undefined) return [];
  if (taxa.valorEmCentavos === 0) {
    return ['• Taxa de gestão: já coberta pelo que você pagou neste mês'];
  }
  return [
    `• Taxa de gestão da Marketize: ${emReais(taxa.valorEmCentavos)} (${String(taxa.pontosBase / 100)}% sobre a verba do mês), por PIX, antes de subir`,
  ];
}

/**
 * Um "sim" claro, e só ele.
 *
 * "Sim, mas muda a idade" não é sim: é um pedido de mudança, e subir ali
 * seria subir o que a pessoa acabou de pedir para mudar. Na dúvida, não é sim
 * — a conversa segue e o agente pergunta.
 */
export function pareceSim(texto: string): boolean {
  const limpo = texto
    .toLowerCase()
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[.!]+/g, '')
    .trim();
  return ['sim', 'sim pode', 'pode subir', 'sim pode subir', 'manda ver', 'confirmo'].includes(
    limpo,
  );
}

/**
 * Pausar, retomar e ver resultados — pela conversa, **decididos pelo código**
 * (B9, B10).
 *
 * Como o SIM, isto roda antes do modelo e sem ele: a pausa é a ação de
 * segurança do cliente, e ela não pode depender de crédito de IA nem do humor
 * de um modelo. Duas formas para cada ação:
 *
 * - o **pedido** ("quero pausar a campanha") recebe a pergunta, com a
 *   campanha e o negócio nomeados, e nada acontece;
 * - o **comando** sozinho ("PAUSAR", "PAUSAR 2") é a confirmação, e executa.
 *
 * Na dúvida, não é comando: a mensagem segue para a conversa.
 */
export type ComandoDeCampanha =
  | { tipo: 'pausar' | 'retomar'; confirmado: boolean; numero: number | undefined }
  | { tipo: 'resultados' };

function limpo(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[.!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SOBRE_ANUNCIO = /\b(anuncio|anuncios|campanha|campanhas|propaganda)\b/;

export function comandoDeCampanha(texto: string): ComandoDeCampanha | undefined {
  const t = limpo(texto);

  const comando = /^(pausar|pausa|pause|retomar|reativar|religar)(?: (\d{1,2}))?$/.exec(t);
  if (comando !== null) {
    const verbo = comando[1] ?? '';
    return {
      tipo: ['pausar', 'pausa', 'pause'].includes(verbo) ? 'pausar' : 'retomar',
      confirmado: true,
      numero: comando[2] === undefined ? undefined : Number(comando[2]),
    };
  }

  if (/\b(retomar|reativar|religar|despausar)\b|\bvoltar? a rodar\b|\bligar? de novo\b/.test(t)) {
    return { tipo: 'retomar', confirmado: false, numero: undefined };
  }

  if (
    /\b(pausar|pausa|pause|parar|para de rodar|desligar|desliga)\b/.test(t) &&
    SOBRE_ANUNCIO.test(t)
  ) {
    return { tipo: 'pausar', confirmado: false, numero: undefined };
  }

  if (
    /\bcomo (estao|esta|vao|vai|anda|andam|ta|tao) (os |as |o |a |meus |minhas |meu |minha )?(anuncio|anuncios|campanha|campanhas)\b/.test(
      t,
    ) ||
    /\b(resultado|resultados|relatorio|desempenho|numeros) (d[oa]s? )?(meus |minhas |meu |minha )?(anuncio|anuncios|campanha|campanhas)\b/.test(
      t,
    ) ||
    /^(relatorio|resultados)$/.test(t)
  ) {
    return { tipo: 'resultados' };
  }

  return undefined;
}

export { diagnosticar, type Diagnostico, type Remedio } from './diagnostico';
