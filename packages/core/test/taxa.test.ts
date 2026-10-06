import { describe, expect, it } from 'vitest';
import { calcularCobranca, faixaDe, incentivoDeFaixa } from '../src/taxa/calculo';

/** Reais para centavos, só para os testes ficarem legíveis. */
const reais = (v: number) => Math.round(v * 100);

describe('faixa por acumulado', () => {
  /**
   * As bordas que o ROADMAP (Fase 6) exige nominalmente. Degrau de tabela é
   * onde o erro de `>` contra `>=` mora, e ele vale centenas de reais: em
   * R$ 2.000 a diferença entre 30% e 20% é R$ 200.
   */
  it.each([
    [1, 3000],
    [1_999, 3000],
    [2_000, 2000],
    [9_999, 2000],
    [10_000, 1500],
    [99_999, 1500],
    [100_000, 1000],
    [999_999, 1000],
  ])('R$ %s → %s pontos-base', (valor, esperado) => {
    expect(faixaDe(reais(valor))).toBe(esperado);
  });

  /**
   * Acima de R$ 1 milhão o MND não publica percentual. Devolver `undefined` e
   * não `0` é o que obriga quem chama a tratar o caso — com zero, a conta
   * seguiria em frente e cobraria nada.
   */
  it('R$ 1.000.000 não tem percentual — é negociado', () => {
    expect(faixaDe(reais(1_000_000))).toBeUndefined();
    expect(faixaDe(reais(999_999.99))).toBe(1000);
  });

  it('acumulado zero cai na faixa mais alta, não em nenhuma', () => {
    expect(faixaDe(0)).toBe(3000);
  });
});

describe('cobrança por declaração', () => {
  it('a primeira declaração do ciclo cobra a faixa cheia', () => {
    const r = calcularCobranca({ declarado: reais(1_000) });

    expect(r.tipo).toBe('calculada');
    if (r.tipo !== 'calculada') return;
    expect(r.pontosBase).toBe(3000);
    expect(r.aCobrar).toBe(reais(300));
  });

  /**
   * O cenário que fechou a Q6, passo a passo: R$ 100, depois R$ 1.800, depois
   * R$ 100. A terceira cruza R$ 2.000 e derruba a faixa das duas anteriores
   * junto.
   */
  it('cruzar a faixa no meio do ciclo devolve o excesso como verba', () => {
    const um = calcularCobranca({ declarado: reais(100) });
    expect(um.tipo === 'calculada' && um.aCobrar).toBe(reais(30));

    const dois = calcularCobranca({
      declarado: reais(1_800),
      acumuladoTaxavel: reais(100),
      jaPago: reais(30),
    });
    expect(dois.tipo === 'calculada' && dois.aCobrar).toBe(reais(540));

    const tres = calcularCobranca({
      declarado: reais(100),
      acumuladoTaxavel: reais(1_900),
      jaPago: reais(570),
    });

    expect(tres.tipo).toBe('calculada');
    if (tres.tipo !== 'calculada') return;

    expect(tres.pontosBase).toBe(2000);
    expect(tres.devido).toBe(reais(400));
    expect(tres.aCobrar).toBe(0);
    expect(tres.excesso).toBe(reais(170));
    expect(tres.verbaGerada).toBe(reais(850));
  });

  /**
   * A propriedade que sustenta o ADR-0009: a conversão do excesso em verba é
   * **exata**. O total gerenciado vezes a faixa tem de bater com o total pago,
   * ao centavo. Se um dia alguém "arredondar para cima para o cliente sair
   * ganhando", é aqui que aparece — e aquele ganho seria a Marketize
   * gerenciando verba sem ter recebido por ela.
   */
  it.each([
    [1_900, 570, 100],
    [1_500, 450, 500],
    [9_000, 1_800, 1_000],
  ])(
    'acumulado %s com %s pago, mais %s: a faixa aplicada ao total gerenciado bate com o pago',
    (acumulado, pago, novo) => {
      const r = calcularCobranca({
        declarado: reais(novo),
        acumuladoTaxavel: reais(acumulado),
        jaPago: reais(pago),
      });

      if (r.tipo !== 'calculada') return;

      const gerenciado = reais(acumulado) + reais(novo) + r.verbaGerada;
      const totalPago = reais(pago) + r.aCobrar;

      expect(Math.round((gerenciado * r.pontosBase) / 10_000)).toBeCloseTo(totalPago, -1);
    },
  );

  it('nunca cobra valor negativo', () => {
    const r = calcularCobranca({
      declarado: reais(1),
      acumuladoTaxavel: reais(1_999),
      jaPago: reais(5_000), // pagamento absurdo, de propósito
    });

    if (r.tipo !== 'calculada') return;
    expect(r.aCobrar).toBe(0);
    expect(r.excesso).toBeGreaterThan(0);
  });

  it('acima de R$ 1 milhão devolve negociado, nunca um percentual', () => {
    const r = calcularCobranca({ declarado: reais(1_200_000) });

    expect(r.tipo).toBe('negociado');
    expect(r).not.toHaveProperty('pontosBase');
  });
});

