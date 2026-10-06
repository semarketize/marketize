import {
  FAIXAS,
  type Centavos,
  type IncentivoDeFaixa,
  type PontosBase,
  type ResultadoDaCobranca,
} from './tipos';

/**
 * O cálculo da taxa de gestão — ADR-0009.
 *
 * Três regras governam tudo aqui:
 *
 * 1. **A faixa vem do acumulado do ciclo**, não da campanha. Três campanhas de
 *    R$ 100, R$ 1.800 e R$ 100 somam R$ 2.000 e colocam a conta na faixa de
 *    20% — retroativamente, incluindo as duas primeiras.
 * 2. **A faixa nunca piora dentro do ciclo.** O acumulado só sobe, então o
 *    percentual só cai.
 * 3. **Verba sem taxa é consumida antes de qualquer cobrança nova.** Ela conta
 *    para a faixa, mas não para o devido — foi taxada num ciclo anterior.
 */

/** Percentual aplicado a um valor, sem sair dos inteiros. */
function aplicar(valor: Centavos, pontosBase: PontosBase): Centavos {
  return Math.round((valor * pontosBase) / 10_000);
}

/**
 * A faixa de um acumulado. `undefined` significa **negociado**, não zero.
 *
 * Percorre a tabela até o primeiro piso alcançado. `FAIXAS` está em ordem
 * decrescente, e a última linha tem piso zero, então sempre há resposta.
 */
export function faixaDe(acumulado: Centavos): PontosBase | undefined {
  const faixa = FAIXAS.find((candidata) => acumulado >= candidata.piso);
  return faixa?.pontosBase;
}

/**
 * O que cobrar por uma nova declaração de verba no ciclo corrente.
 *
 * Tudo em centavos. Quem chama guarda o estado do ciclo; esta função é pura e
 * não sabe de conta, de data nem de banco — é o que permite ela rodar igual na
 * tela e no servidor.
 */
export function calcularCobranca({
  declarado,
  acumuladoTaxavel = 0,
  saldoConsumido = 0,
  jaPago = 0,
  saldoDisponivel = 0,
  verbaGeradaNoCiclo = 0,
}: {
  /** A verba que o cliente está declarando agora. */
  declarado: Centavos;
  /** Verba já declarada **e paga** neste ciclo. */
  acumuladoTaxavel?: Centavos;
  /** Verba sem taxa já consumida neste ciclo. */
  saldoConsumido?: Centavos;
  /** Taxa já cobrada neste ciclo. */
  jaPago?: Centavos;
  /** Verba sem taxa disponível, dentro da validade. */
  saldoDisponivel?: Centavos;
  /**
   * O crédito que **este ciclo** já gerou por melhora de faixa.
   *
   * Serve a uma coisa só: descontar de `saldoDisponivel` o que nasceu agora,
   * porque crédito do ciclo corrente não se usa no ciclo corrente. Sem isso o
   * mesmo crédito contava duas vezes a favor do cliente — uma ao devolver o
   * excesso, outra ao reduzir a base taxável.
   *
   * Quem chama guarda o `verbaGerada` da última chamada **substituindo**, não
   * somando: o valor devolvido é o total do ciclo, e somar fabricava crédito
   * do nada.
   *
   * Não é estado que a função guarda — ela é pura, e quem chama persiste isto
   * como já persiste `jaPago` e `acumuladoTaxavel`.
   */
  verbaGeradaNoCiclo?: Centavos;
}): ResultadoDaCobranca {
  /*
    **O crédito nascido neste ciclo não vale neste ciclo.**

    O saldo entra primeiro, sempre: um cliente com crédito disponível não pode
    ser cobrado por verba que ele já pagou antes — isso é cobrar duas vezes, e
    é invariante do projeto.

    Mas "já pagou antes" é a premissa inteira, e ela não vale para o crédito
    que acabou de nascer. Quando a faixa melhora no meio do ciclo, o excesso
    vira crédito; deixá-lo ser consumido no mesmo ciclo o conta **duas vezes a
    favor do cliente** — uma ao devolver o excesso, outra ao reduzir a base
    taxável. Medido: R$ 2.500 fatiados em cinco custavam 18% contra os 20% da
    mesma verba declarada de uma vez, porque a base caía de R$ 2.500 para
    R$ 2.250.

    Descontar aqui, e não confiar em quem chama: `saldoDisponivel` vem do
    banco e inclui tudo que está dentro da validade. Exigir que cada chamador
    subtraia o do ciclo corrente seria espalhar a regra por todo lugar que
    cobra — e é onde um deles esquece.
  */
  const saldoDeCiclosAnteriores = Math.max(0, saldoDisponivel - verbaGeradaNoCiclo);
  const saldoUsado = Math.min(Math.max(0, declarado), saldoDeCiclosAnteriores);
  const novoTaxavel = Math.max(0, declarado) - saldoUsado;

  const taxavel = acumuladoTaxavel + novoTaxavel;
  const paraFaixa = taxavel + saldoConsumido + saldoUsado;

  const pontosBase = faixaDe(paraFaixa);
  if (pontosBase === undefined) return { tipo: 'negociado', saldoUsado };

  const devido = aplicar(taxavel, pontosBase);

  // Os dois nunca são positivos ao mesmo tempo: ou o ciclo deve mais do que já
  // pagou, ou pagou mais do que deve. O `max(0, …)` de cada lado é o que
  // impede uma cobrança negativa virar crédito silencioso na tela.
  const aCobrar = Math.max(0, devido - jaPago);
  const excesso = Math.max(0, jaPago - devido);

  /*
    O excesso vira verba, não dinheiro de volta — e a conversão é **exata**,
    não cortesia: `excesso ÷ faixa` é precisamente a verba que aquele
    pagamento comprava na faixa nova.

    No exemplo que fechou a Q6: R$ 570 pagos sobre R$ 2.000 declarados geram
    R$ 850 de verba sem taxa, e (2.000 + 850) × 20% = R$ 570. A faixa aplicada
    ao total gerenciado continua cravada. Nenhum lado perde, e é isso que
    permite dizer ao cliente que ele não está sendo compensado — está sendo
    acertado.
  */
  /*
    **`verbaGerada` é o total do ciclo, não um incremento.** Quem chama
    substitui o valor guardado; somar é o defeito que isto conserta.

    A primeira correção fez a função devolver o incremento, e aquilo resolvia
    metade: o crédito parava de se multiplicar, mas nunca **encolhia**. O
    excesso é transitório — na vigésima declaração de R$ 100 o ciclo devia
    R$ 400 contra R$ 570 pagos, e R$ 170 de excesso valiam R$ 850 de crédito;
    cinco declarações depois o devido subiu para R$ 500, o excesso caiu para
    R$ 70, e o crédito certo passou a ser R$ 350. Com incremento acumulado o
    saldo ficava nos R$ 850, e os R$ 500 a mais eram gestão de graça.

    O total sempre se lê da mesma identidade: o que foi pago, na faixa
    vigente, compra tanto de verba gerenciada; o que sobra depois do declarado
    é o crédito.
  */
  const verbaGerada = excesso === 0 ? 0 : Math.round((excesso * 10_000) / pontosBase);

  return { tipo: 'calculada', pontosBase, saldoUsado, devido, aCobrar, excesso, verbaGerada };
}

