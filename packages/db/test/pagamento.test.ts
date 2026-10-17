/**
 * Pedido de campanha e cobrança da taxa — ADR-0009, ADR-0018.
 *
 * Esta suíte protege dinheiro, e por isso quase todo caso aqui **tenta
 * atravessar** uma regra em vez de confirmar o caminho feliz. O caminho
 * feliz prova que funciona; os outros provam que não dá para contornar.
 */
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import { cobrancas, pedidosDeCampanha } from '../src/schema/index';
import {
  anotarIdDoProvedor,
  cobrancaPorReferencia,
  cobrancasParaLembrar,
  criarPedidoComCobranca,
  emCentavos,
  devolverPagamentoForaDoPrazo,
  expirarVencidas,
  marcarLembrada,
  marcarPaga,
  marcarReembolsada,
  registrarEvento,
} from '../src/pagamento';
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

const comoClienteA = { papel: 'cliente', accountId: contaA, userId: usuarioA } as const;
const comoClienteB = { papel: 'cliente', accountId: contaB, userId: usuarioB } as const;
const comoSistema = { papel: 'sistema', motivo: 'teste' } as const;

const EM_TRINTA_MINUTOS = () => new Date(Date.now() + 30 * 60 * 1000);

const pedidoPadrao = (extra: Record<string, unknown> = {}) => ({
  accountId: contaA,
  plano: 'Mais pedidos no delivery',
  verbaDeclarada: 1_700_00,
  briefing: { oQue: 'Rodízio de pizza às quartas' },
  valor: 510_00,
  pontosBase: 3000,
  saldoConsumido: 0,
  competencia: '2026-10-01',
  venceEm: EM_TRINTA_MINUTOS(),
  ...extra,
});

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
      (${usuarioA}, 'cliente', 'Dono A', 'a@exemplo.com.br', '11111111111'),
      (${usuarioB}, 'cliente', 'Dono B', 'b@exemplo.com.br', '22222222222')
  `;
  await conexao`
    insert into usuarios_contas (user_id, account_id) values
      (${usuarioA}, ${contaA}),
      (${usuarioB}, ${contaB})
  `;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from webhook_eventos`;
  await conexao`delete from cobrancas`;
  await conexao`delete from pedidos_de_campanha`;
});

describe('o pedido e a cobrança nascem juntos', () => {
  it('uma transação cria os dois, e a referência volta em claro', async () => {
    const criado = await criarPedidoComCobranca(banco, pedidoPadrao());

    expect(criado.referenciaPublica).toHaveLength(43); // 32 bytes em base64url

    const lida = await cobrancaPorReferencia(banco, comoClienteA, criado.referenciaPublica);

    expect(lida?.valor).toBe(510_00);
    expect(lida?.verbaDeclarada).toBe(1_700_00);
    expect(lida?.pontosBase).toBe(3000);
    expect(lida?.estado).toBe('aberta');
    expect(lida?.negocio).toBe('Padaria Souza');
    expect(lida?.plano).toBe('Mais pedidos no delivery');
  });

  it('a referência tem 256 bits e nunca repete', async () => {
    const vistas = new Set<string>();

    for (let i = 0; i < 20; i += 1) {
      const { referenciaPublica } = await criarPedidoComCobranca(banco, pedidoPadrao());
      vistas.add(referenciaPublica);
    }

    expect(vistas.size).toBe(20);
  });

  it('o dinheiro vai e volta em centavos inteiros, sem resto de float', async () => {
    // 7 centavos e R$ 1.234,56 são onde `numeric` lido como `number` deixaria
    // .00000001 pendurado. O `mode: 'string'` da coluna é o que impede isso.
    const criado = await criarPedidoComCobranca(
      banco,
      pedidoPadrao({ valor: 7, verbaDeclarada: 123456 }),
    );

    const lida = await cobrancaPorReferencia(banco, comoSistema, criado.referenciaPublica);
    expect(lida?.valor).toBe(7);
    expect(lida?.verbaDeclarada).toBe(123456);
  });

  it('verba declarada zero é recusada pelo banco, não pela aplicação', async () => {
    await expect(
      criarPedidoComCobranca(banco, pedidoPadrao({ verbaDeclarada: 0 })),
    ).rejects.toThrow(/verba_declarada/);
  });
});