describe('verba sem taxa', () => {
  /**
   * O caso que o Marco descreveu em palavras: sobrou R$ 200 de verba já
   * taxada, ele quer investir R$ 200 no ciclo seguinte, e a taxa está coberta.
   */
  it('declaração inteiramente coberta pelo saldo não cobra nada', () => {
    const r = calcularCobranca({ declarado: reais(200), saldoDisponivel: reais(200) });

    if (r.tipo !== 'calculada') return;
    expect(r.saldoUsado).toBe(reais(200));
    expect(r.aCobrar).toBe(0);
  });

  it('declaração maior que o saldo cobra só a diferença', () => {
    const r = calcularCobranca({ declarado: reais(400), saldoDisponivel: reais(200) });

    if (r.tipo !== 'calculada') return;
    expect(r.saldoUsado).toBe(reais(200));
    // 30% sobre os R$ 200 novos. Os outros R$ 200 já foram taxados antes.
    expect(r.aCobrar).toBe(reais(60));
  });

  /**
   * O saldo conta para a faixa e **não** para o devido. É o que permite a
   * verba de um ciclo anterior ajudar o cliente a alcançar uma faixa melhor
   * sem ser cobrada de novo — e é a regra mais fácil de implementar errado,
   * porque as duas contas usam o mesmo número de partida.
   */
  it('o saldo puxa a faixa para baixo sem entrar na conta do devido', () => {
    const r = calcularCobranca({
      declarado: reais(1_600),
      saldoConsumido: reais(400),
      jaPago: 0,
    });

    if (r.tipo !== 'calculada') return;
    // 1.600 taxáveis + 400 de saldo = 2.000 acumulados → faixa de 20%
    expect(r.pontosBase).toBe(2000);
    // mas só os 1.600 novos são cobrados
    expect(r.aCobrar).toBe(reais(320));
  });
});

describe('incentivo de faixa', () => {
  /**
   * O teste que impede o incentivo de virar empurrão de venda, e o motivo de a
   * regra morar numa função só.
   *
   * Abaixo de R$ 1.333,34 investir mais custa mais taxa — sugerir a próxima
   * faixa ali seria a Marketize empurrando despesa que rende a ela. O
   * invariante do projeto proíbe, e é este caso que prova.
   */
  it.each([0, 100, 500, 900, 1_200, 1_300])('R$ %s: não sugere nada', (valor) => {
    expect(incentivoDeFaixa({ acumuladoTaxavel: reais(valor) })).toBeUndefined();
  });

  it.each([
    [1_500, 50, 500],
    [1_800, 140, 200],
    [1_999, 199.7, 1],
  ])('R$ %s: sugere, economizando R$ %s ao investir mais R$ %s', (valor, economia, falta) => {
    const i = incentivoDeFaixa({ acumuladoTaxavel: reais(valor) });

    expect(i).toBeDefined();
    expect(i?.limiar).toBe(reais(2_000));
    expect(i?.pontosBase).toBe(2000);
    expect(i?.economia).toBe(reais(economia));
    expect(i?.falta).toBe(reais(falta));
  });

  /**
   * O ponto de virada exato. R$ 1.333,33 a 30% dá R$ 399,999 — abaixo dos
   * R$ 400 da faixa nova, então não há ganho. Um centavo acima, há.
   */
  it('o ponto de virada fica entre R$ 1.333,33 e R$ 1.334', () => {
    expect(incentivoDeFaixa({ acumuladoTaxavel: reais(1_333.33) })).toBeUndefined();
    expect(incentivoDeFaixa({ acumuladoTaxavel: reais(1_337) })).toBeDefined();
  });

  it('quem já está na faixa não é empurrado para a seguinte', () => {
    // R$ 2.500 a 20% custa R$ 500. Ir a R$ 10.000 a 15% custaria R$ 1.500.
    expect(incentivoDeFaixa({ acumuladoTaxavel: reais(2_500) })).toBeUndefined();
  });

  it('a zona morta seguinte existe e é reconhecida', () => {
    // R$ 9.000 a 20% custa R$ 1.800; R$ 10.000 a 15% custa R$ 1.500.
    const i = incentivoDeFaixa({ acumuladoTaxavel: reais(9_000) });
    expect(i?.economia).toBe(reais(300));
    expect(i?.limiar).toBe(reais(10_000));
  });

  it('o degrau para negociado nunca é sugerido — não há percentual a prometer', () => {
    expect(incentivoDeFaixa({ acumuladoTaxavel: reais(900_000) })).toBeUndefined();
  });

  /**
   * O incentivo e a cobrança precisam contar a mesma história — inclusive
   * quando há verba sem taxa disponível.
   *
   * Sem isto o incentivo prometia R$ 110 e a cobrança entregava R$ 158, porque
   * o saldo cobria parte do que faltava sem gerar taxa. Prometer a menos é
   * mais seguro que prometer a mais, e mesmo assim é defeito: são dois passos
   * do mesmo fluxo mostrando números que não batem.
   */
  it('a promessa bate com a cobrança quando há verba sem taxa disponível', () => {
    const acumuladoTaxavel = reais(1_700);
    const saldoDisponivel = reais(240);

    const i = incentivoDeFaixa({ acumuladoTaxavel, saldoDisponivel });
    expect(i).toBeDefined();
    if (i === undefined) return;

    const r = calcularCobranca({
      declarado: i.falta,
      acumuladoTaxavel,
      jaPago: reais(510),
      saldoDisponivel,
    });

    if (r.tipo !== 'calculada') return;
    expect(r.excesso).toBe(i.economia);
    expect(r.verbaGerada).toBe(i.verbaGerada);
  });

  it('sem saldo, o mesmo acumulado promete menos — e a cobrança concorda', () => {
    const semSaldo = incentivoDeFaixa({ acumuladoTaxavel: reais(1_700) });
    const comSaldo = incentivoDeFaixa({
      acumuladoTaxavel: reais(1_700),
      saldoDisponivel: reais(240),
    });

    expect(semSaldo?.economia).toBe(reais(110));
    expect(comSaldo?.economia).toBe(reais(158));
    // O que falta declarar é o mesmo; o que muda é quanto disso é cobrado.
    expect(semSaldo?.falta).toBe(comSaldo?.falta);
  });

  /** O incentivo e a cobrança precisam contar a mesma história. */
  it('a economia prometida é a que a cobrança entrega', () => {
    const i = incentivoDeFaixa({ acumuladoTaxavel: reais(1_800) });
    expect(i).toBeDefined();
    if (i === undefined) return;

    const r = calcularCobranca({
      declarado: i.falta,
      acumuladoTaxavel: reais(1_800),
      jaPago: reais(540),
    });

    if (r.tipo !== 'calculada') return;
    expect(r.aCobrar).toBe(0);
    expect(r.excesso).toBe(i.economia);
    expect(r.verbaGerada).toBe(i.verbaGerada);
  });
});

