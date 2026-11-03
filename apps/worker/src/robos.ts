/**
 * Do outro lado tem gente? — as regras contra laço com robô.
 *
 * **Por que existe.** Desde 01/10/2026 a Meta cobra cada mensagem nossa acima
 * de 1.000 por mês. Em outubro, três robôs de atendimento de empresas (Coelba,
 * Claro, gov.br) escreveram para o agente, e o agente respondeu a cada
 * mensagem; robô responde a qualquer coisa, então cada resposta puxava a
 * próxima. 4.391 mensagens, US$ 23,08, quase tudo isso.
 *
 * **Puro de propósito**, como `decidirResposta`: quem conta é o banco, quem
 * decide é isto, e quem cala é o webhook. Assim cada regra se testa com as
 * frases de verdade dos robôs — e com as de gente, que importam tanto quanto.
 *
 * **Um sinal sozinho nunca basta.** Gente responde rápido às vezes, repete
 * "oi" às vezes, escreve "não entendi" às vezes. O que silencia é a soma, e o
 * silêncio vence sozinho: bloquear de vez é decisão de quem lê a fila.
 */

/** Mensagens da pessoa por hora. Acima disso o agente cala até a hora virar. */
export const MENSAGENS_POR_HORA = 40;

/** Quanto dura o silêncio de quem pareceu robô. Vence sozinho. */
export const SILENCIO_POR_SUSPEITA_EM_HORAS = 6;

/** A mesma frase fixa sai no máximo uma vez nesta janela, por contato. */
export const FRASE_FIXA_UMA_VEZ_A_CADA_MINUTOS = 30;

const RESPOSTA_RAPIDA_EM_MS = 3_000;
/** O carimbo da Meta vem em segundos inteiros: até 1 s "antes" da nossa resposta ainda é depois. */
const FOLGA_DO_CARIMBO_EM_MS = 1_000;
/** Abaixo disso o texto repetido é "oi", "?", "alô" — gente faz. */
const TEXTO_LONGO = 20;

export type SinalDeRobo =
  | 'respondeu_rapido_demais'
  | 'repetiu_o_mesmo_texto'
  /** O mesmo texto longo pela quinta vez na hora. Conta como dois. */
  | 'repetiu_muitas_vezes'
  | 'frase_de_robo';

/**
 * Frases que gente não escreve numa conversa com uma agência: menu numerado,
 * "assistente virtual", "digite o CPF". Tiradas do que os robôs de outubro
 * mandaram. "Não entendi" fica de fora — gente escreve.
 */
const FRASES_DE_ROBO: RegExp[] = [
  /🤖/u,
  /\b(assistente|atendente) virtual\b/,
  /\bautoatendimento\b/,
  /\b(atendimento|mensagem|resposta) automatica\b/,
  /\b(digite|escolha|selecione)\b.{0,30}\bop(cao|coes)\b/,
  /\bdigite\b.{0,30}\b(cpf|cnpj|protocolo|codigo)\b/,
  /\bencerrar\b.{0,20}\bsessao\b/,
  // Menu: um "1-" e um "2-" (ou "1)", "1.") na mesma mensagem.
  /(^|\s)\*?1\s*[-–.)]\*?\s[\s\S]*(^|\s)\*?2\s*[-–.)]\*?\s/,
];

export function pareceFraseDeRobo(texto: string): boolean {
  const normalizado = texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return FRASES_DE_ROBO.some((frase) => frase.test(normalizado));
}

export function sinaisDeRobo({
  texto,
  recebidaEm,
  vezesDesteTexto,
  ultimaFalaDoAgenteEm,
}: {
  texto: string;
  recebidaEm: Date;
  /** Quantas vezes este texto já chegou na última hora, sem contar o de agora. */
  vezesDesteTexto: number;
  ultimaFalaDoAgenteEm: Date | undefined;
}): SinalDeRobo[] {
  const sinais: SinalDeRobo[] = [];

  if (ultimaFalaDoAgenteEm !== undefined) {
    const intervalo = recebidaEm.getTime() - ultimaFalaDoAgenteEm.getTime();
    if (intervalo >= -FOLGA_DO_CARIMBO_EM_MS && intervalo <= RESPOSTA_RAPIDA_EM_MS) {
      sinais.push('respondeu_rapido_demais');
    }
  }

  if (vezesDesteTexto >= 2) sinais.push('repetiu_o_mesmo_texto');
  if (vezesDesteTexto >= 4 && texto.trim().length >= TEXTO_LONGO)
    sinais.push('repetiu_muitas_vezes');
  if (pareceFraseDeRobo(texto)) sinais.push('frase_de_robo');

  return sinais;
}

export function pareceRobo(sinais: SinalDeRobo[]): boolean {
  const peso = sinais.reduce((soma, sinal) => soma + (sinal === 'repetiu_muitas_vezes' ? 2 : 1), 0);
  return peso >= 2;
}

const DESCRICAO: Record<SinalDeRobo, string> = {
  respondeu_rapido_demais: 'respondeu em menos de 3 segundos',
  repetiu_o_mesmo_texto: 'mandou o mesmo texto pela terceira vez na hora',
  repetiu_muitas_vezes: 'mandou o mesmo texto longo cinco vezes ou mais na hora',
  frase_de_robo: 'escreveu como robô de atendimento (menu, "assistente virtual", "digite o CPF")',
};

/** Os sinais em português, para o cartão da fila. */
export function descreverSinais(sinais: SinalDeRobo[]): string {
  const frases = sinais.map((sinal) => DESCRICAO[sinal]);
  return `${frases.join('; ')}.`.replace(/^./, (letra) => letra.toUpperCase());
}
