/**
 * Os prazos de uma cobrança — ADR-0018.
 *
 * Função pura, como o cálculo da taxa: não sabe de conta, de banco nem de
 * relógio global. O `agora` entra como parâmetro porque é o que permite testar
 * o minuto 20 sem esperar vinte minutos, e porque um `new Date()` escondido
 * aqui dentro é como um teste passa na máquina de quem escreveu e falha no CI.
 */

const MINUTO = 60 * 1000;

/**
 * Trinta minutos para pagar.
 *
 * É o número que a interface já prometia antes de haver cobrança de verdade —
 * `MetodoDePagamento.tsx` dizia "válidos por 30 minutos" sobre um andaime. O
 * prazo vem de o PIX ser instantâneo: esticá-lo não ajuda quem vai pagar
 * agora, e deixa pendurada uma cobrança que o cliente esqueceu que pediu.
 */
export const VALIDADE_EM_MINUTOS = 30;

/**
 * O lembrete cai no minuto 20, **com o QR ainda vivo**.
 *
 * Dez minutos antes de expirar e não trinta e um: um lembrete que chega depois
 * do prazo não é lembrete, é aviso de óbito. A pessoa precisa poder agir sobre
 * a mensagem que recebeu, e para isso o código que ela tem na mão ainda tem de
 * funcionar quando ela voltar ao banco.
 */
export const LEMBRETE_EM_MINUTOS = 20;

/**
 * Pago continua legível por quinze minutos.
 *
 * O suficiente para a pessoa conferir o que pagou e falar com o agente, e não
 * mais que isso: a referência é credencial bearer, e credencial que não expira
 * é credencial que vaza em histórico de navegador e em print de tela mandado
 * para o grupo da família.
 */
export const LEITURA_APOS_PAGAR_EM_MINUTOS = 15;

export type EstadoDaCobranca = 'aberta' | 'paga' | 'vencida' | 'cancelada' | 'reembolsada';

/**
 * O que o agendamento precisa fazer com esta cobrança agora.
 *
 * União discriminada e não booleanos soltos: com `deveLembrar` e `deveExpirar`
 * separados existe o estado em que os dois são verdadeiros, e quem chama tem
 * de inventar a precedência. Aqui a precedência é decidida uma vez, aqui.
 */
export type ProximoPasso =
  | { tipo: 'nada' }
  /** Hora do follow-up: o agente cobra urgência com o código ainda válido. */
  | { tipo: 'lembrar' }
  /** Passou dos 30 minutos sem pagar. A cobrança morre e se oferece outra. */
  | { tipo: 'expirar' }
  /** Paga, e a janela de leitura fechou. A referência deixa de responder. */
  | { tipo: 'encerrar' };

export type PrazosDaCobranca = {
  estado: EstadoDaCobranca;
  criadaEm: Date;
  pagaEm?: Date | undefined;
  /** Quando o lembrete já foi mandado. Evita mandar a cada passada do cron. */
  lembradaEm?: Date | undefined;
};

/** Quando o PIX desta cobrança deixa de ser pagável. */
export function venceEm(criadaEm: Date): Date {
  return new Date(criadaEm.getTime() + VALIDADE_EM_MINUTOS * MINUTO);
}

export function proximoPasso(cobranca: PrazosDaCobranca, agora: Date): ProximoPasso {
  /*
    **Pago decide primeiro, e isso não é ordem arbitrária.**

    Quem paga no minuto 29 tem a janela de leitura até o minuto 44 — depois do
    vencimento da própria cobrança. Se o teste dos 30 minutos viesse antes,
    essa pessoa veria "expirada" na tela um minuto depois de pagar, e a
    cobrança seria encerrada como não paga. O estado manda; o relógio só diz
    quando o estado muda de novo.
  */
  if (cobranca.estado === 'paga') {
    if (cobranca.pagaEm === undefined) return { tipo: 'nada' };

    const fecha = cobranca.pagaEm.getTime() + LEITURA_APOS_PAGAR_EM_MINUTOS * MINUTO;
    return agora.getTime() >= fecha ? { tipo: 'encerrar' } : { tipo: 'nada' };
  }

  // Cancelada, vencida ou reembolsada já são desfechos. O cron não tem o que
  // fazer com elas, e tentar expirar o que já expirou é como um lembrete sai
  // para quem desistiu há uma semana.
  if (cobranca.estado !== 'aberta') return { tipo: 'nada' };

  const idadeEmMinutos = (agora.getTime() - cobranca.criadaEm.getTime()) / MINUTO;

  if (idadeEmMinutos >= VALIDADE_EM_MINUTOS) return { tipo: 'expirar' };

  if (idadeEmMinutos >= LEMBRETE_EM_MINUTOS && cobranca.lembradaEm === undefined) {
    return { tipo: 'lembrar' };
  }

  return { tipo: 'nada' };
}

/**
 * Se a referência ainda revela a cobrança.
 *
 * **Só o relógio decide, nunca o estado.** A primeira versão derivava isto de
 * `proximoPasso`, e tinha um defeito que só aparece com o cron atrasado: uma
 * cobrança aberta no minuto 31 dava página genérica de "não vale mais", e a
 * mesma cobrança um segundo depois de o cron marcá-la `vencida` passava a
 * revelar valor e negócio. A mesma situação, duas respostas, decididas por
 * quando o agendamento rodou. Agora a regra é temporal e independente:
 *
 *   pagou  → revela até `pagaEm` + 15 min
 *   não    → revela até `criadaEm` + 30 min
 *
 * Quando devolve `false`, a tela diz que o link não vale mais e **nada além
 * disso**. É a mesma postura dos quatro desfechos do link mágico: quem tem uma
 * referência vencida não ganha de brinde o nome do negócio e o valor.
 */
export function podeSerLida(cobranca: PrazosDaCobranca, agora: Date): boolean {
  if (cobranca.estado === 'paga' && cobranca.pagaEm !== undefined) {
    return agora.getTime() < cobranca.pagaEm.getTime() + LEITURA_APOS_PAGAR_EM_MINUTOS * MINUTO;
  }

  return agora.getTime() < cobranca.criadaEm.getTime() + VALIDADE_EM_MINUTOS * MINUTO;
}