describe('o cliente não marca a própria cobrança como paga', () => {
  /*
    O invariante "campanha só transiciona por webhook server-side; nenhum
    caminho vindo do cliente" começa aqui. Com a aplicação adulterada, é o
    motor do banco que recusa — não um `if` em algum handler.
  */
  it('o papel de cliente não tem update em cobrancas', async () => {
    const { referenciaPublica } = await criarPedidoComCobranca(banco, pedidoPadrao());

    const erro = await recusaDoBanco(
      comContexto(banco, comoClienteA, async (tx) => {
        await tx
          .update(cobrancas)
          .set({ estado: 'paga', pagoEm: new Date() })
          .where(eq(cobrancas.referenciaPublica, referenciaPublica));
      }),
    );

    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('nem insert, para não fabricar cobrança de zero reais', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, comoClienteA, async (tx) => {
        await tx.insert(pedidosDeCampanha).values({
          accountId: contaA,
          verbaDeclarada: '100.00',
          briefing: {},
        });
      }),
    );

    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('o isolamento entre contas', () => {
  it('a referência da conta A não volta para o cliente da conta B', async () => {
    const { referenciaPublica } = await criarPedidoComCobranca(banco, pedidoPadrao());

    expect(await cobrancaPorReferencia(banco, comoClienteA, referenciaPublica)).toBeDefined();
    expect(await cobrancaPorReferencia(banco, comoClienteB, referenciaPublica)).toBeUndefined();
  });
});

describe('a idempotência do webhook', () => {
  it('o mesmo evento registra uma vez só', async () => {
    expect(await registrarEvento(banco, { idDoEvento: 'evt_1' })).toBe(true);
    expect(await registrarEvento(banco, { idDoEvento: 'evt_1' })).toBe(false);
    expect(await registrarEvento(banco, { idDoEvento: 'evt_1' })).toBe(false);
  });

  it('entregas simultâneas: só uma passa', async () => {
    /*
      O caso que o `select` antes do `insert` não cobriria. Duas entregas ao
      mesmo tempo é exatamente o que a reentrega do provedor produz, e com
      janela entre a leitura e a escrita as duas passariam.
    */
    const resultados = await Promise.all(
      Array.from({ length: 8 }, () => registrarEvento(banco, { idDoEvento: 'evt_corrida' })),
    );

    expect(resultados.filter(Boolean)).toHaveLength(1);
  });

  it('marcar paga duas vezes: a segunda não devolve nada', async () => {
    const criado = await criarPedidoComCobranca(banco, pedidoPadrao());
    await anotarIdDoProvedor(banco, { cobrancaId: criado.cobrancaId, idNoProvedor: 'pay_1' });

    const primeira = await marcarPaga(banco, { idNoProvedor: 'pay_1', pagoEm: new Date() });
    const segunda = await marcarPaga(banco, { idNoProvedor: 'pay_1', pagoEm: new Date() });

    // É isto que impede o aviso na conversa sair duas vezes: quem avisa é
    // quem recebeu a cobrança de volta, e só a primeira chamada recebe.
    expect(primeira?.negocio).toBe('Padaria Souza');
    expect(segunda).toBeUndefined();
  });

  it('pagar move o pedido também, na mesma transação', async () => {
    const criado = await criarPedidoComCobranca(banco, pedidoPadrao());
    await anotarIdDoProvedor(banco, { cobrancaId: criado.cobrancaId, idNoProvedor: 'pay_2' });

    await marcarPaga(banco, { idNoProvedor: 'pay_2', pagoEm: new Date() });

    const [pedido] = await conexao`
      select estado from pedidos_de_campanha where id = ${criado.pedidoId}
    `;
    expect(pedido?.estado).toBe('pago');
  });

  it('o banco recusa paga sem data de pagamento', async () => {
    // Sem `pago_em`, a janela de leitura de 15 minutos não sabe de quando
    // contar, e a referência ficaria legível para sempre.
    const criado = await criarPedidoComCobranca(banco, pedidoPadrao());

    await expect(
      conexao`update cobrancas set estado = 'paga' where id = ${criado.cobrancaId}`,
    ).rejects.toThrow(/paga_tem_data/);
  });
});

describe('o lembrete e a expiração', () => {
  it('o lembrete sai uma vez só', async () => {
    const criado = await criarPedidoComCobranca(banco, pedidoPadrao());

    expect(await marcarLembrada(banco, criado.cobrancaId)).toBe(true);
    expect(await marcarLembrada(banco, criado.cobrancaId)).toBe(false);
  });

  it('a varredura só pega aberta, não lembrada e ainda dentro do prazo', async () => {
    const dentro = await criarPedidoComCobranca(banco, pedidoPadrao());
    const jaLembrada = await criarPedidoComCobranca(banco, pedidoPadrao());
    const foraDoPrazo = await criarPedidoComCobranca(
      banco,
      pedidoPadrao({ venceEm: new Date(Date.now() - 60_000) }),
    );

    await marcarLembrada(banco, jaLembrada.cobrancaId);

    const paraLembrar = await cobrancasParaLembrar(banco, { lembrarApos: new Date() });
    const ids = paraLembrar.map((c) => c.id);

    expect(ids).toContain(dentro.cobrancaId);
    // Lembrete depois do prazo não é lembrete, é aviso de óbito.
    expect(ids).not.toContain(foraDoPrazo.cobrancaId);
    expect(ids).not.toContain(jaLembrada.cobrancaId);
  });

  it('expirar pega as vencidas e deixa as pagas em paz', async () => {
    const vencida = await criarPedidoComCobranca(
      banco,
      pedidoPadrao({ venceEm: new Date(Date.now() - 60_000) }),
    );
    const paga = await criarPedidoComCobranca(
      banco,
      pedidoPadrao({ venceEm: new Date(Date.now() - 60_000) }),
    );
    await anotarIdDoProvedor(banco, { cobrancaId: paga.cobrancaId, idNoProvedor: 'pay_3' });
    await marcarPaga(banco, { idNoProvedor: 'pay_3', pagoEm: new Date() });

    const expiradas = await expirarVencidas(banco, new Date());

    // Devolve as linhas, e não a contagem: quem chama precisa do id no
    // provedor para matar o QR lá — sem isso o código segue pagável.
    expect(expiradas).toHaveLength(1);
    expect(expiradas[0]?.id).toBe(vencida.cobrancaId);

    const lidaVencida = await cobrancaPorReferencia(banco, comoSistema, vencida.referenciaPublica);
    const lidaPaga = await cobrancaPorReferencia(banco, comoSistema, paga.referenciaPublica);

    expect(lidaVencida?.estado).toBe('vencida');
    expect(lidaPaga?.estado).toBe('paga');
  });
});

describe('o pagamento que chega depois do prazo', () => {
  it('devolve a cobrança vencida, e só na primeira vez', async () => {
    const criado = await criarPedidoComCobranca(
      banco,
      pedidoPadrao({ venceEm: new Date(Date.now() - 60_000) }),
    );
    await anotarIdDoProvedor(banco, { cobrancaId: criado.cobrancaId, idNoProvedor: 'pay_tarde' });
    await expirarVencidas(banco, new Date());

    const primeira = await devolverPagamentoForaDoPrazo(banco, 'pay_tarde');
    const segunda = await devolverPagamentoForaDoPrazo(banco, 'pay_tarde');

    expect(primeira?.id).toBe(criado.cobrancaId);
    // A segunda entrega do mesmo pagamento não pode devolver de novo.
    expect(segunda).toBeUndefined();

    const lida = await cobrancaPorReferencia(banco, comoSistema, criado.referenciaPublica);
    expect(lida?.estado).toBe('reembolsada');
  });

  it('não toca na cobrança paga, em nenhuma ordem de chamada', async () => {
    const criado = await criarPedidoComCobranca(banco, pedidoPadrao());
    await anotarIdDoProvedor(banco, { cobrancaId: criado.cobrancaId, idNoProvedor: 'pay_boa' });
    await marcarPaga(banco, { idNoProvedor: 'pay_boa', pagoEm: new Date() });

    // É o `where estado in ('vencida','cancelada')` que torna esta função
    // incapaz de apagar um pagamento legítimo.
    expect(await devolverPagamentoForaDoPrazo(banco, 'pay_boa')).toBeUndefined();

    const lida = await cobrancaPorReferencia(banco, comoSistema, criado.referenciaPublica);
    expect(lida?.estado).toBe('paga');
  });
});

describe('o reembolso do ADR-0009 §6', () => {
  it('devolver move cobrança e pedido', async () => {
    const criado = await criarPedidoComCobranca(banco, pedidoPadrao());
    await anotarIdDoProvedor(banco, { cobrancaId: criado.cobrancaId, idNoProvedor: 'pay_4' });
    await marcarPaga(banco, { idNoProvedor: 'pay_4', pagoEm: new Date() });

    await marcarReembolsada(banco, criado.cobrancaId);

    const lida = await cobrancaPorReferencia(banco, comoSistema, criado.referenciaPublica);
    const [pedido] = await conexao`
      select estado from pedidos_de_campanha where id = ${criado.pedidoId}
    `;

    expect(lida?.estado).toBe('reembolsada');
    expect(pedido?.estado).toBe('reembolsado');
  });
});

describe('a conversão de numeric', () => {
  it('emCentavos arredonda em vez de truncar', () => {
    expect(emCentavos('510.00')).toBe(51000);
    expect(emCentavos('0.07')).toBe(7);
    expect(emCentavos('1234.56')).toBe(123456);
  });
});
