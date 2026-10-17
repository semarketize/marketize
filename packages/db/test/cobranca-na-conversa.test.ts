/**
 * A cobrança da taxa pelo SIM da conversa — B11, migration 0008.
 *
 * Como na suíte de pagamento, quase todo caso **tenta atravessar** uma regra:
 * crédito que conta duas vezes, cobrança de zero que paga uma de verdade,
 * proposta cobrada duas vezes, cliente lendo o que não é dele.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import { clientesNoProvedor, creditosDeVerba } from '../src/schema/index';
import {
  anotarIdDoProvedor,
  cancelarCobrancaSemProvedor,
  clienteNoProvedorDa,
  cobrancaAbertaDaConta,
  competenciaDe,
  confirmarCobrancaDeZero,
  criarPedidoComCobranca,
  estadoDoCiclo,
  expirarVencidas,
  gravarClienteNoProvedor,
  marcarPaga,
  marcarReembolsada,
  pagadorDaConta,
  validadeDoCredito,
} from '../src/pagamento';
import {
  aceitarProposta,
  gravarProposta,
  liberarPropostaReservada,
  propostaPorId,
  reservarPropostaParaPagamento,
} from '../src/campanhas';
import { telefoneDoContato } from '../src/identidade';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE } from './recusa';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const contaB = '22222222-2222-4222-8222-222222222222';
const usuarioA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const usuarioB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const contatoA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const comoClienteA = { papel: 'cliente', accountId: contaA, userId: usuarioA } as const;

const EM_TRINTA_MINUTOS = () => new Date(Date.now() + 30 * 60 * 1000);

const pedido = (extra: Record<string, unknown> = {}) => ({
  accountId: contaA,
  verbaDeclarada: 1_000_00,
  briefing: {},
  valor: 300_00,
  pontosBase: 3000,
  saldoConsumido: 0,
  competencia: competenciaDe(new Date()),
  venceEm: EM_TRINTA_MINUTOS(),
  ...extra,
});

/** Cria e paga uma cobrança pelo caminho do webhook. */
async function pagar(extra: Record<string, unknown> = {}) {
  const criado = await criarPedidoComCobranca(banco, pedido(extra));
  const id = `pay_${criado.cobrancaId.slice(0, 8)}`;
  await anotarIdDoProvedor(banco, { cobrancaId: criado.cobrancaId, idNoProvedor: id });
  return { ...criado, paga: await marcarPaga(banco, { idNoProvedor: id, pagoEm: new Date() }) };
}