/**
 * O menor ganho que justifica ocupar espaço na tela com o incentivo.
 *
 * Bem em cima do ponto de virada a economia é de centavos, e "economize
 * R$ 0,04" gasta mais atenção do que devolve. Um real é o piso arbitrário
 * porém explícito — melhor um número que alguém possa discutir do que uma
 * condição implícita em `> 0`.
 */
const ECONOMIA_MINIMA: Centavos = 100;

/**
 * O que falta para a próxima faixa — **e só quando ela sai mais barata**.
 *
 * A tabela do MND tem degraus, e degrau cria zona morta: entre R$ 1.333,34 e
 * R$ 1.999,99, declarar mais paga *menos* taxa em valor absoluto. R$ 1.800 a
 * 30% custa R$ 540; R$ 2.000 a 20% custa R$ 400. Investir R$ 200 a mais
 * devolve R$ 140.
 *
 * Abaixo do ponto de virada a conta se inverte, e aí sugerir que a pessoa
 * invista mais seria empurrar despesa que rende a nós — exatamente o que o
 * invariante do projeto proíbe. Esta função devolve `undefined` nesse caso, e
 * é por isso que a regra mora aqui e não em cada tela.
 */
export function incentivoDeFaixa({
  acumuladoTaxavel,
  saldoConsumido = 0,
  saldoDisponivel = 0,
}: {
  acumuladoTaxavel: Centavos;
  saldoConsumido?: Centavos;
  /**
   * Verba sem taxa ainda disponível. Entra na conta porque ela cobre parte do
   * que falta **sem gerar cobrança** — ignorá-la fazia o incentivo prometer
   * menos do que `calcularCobranca` de fato entrega, e duas telas do mesmo
   * fluxo mostrando números diferentes é pior do que não mostrar nenhum.
   */
  saldoDisponivel?: Centavos;
}): IncentivoDeFaixa | undefined {
  const paraFaixa = acumuladoTaxavel + saldoConsumido;

  const atual = faixaDe(paraFaixa);
  if (atual === undefined) return undefined; // já está em negociado

  // O próximo piso acima do acumulado. `FAIXAS` é decrescente, então o último
  // que ainda está acima é o degrau imediatamente seguinte.
  const proxima = [...FAIXAS].reverse().find((faixa) => faixa.piso > paraFaixa);
  if (proxima?.pontosBase === undefined) return undefined; // o degrau seguinte é negociado

  const falta = proxima.piso - paraFaixa;
  const custoHoje = aplicar(acumuladoTaxavel, atual);

  // A simulação tem de percorrer o mesmo caminho da cobrança: o saldo entra
  // primeiro, e só o que sobra dele vira verba taxável nova.
  const doSaldo = Math.min(falta, saldoDisponivel);
  const taxavelNoLimiar = acumuladoTaxavel + (falta - doSaldo);
  const custoNoLimiar = aplicar(taxavelNoLimiar, proxima.pontosBase);

  const economia = custoHoje - custoNoLimiar;
  if (economia < ECONOMIA_MINIMA) return undefined;

  return {
    limiar: proxima.piso,
    falta,
    pontosBase: proxima.pontosBase,
    economia,
    verbaGerada: Math.round((economia * 10_000) / proxima.pontosBase),
  };
}
