/**
 * O briefing — o que o Estrategista precisa saber antes de escrever.
 *
 * Os oito campos são os do questionário de `/comecar`, na mesma ordem. As duas
 * entradas — conversa e portal — escrevem no mesmo contexto versionado
 * (RF-63), e campos com nomes diferentes nos dois lados seriam dois briefings
 * fingindo ser um.
 *
 * Texto livre em quase tudo, de propósito. "Quem entra na sua loja" respondido
 * pelo dono vale mais do que uma faixa etária escolhida num menu, e é texto que
 * o Estrategista lê. A exceção é a verba: ela é número porque vira conta.
 */
export type Briefing = {
  nomeDoNegocio: string | null;
  /** O que o negócio faz, nas palavras do dono: "padaria", "clínica odontológica". */
  segmento: string | null;
  /** Bairro e cidade. O raio de anúncio parte daqui. */
  ondeFica: string | null;
  /** Até onde vale a pena aparecer: "2 km", "o bairro", "a cidade". */
  raio: string | null;
  publico: string | null;
  oQueMaisVende: string | null;
  /** Se desse tudo certo em três meses, o que teria mudado. */
  objetivo: string | null;
  /** Em reais inteiros. O centavo não muda plano nenhum. */
  verbaMensal: number | null;
};

export type CampoDoBriefing = keyof Briefing;

/**
 * Como cada campo é chamado quando o agente pergunta por ele.
 *
 * Vai para o contexto do modelo como lista do que falta, e é por isso que o
 * texto é pergunta de gente e não nome de coluna.
 */
export const ROTULOS: Record<CampoDoBriefing, string> = {
  nomeDoNegocio: 'o nome do negócio',
  segmento: 'o que o negócio faz',
  ondeFica: 'onde fica (bairro e cidade)',
  raio: 'até onde vale a pena aparecer',
  publico: 'quem costuma comprar',
  oQueMaisVende: 'o que mais vende',
  objetivo: 'o que quer que mude nos próximos três meses',
  verbaMensal: 'quanto pode investir por mês em anúncio',
};

export const CAMPOS = Object.keys(ROTULOS) as CampoDoBriefing[];

export const BRIEFING_VAZIO: Briefing = {
  nomeDoNegocio: null,
  segmento: null,
  ondeFica: null,
  raio: null,
  publico: null,
  oQueMaisVende: null,
  objetivo: null,
  verbaMensal: null,
};

/** O que ainda falta, na ordem em que vale a pena perguntar. */
export function faltando(briefing: Briefing): CampoDoBriefing[] {
  return CAMPOS.filter((campo) => vazio(briefing[campo]));
}

export function estaCompleto(briefing: Briefing): boolean {
  return faltando(briefing).length === 0;
}

/**
 * O briefing de antes com o que esta mensagem ensinou por cima.
 *
 * **Só o que veio preenchido sobrescreve.** O modelo devolve nulo em tudo que
 * a mensagem não tocou, e nulo apagando o que a pessoa disse ontem faria o
 * briefing andar para trás a cada "oi".
 *
 * Devolve `undefined` quando nada mudou: gravar versão nova de um briefing
 * idêntico encheria o histórico de versões sem diferença nenhuma (RF-08).
 */
export function mesclar(atual: Briefing, novo: Briefing): Briefing | undefined {
  const mesclado: Briefing = { ...atual };
  let mudou = false;

  for (const campo of CAMPOS) {
    const valor = novo[campo];
    if (vazio(valor) || valor === atual[campo]) continue;
    (mesclado as Record<CampoDoBriefing, unknown>)[campo] =
      typeof valor === 'string' ? valor.trim() : valor;
    mudou = true;
  }

  return mudou ? mesclado : undefined;
}

function vazio(valor: string | number | null): boolean {
  if (valor === null) return true;
  if (typeof valor === 'string') return valor.trim() === '';
  // Verba zero ou negativa não é verba — é o modelo lendo "ainda não sei" como 0.
  return !Number.isFinite(valor) || valor <= 0;
}

/**
 * Um `Briefing` a partir do que veio do banco — `jsonb`, então `unknown`.
 *
 * Campo com tipo errado vira nulo em vez de exceção: o pior desfecho de um
 * briefing gravado torto é o agente perguntar de novo, e isso é melhor do que
 * a conversa inteira parar por causa de um campo.
 */
export function briefingDe(dados: unknown): Briefing {
  const objeto =
    typeof dados === 'object' && dados !== null ? (dados as Record<string, unknown>) : {};
  const briefing: Briefing = { ...BRIEFING_VAZIO };

  for (const campo of CAMPOS) {
    const valor = objeto[campo];
    if (campo === 'verbaMensal') {
      briefing.verbaMensal = typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
    } else {
      briefing[campo] = typeof valor === 'string' ? valor : null;
    }
  }

  return briefing;
}