async function proposta() {
  const { propostaId } = await gravarProposta(banco, {
    accountId: contaA,
    contatoId: contatoA,
    especificacao: { contaId: 'act_1', verbaTotalEmCentavos: 1_000_00 },
    resumo: 'Proposta de campanha para *Padaria Souza*',
  });
  return propostaId;
}

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);

  await conexao`
    insert into accounts (id, nome) values
      (${contaA}, 'Padaria Souza'),
      (${contaB}, 'Clínica Beta')
  `;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj) values
      (${usuarioA}, 'cliente', 'Dono A', 'a@exemplo.com.br', '111.111.111-11'),
      (${usuarioB}, 'cliente', 'Dono B', 'b@exemplo.com.br', '22222222222')
  `;
  await conexao`
    insert into usuarios_contas (user_id, account_id) values
      (${usuarioA}, ${contaA}),
      (${usuarioB}, ${contaB})
  `;
  await conexao`
    insert into contatos (id, telefone, user_id) values (${contatoA}, '+5531999990000', ${usuarioA})
  `;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  for (const tabela of [
    'webhook_eventos',
    'creditos_de_verba',
    'clientes_no_provedor',
    'cobrancas',
    'pedidos_de_campanha',
    'campanhas',
    'propostas_de_campanha',
  ]) {
    await conexao.unsafe(`delete from ${tabela}`);
  }
});

describe('o ciclo vem do banco', () => {
  it('o mês é o de Brasília, não o do servidor', () => {
    // 23h30 de 31/10 em Brasília já é 1º/11 em UTC.
    expect(competenciaDe(new Date('2026-11-01T02:30:00Z'))).toBe('2026-10-01');
    expect(competenciaDe(new Date('2026-11-01T03:30:00Z'))).toBe('2026-11-01');
  });

  it('conta vazia começa do zero', async () => {
    const ciclo = await estadoDoCiclo(banco, contaA);
    expect(ciclo).toMatchObject({
      acumuladoTaxavel: 0,
      saldoConsumido: 0,
      jaPago: 0,
      verbaGeradaNoCiclo: 0,
      saldoDisponivel: 0,
    });
  });

  it('só o que foi pago entra na faixa — aberta não conta', async () => {
    await pagar({ verbaDeclarada: 1_000_00, valor: 300_00 });
    await criarPedidoComCobranca(banco, pedido({ verbaDeclarada: 5_000_00, valor: 1_500_00 }));

    const ciclo = await estadoDoCiclo(banco, contaA);
    expect(ciclo.acumuladoTaxavel).toBe(1_000_00);
    expect(ciclo.jaPago).toBe(300_00);
  });

  it('a parte que veio da verba sem taxa não é taxável, mas conta como consumida', async () => {
    await pagar({ verbaDeclarada: 1_000_00, valor: 210_00, saldoConsumido: 300_00 });

    const ciclo = await estadoDoCiclo(banco, contaA);
    expect(ciclo.acumuladoTaxavel).toBe(700_00);
    expect(ciclo.saldoConsumido).toBe(300_00);
  });

  it('o ciclo de outra conta não entra', async () => {
    await pagar({ accountId: contaB });
    expect((await estadoDoCiclo(banco, contaA)).jaPago).toBe(0);
  });
});

describe('a verba sem taxa', () => {
  it('o pagamento apura o crédito do ciclo, com validade de 90 dias do mês seguinte', async () => {
    await pagar({ verbaGeradaNoCiclo: 850_00 });

    const [credito] = await conexao`select valor, consumido, valido_ate from creditos_de_verba`;
    expect(credito?.['valor']).toBe('850.00');
    expect(credito?.['consumido']).toBe('0.00');
    expect(new Date(credito?.['valido_ate'] as string).getTime()).toBe(
      validadeDoCredito(competenciaDe(new Date())).getTime(),
    );
  });

  it('o total do ciclo substitui o anterior, e não soma', async () => {
    await pagar({ verbaGeradaNoCiclo: 850_00 });
    await pagar({ verbaGeradaNoCiclo: 350_00 });

    const linhas = await conexao`select valor from creditos_de_verba`;
    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.['valor']).toBe('350.00');
  });

  it('o crédito do próprio ciclo aparece no saldo — quem desconta é o cálculo', async () => {
    await pagar({ verbaGeradaNoCiclo: 850_00 });
    const ciclo = await estadoDoCiclo(banco, contaA);
    expect(ciclo.verbaGeradaNoCiclo).toBe(850_00);
    expect(ciclo.saldoDisponivel).toBe(850_00);
  });

  it('o consumo sai do crédito de ciclo anterior que vence primeiro, nunca do corrente', async () => {
    const agora = new Date();
    await conexao`
      insert into creditos_de_verba (account_id, competencia_origem, valor, valido_ate) values
        (${contaA}, '2026-07-01', '100.00', ${new Date(agora.getTime() + 5 * 86_400_000).toISOString()}),
        (${contaA}, '2026-08-01', '500.00', ${new Date(agora.getTime() + 40 * 86_400_000).toISOString()})
    `;

    await pagar({ saldoConsumido: 300_00 });

    const linhas =
      await conexao`select competencia_origem, consumido from creditos_de_verba where competencia_origem < ${competenciaDe(agora)} order by competencia_origem`;
    expect(linhas.map((l) => l['consumido'])).toEqual(['100.00', '200.00']);
  });

  it('crédito vencido não é consumido nem conta no saldo', async () => {
    await conexao`
      insert into creditos_de_verba (account_id, competencia_origem, valor, valido_ate) values
        (${contaA}, '2026-01-01', '500.00', ${new Date(Date.now() - 86_400_000).toISOString()})
    `;
    expect((await estadoDoCiclo(banco, contaA)).saldoDisponivel).toBe(0);

    await pagar({ saldoConsumido: 100_00 });
    const [linha] = await conexao`select consumido from creditos_de_verba`;
    expect(linha?.['consumido']).toBe('0.00');
  });

  it('o cliente lê a própria verba sem taxa e não escreve', async () => {
    await pagar({ verbaGeradaNoCiclo: 100_00 });
    await pagar({ accountId: contaB, verbaGeradaNoCiclo: 200_00 });

    const vistos = await comContexto(banco, comoClienteA, (tx) =>
      tx.select().from(creditosDeVerba),
    );
    expect(vistos.map((c) => c.accountId)).toEqual([contaA]);

    const tentativa = comContexto(banco, comoClienteA, (tx) =>
      tx.insert(creditosDeVerba).values({
        accountId: contaA,
        competenciaOrigem: '2026-01-01',
        valor: '9999.00',
        validoAte: new Date(Date.now() + 86_400_000),
      }),
    );
    expect((await recusaDoBanco(tentativa)).code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('a cobrança de zero', () => {
  it('é confirmada pelo sistema, sem webhook', async () => {
    const criado = await criarPedidoComCobranca(
      banco,
      pedido({ valor: 0, saldoConsumido: 1_000_00 }),
    );
    const paga = await confirmarCobrancaDeZero(banco, criado.cobrancaId);
    expect(paga?.estado).toBe('paga');
  });

  it('não confirma uma cobrança de verdade', async () => {
    const criado = await criarPedidoComCobranca(banco, pedido({ valor: 300_00 }));
    expect(await confirmarCobrancaDeZero(banco, criado.cobrancaId)).toBeUndefined();
    const [linha] = await conexao`select estado from cobrancas`;
    expect(linha?.['estado']).toBe('aberta');
  });
});

describe('a proposta e o pagamento', () => {
  it('dois SIM disputam a proposta, e só um reserva', async () => {
    const id = await proposta();
    const [um, dois] = await Promise.all([
      reservarPropostaParaPagamento(banco, { propostaId: id, accountId: contaA }),
      reservarPropostaParaPagamento(banco, { propostaId: id, accountId: contaA }),
    ]);
    expect([um, dois].filter(Boolean)).toHaveLength(1);
    expect((await propostaPorId(banco, id))?.estado).toBe('aguardando_pagamento');
  });

  it('uma proposta é paga uma vez: o segundo pedido para ela é recusado', async () => {
    const id = await proposta();
    await criarPedidoComCobranca(banco, pedido({ propostaId: id }));
    await expect(criarPedidoComCobranca(banco, pedido({ propostaId: id }))).rejects.toThrow();
  });

  it('o PIX que venceu não segura a proposta: o SIM seguinte cria outro pedido', async () => {
    const id = await proposta();
    await reservarPropostaParaPagamento(banco, { propostaId: id, accountId: contaA });
    await criarPedidoComCobranca(
      banco,
      pedido({ propostaId: id, venceEm: new Date(Date.now() - 1000) }),
    );
    await expirarVencidas(banco, new Date());

    expect(await reservarPropostaParaPagamento(banco, { propostaId: id, accountId: contaA })).toBe(
      true,
    );
    await expect(criarPedidoComCobranca(banco, pedido({ propostaId: id }))).resolves.toBeDefined();
  });

  it('o pagamento devolve a proposta, e ela é aceita mesmo passado o prazo de 12 horas', async () => {
    const id = await proposta();
    await reservarPropostaParaPagamento(banco, { propostaId: id, accountId: contaA });
    const { paga } = await pagar({ propostaId: id });
    expect(paga?.propostaId).toBe(id);

    await conexao`update propostas_de_campanha set expira_em = now() - interval '1 hour'`;
    const aceita = await aceitarProposta(banco, {
      propostaId: id,
      accountId: contaA,
      contaDeAnuncioId: 'act_1',
      verbaTotalCentavos: 1_000_00,
      inicio: new Date(),
      termino: new Date(Date.now() + 7 * 86_400_000),
      de: 'aguardando_pagamento',
    });
    expect(aceita?.campanhaId).toBeDefined();
  });

  it('a proposta pendente não é aceita pelo caminho do pagamento', async () => {
    const id = await proposta();
    const aceita = await aceitarProposta(banco, {
      propostaId: id,
      accountId: contaA,
      contaDeAnuncioId: 'act_1',
      verbaTotalCentavos: 1_000_00,
      inicio: new Date(),
      termino: new Date(),
      de: 'aguardando_pagamento',
    });
    expect(aceita).toBeUndefined();
  });

  it('o PIX venceu: a proposta volta a esperar o SIM, e o pedido é cancelado', async () => {
    const id = await proposta();
    await reservarPropostaParaPagamento(banco, { propostaId: id, accountId: contaA });
    await criarPedidoComCobranca(
      banco,
      pedido({ propostaId: id, venceEm: new Date(Date.now() - 1000) }),
    );

    expect(await expirarVencidas(banco, new Date())).toHaveLength(1);
    expect((await propostaPorId(banco, id))?.estado).toBe('pendente');
    const [linha] = await conexao`select estado from pedidos_de_campanha`;
    expect(linha?.['estado']).toBe('cancelado');
  });

  it('se já existe outra proposta pendente, a que venceu o PIX fica vencida', async () => {
    const antiga = await proposta();
    await reservarPropostaParaPagamento(banco, { propostaId: antiga, accountId: contaA });
    await criarPedidoComCobranca(
      banco,
      pedido({ propostaId: antiga, venceEm: new Date(Date.now() - 1000) }),
    );
    await proposta(); // a pessoa pediu outra enquanto o PIX esperava

    await expirarVencidas(banco, new Date());
    expect((await propostaPorId(banco, antiga))?.estado).toBe('vencida');
  });

  it('liberar a reserva devolve a proposta ao SIM', async () => {
    const id = await proposta();
    await reservarPropostaParaPagamento(banco, { propostaId: id, accountId: contaA });
    await liberarPropostaReservada(banco, { propostaId: id, accountId: contaA });
    expect((await propostaPorId(banco, id))?.estado).toBe('pendente');
  });

  it('a cobrança aberta da conta aparece, e a vencida não', async () => {
    expect(await cobrancaAbertaDaConta(banco, contaA)).toBeUndefined();
    await criarPedidoComCobranca(banco, pedido({ venceEm: new Date(Date.now() - 1000) }));
    expect(await cobrancaAbertaDaConta(banco, contaA)).toBeUndefined();
    await criarPedidoComCobranca(banco, pedido());
    expect((await cobrancaAbertaDaConta(banco, contaA))?.valor).toBe(300_00);
  });
});

describe('o cliente no provedor', () => {
  it('um por conta: o primeiro gravado vence', async () => {
    const [um, dois] = await Promise.all([
      gravarClienteNoProvedor(banco, { accountId: contaA, idNoProvedor: 'cus_1' }),
      gravarClienteNoProvedor(banco, { accountId: contaA, idNoProvedor: 'cus_2' }),
    ]);
    expect(um).toBe(dois);
    expect(await clienteNoProvedorDa(banco, contaA)).toBe(um);
  });

  it('o cliente não lê o id do provedor', async () => {
    await gravarClienteNoProvedor(banco, { accountId: contaA, idNoProvedor: 'cus_1' });
    const tentativa = comContexto(banco, comoClienteA, (tx) =>
      tx.select().from(clientesNoProvedor),
    );
    expect((await recusaDoBanco(tentativa)).code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('quem paga é quem respondeu SIM, com o documento só em dígitos', async () => {
    expect(await pagadorDaConta(banco, contaA, contatoA)).toEqual({
      nome: 'Dono A',
      email: 'a@exemplo.com.br',
      cpfCnpj: '11111111111',
      telefone: '+5531999990000',
      negocio: 'Padaria Souza',
    });
  });

  it('conta sem ninguém ligado não tem pagador', async () => {
    await conexao`insert into accounts (id, nome) values ('33333333-3333-4333-8333-333333333333', 'Sem dono') on conflict do nothing`;
    expect(await pagadorDaConta(banco, '33333333-3333-4333-8333-333333333333')).toBeUndefined();
  });
});

describe('a devolução da taxa', () => {
  it('só a cobrança paga é devolvida', async () => {
    const criado = await criarPedidoComCobranca(banco, pedido());
    expect(await marcarReembolsada(banco, criado.cobrancaId)).toBeUndefined();
    const [linha] = await conexao`select estado from cobrancas`;
    expect(linha?.['estado']).toBe('aberta');
  });

  it('a verba sem taxa consumida volta, e o crédito do ciclo é apurado sem ela', async () => {
    await conexao`
      insert into creditos_de_verba (account_id, competencia_origem, valor, valido_ate) values
        (${contaA}, '2026-07-01', '500.00', ${new Date(Date.now() + 30 * 86_400_000).toISOString()})
    `;
    await pagar({ verbaGeradaNoCiclo: 100_00 });
    const segunda = await pagar({ saldoConsumido: 300_00, verbaGeradaNoCiclo: 400_00 });

    let [antiga] =
      await conexao`select consumido from creditos_de_verba where competencia_origem = '2026-07-01'`;
    expect(antiga?.['consumido']).toBe('300.00');

    const devolvida = await marcarReembolsada(banco, segunda.cobrancaId);
    expect(devolvida?.estado).toBe('reembolsada');

    [antiga] =
      await conexao`select consumido from creditos_de_verba where competencia_origem = '2026-07-01'`;
    expect(antiga?.['consumido']).toBe('0.00');
    const [doCiclo] =
      await conexao`select valor from creditos_de_verba where competencia_origem = ${competenciaDe(new Date())}`;
    expect(doCiclo?.['valor']).toBe('100.00');

    const ciclo = await estadoDoCiclo(banco, contaA);
    expect(ciclo.jaPago).toBe(300_00);
  });

  it('cancelar a que não chegou ao provedor libera a conta, e a pagável não é cancelada', async () => {
    const semProvedor = await criarPedidoComCobranca(banco, pedido());
    expect(await cancelarCobrancaSemProvedor(banco, semProvedor.cobrancaId)).toBe(true);
    expect(await cobrancaAbertaDaConta(banco, contaA)).toBeUndefined();

    const pagavel = await criarPedidoComCobranca(banco, pedido());
    await anotarIdDoProvedor(banco, { cobrancaId: pagavel.cobrancaId, idNoProvedor: 'pay_x' });
    expect(await cancelarCobrancaSemProvedor(banco, pagavel.cobrancaId)).toBe(false);
  });

  it('o aviso vai para quem respondeu SIM', async () => {
    expect(await telefoneDoContato(banco, contatoA)).toBe('+5531999990000');
  });
});