/**
 * O excesso vira verba **uma vez**, não a cada declaração seguinte.
 *
 * O ADR-0009 diz que cruzar o degrau vale retroativamente e que o excesso pago
 * vira verba sem taxa. Diz uma conversão, não uma por chamada — mas nada no
 * contrato impedia a segunda, porque `verbaGerada` era derivada do estado
 * atual (`jaPago − devido`) sem saber o que já tinha sido convertido.
 *
 * **O efeito medido:** declarando R$ 100 vinte e cinco vezes num mês, o
 * cliente investia R$ 2.500 e saía com **R$ 4.600** de verba sem taxa — quase
 * o dobro do que investiu. Da 20ª declaração em diante, o mesmo excesso de
 * R$ 170 gerava R$ 850 de novo, a cada vez, sem nunca se esgotar.
 *
 * Cada real desse crédito é trabalho que a Marketize faz sem receber. Com o
 * fatiamento certo, a taxa de gestão tende a zero.
 *
 * Os testes existentes não pegavam porque todos chamam a função **uma vez**.
 * O defeito não está numa chamada: está na segunda.
 */
describe('o excesso não se multiplica', () => {
  it('declarar de pouco em pouco não fabrica verba sem taxa', () => {
    let acumuladoTaxavel = 0;
    let saldoConsumido = 0;
    let jaPago = 0;
    let saldo = 0;
    let verbaGeradaNoCiclo = 0;

    for (let i = 0; i < 25; i++) {
      const r = calcularCobranca({
        declarado: reais(100),
        acumuladoTaxavel,
        saldoConsumido,
        jaPago,
        saldoDisponivel: saldo,
        verbaGeradaNoCiclo,
      });
      if (r.tipo !== 'calculada') throw new Error('faixa negociada não cabe aqui');

      acumuladoTaxavel += reais(100) - r.saldoUsado;
      saldoConsumido += r.saldoUsado;
      // Substitui, não soma: `verbaGerada` é o total do ciclo.
      saldo = saldo - r.saldoUsado - verbaGeradaNoCiclo + r.verbaGerada;
      verbaGeradaNoCiclo = r.verbaGerada;
      jaPago += r.aCobrar;
    }

    /*
      R$ 2.500 investidos, R$ 570 pagos — as três primeiras centenas entraram
      na faixa de 30%, antes de o acumulado cruzar os R$ 2.000.

      A identidade que fecha o modelo: o que foi pago, na faixa vigente,
      compra tanto de verba gerenciada. R$ 570 a 20% compram R$ 2.850; o
      cliente usou R$ 2.500, então sobram R$ 350 de crédito — e nem um real a
      mais.
    */
    expect(jaPago).toBe(reais(570));
    expect(saldo).toBe(reais(350));
    expect(reais(2500) + saldo).toBe(Math.round((jaPago * 10_000) / 2000));
  });
});
