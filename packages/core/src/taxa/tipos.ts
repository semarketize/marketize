/**
 * A taxa de gestão — ADR-0009.
 *
 * **Por que isto vive em `core` e não em `fixtures`.** O pacote de fixtures
 * declara no próprio índice que será apagado quando a origem real existir. O
 * cálculo da taxa é o oposto disso: é o contrato de dinheiro do produto, tem
 * teste de borda exigido pelo ROADMAP na Fase 7, e precisa rodar igual na tela
 * e no servidor. Um cálculo de dinheiro duplicado entre os dois é como as duas
 * pontas passam a discordar sobre quanto alguém deve.
 */

/**
 * Dinheiro em **centavos, sempre inteiro**.
 *
 * O invariante do projeto diz "dinheiro em `numeric(14,2)`, nunca float". Em
 * TypeScript o equivalente é inteiro em centavos: `0.1 + 0.2 !== 0.3` é
 * verdade aqui como em qualquer lugar, e uma tela de cobrança é onde o
 * centavo perdido aparece. A conversão para reais acontece na borda da
 * interface, nunca no meio da conta.
 */
export type Centavos = number;

/**
 * A fração da faixa em **pontos-base**: 3000 = 30%.
 *
 * Também inteiro, e pelo mesmo motivo. `valor * 0.30` introduz float no meio
 * de uma conta que começou exata; `valor * 3000 / 10000` não.
 */
export type PontosBase = number;

export type Faixa = {
  /** Investimento acumulado no ciclo a partir do qual esta faixa vale. */
  piso: Centavos;
  /**
   * A fração cobrada. **Ausente significa negociado**, não zero — a faixa de
   * R$ 1 milhão para cima não tem percentual publicado no MND, e devolver 0
   * ali produziria uma cobrança de nada em vez de um encaminhamento comercial.
   */
  pontosBase?: PontosBase;
};

/**
 * A tabela do MND (seção 4), em ordem decrescente de piso.
 *
 * Decrescente porque `faixaDe` percorre até o primeiro piso alcançado — com a
 * ordem invertida, todo acumulado cairia na primeira linha.
 *
 * O sufixo `_00` de cada piso são os centavos: `2_000_00` é R$ 2.000,00, não
 * R$ 200.000. Escrevi os cinco cem vezes maiores na primeira tentativa, e
 * foram os testes de borda do ROADMAP que pegaram — não a revisão do código,
 * onde os separadores de milhar fazem o número errado parecer certo.
 */
export const FAIXAS: readonly Faixa[] = [
  { piso: 1_000_000_00 }, // R$ 1.000.000,00 — negociado caso a caso
  { piso: 100_000_00, pontosBase: 1000 }, // R$ 100.000,00 — 10%
  { piso: 10_000_00, pontosBase: 1500 }, // R$ 10.000,00 — 15%
  { piso: 2_000_00, pontosBase: 2000 }, // R$ 2.000,00 — 20%
  { piso: 0, pontosBase: 3000 }, // 30%
];

/**
 * O que uma nova declaração de verba produz.
 *
 * União discriminada, e não um `pontosBase` opcional: o ROADMAP exige que
 * acima de R$ 1 milhão o sistema devolva "negociado" e **nunca** um
 * percentual. Com união, quem chama é obrigado pelo compilador a tratar o
 * caso; com campo opcional, esquecer produz `undefined` virando zero numa
 * multiplicação.
 */
export type ResultadoDaCobranca =
  | {
      tipo: 'calculada';
      pontosBase: PontosBase;
      /** Quanto desta declaração saiu da verba sem taxa. */
      saldoUsado: Centavos;
      /** O que o ciclo inteiro deve, já com a faixa nova. */
      devido: Centavos;
      /** O que cobrar agora. Nunca negativo. */
      aCobrar: Centavos;
      /** Taxa paga a mais porque a faixa melhorou no meio do ciclo. */
      excesso: Centavos;
      /** O excesso convertido em verba sem taxa, na faixa vigente. */
      verbaGerada: Centavos;
    }
  | {
      tipo: 'negociado';
      saldoUsado: Centavos;
    };

/**
 * O incentivo de faixa — o que falta para a próxima e o que ela devolve.
 *
 * **Só existe quando a conta fecha a favor do cliente.** É invariante do
 * projeto, e mora numa função só (`incentivoDeFaixa`) exatamente para não
 * depender de cada tela lembrar da regra. A tabela do MND tem zonas em que
 * declarar mais paga **menos** taxa em valor absoluto — abaixo delas, sugerir
 * que a pessoa invista mais seria empurrão, não incentivo.
 */
export type IncentivoDeFaixa = {
  /** O acumulado que dispara a faixa nova. */
  limiar: Centavos;
  /** Quanto falta declarar para alcançá-lo. */
  falta: Centavos;
  pontosBase: PontosBase;
  /** Quanto a taxa do ciclo **cai**, em centavos. Sempre positivo. */
  economia: Centavos;
  /** A verba sem taxa que o excesso vira ao cruzar. */
  verbaGerada: Centavos;
};
