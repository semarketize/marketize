/**
 * O que o operador faz **na** conta: parar campanha, mexer em dinheiro, olhar
 * a conexão com a Meta.
 *
 * O foco é o dinheiro, porque é onde errar não tem desfazer: confirmar
 * pagamento à mão fura o webhook, estornar devolve dinheiro, e crédito é verba
 * que o cálculo da taxa vai consumir. Cada um destes tem uma guarda, e cada
 * guarda tem teste.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import {
  cancelarProposta,
  campanhasParaOperador,
  conexaoNoPainel,
  conexoesVencendo,
  confirmarPagamentoAMao,
  lancarCredito,
  propostaPendenteParaOperador,
  registrarEstadoDaCampanha,
  registrarEstorno,
  DIAS_PARA_AVISAR_DO_TOKEN,
} from '../src/intervencao';
import type { Operador } from '../src/acesso-operador';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const conta = '11111111-1111-4111-8111-111111111111';
const outra = '22222222-2222-4222-8222-222222222222';
const cliente = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const contato = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const operador: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };
const admin: Operador = { id: '0fffffff-ffff-4fff-8fff-ffffffffffff', papel: 'admin' };

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj) values
      (${operador.id}, 'operador', 'Ana', 'ana@marketize.com', null),
      (${admin.id}, 'admin', 'Marco', 'marco@marketize.com', null)`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  for (const tabela of [
    'campanhas',
    'propostas_de_campanha',
    'cobrancas',
    'pedidos_de_campanha',
    'creditos_de_verba',
    'conexoes_meta',
    'audit_log',
    'usuarios_contas',
    'contatos',
    'accounts',
  ]) {
    await conexao.unsafe(`delete from ${tabela}`);
  }
  await conexao`delete from users where papel = 'cliente'`;
  await conexao`insert into accounts (id, nome) values (${conta}, 'Padaria Souza'), (${outra}, 'Clínica Beta')`;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj)
    values (${cliente}, 'cliente', 'Marcos', 'm@souza.com.br', '12345678901')`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${cliente}, ${conta})`;
  await conexao`insert into contatos (id, telefone, user_id) values (${contato}, '+5531999998888', ${cliente})`;
});

async function umaCampanha(accountId = conta, estado = 'no_ar') {
  const [proposta] = await conexao`
    insert into propostas_de_campanha (account_id, contato_id, especificacao, resumo, expira_em, estado)
    values (${accountId}, ${contato}, '{}'::jsonb, 'resumo', now() + interval '1 day', 'aceita')
    returning id`;
  const [campanha] = await conexao`
    insert into campanhas (account_id, proposta_id, estado, progresso, conta_de_anuncio_id,
                           verba_total_centavos, inicio, termino)
    values (${accountId}, ${proposta?.['id'] as string}, ${estado},
            '{"campanhaId":"camp_1"}'::jsonb, 'act_1', 50000,
            now(), now() + interval '7 days')
    returning id`;
  return campanha?.['id'] as string;
}

async function umaCobranca(estado: string) {
  const [pedido] = await conexao`
    insert into pedidos_de_campanha (account_id, plano, verba_declarada, briefing, estado)
    values (${conta}, 'avulso', 1000.00, '{}'::jsonb, 'aguardando_pagamento') returning id`;
  // `paga_tem_data` é um `check` da migration: cobrança paga sem `pago_em` é
  // recusada pelo banco. Semear sem a data testaria um estado que não existe.
  const pagoEm = estado === 'aberta' ? null : new Date().toISOString();
  const [cobranca] = await conexao`
    insert into cobrancas (account_id, pedido_id, referencia_publica, competencia, valor,
                           pontos_base, meio, estado, vence_em, pago_em)
    values (${conta}, ${pedido?.['id'] as string}, ${`ref-${Math.random()}`}, date_trunc('month', now()),
            300.00, 3000, 'pix', ${estado}, now() + interval '30 minutes', ${pagoEm})
    returning id`;
  return cobranca?.['id'] as string;
}

// ---------------------------------------------------------------------------

describe('a campanha pelo painel', () => {
  it('traz o erro e o progresso, que é o que o cliente não vê', async () => {
    const id = await umaCampanha(conta, 'falhou');
    await conexao`update campanhas set erro = 'Invalid parameter: adset' where id = ${id}`;

    const [campanha] = await campanhasParaOperador(banco, conta);
    expect(campanha).toMatchObject({
      estado: 'falhou',
      erro: 'Invalid parameter: adset',
      idNaMeta: 'camp_1',
    });
  });

  it('não mistura campanha de outra conta', async () => {
    await umaCampanha(conta);
    await conexao`insert into usuarios_contas (user_id, account_id) values (${cliente}, ${outra})`;
    await umaCampanha(outra);
    expect(await campanhasParaOperador(banco, conta)).toHaveLength(1);
  });

  it('pausar grava o estado e o motivo na trilha', async () => {
    const id = await umaCampanha();
    expect(
      await registrarEstadoDaCampanha(banco, operador, {
        campanhaId: id,
        accountId: conta,
        estado: 'pausada',
        motivo: 'cliente ligou pedindo para parar',
      }),
    ).toBe(true);

    const [linha] = await conexao`select estado from campanhas where id = ${id}`;
    expect(linha?.['estado']).toBe('pausada');

    const [registro] = await conexao`
      select actor_id, account_id, target, metadata from audit_log
      where action = 'operador.pausou_campanha'`;
    expect(registro?.['actor_id']).toBe(operador.id);
    expect(registro?.['target']).toBe(`campanha:${id}`);
    expect(registro?.['metadata']).toMatchObject({ motivo: 'cliente ligou pedindo para parar' });
  });

  /**
   * O `accountId` no `where` não é redundante: ele é o que impede um id de
   * campanha de outra conta, vindo de um corpo forjado, de ser pausado pela
   * tela de uma conta qualquer.
   */
  it('não mexe em campanha de outra conta, mesmo com o id certo', async () => {
    const id = await umaCampanha(conta);
    expect(
      await registrarEstadoDaCampanha(banco, operador, {
        campanhaId: id,
        accountId: outra,
        estado: 'pausada',
        motivo: 'tentando',
      }),
    ).toBe(false);
    const [linha] = await conexao`select estado from campanhas where id = ${id}`;
    expect(linha?.['estado']).toBe('no_ar');
  });

  it('exige motivo escrito', async () => {
    const id = await umaCampanha();
    await expect(
      registrarEstadoDaCampanha(banco, operador, {
        campanhaId: id,
        accountId: conta,
        estado: 'pausada',
        motivo: ' ',
      }),
    ).rejects.toThrow(/motivo/);
  });
});

describe('a proposta pendente', () => {
  it('aparece e some ao ser cancelada', async () => {
    await conexao`
      insert into propostas_de_campanha (account_id, contato_id, especificacao, resumo, expira_em)
      values (${conta}, ${contato}, '{}'::jsonb, 'Subir R$ 500 na Padaria', now() + interval '12 hours')`;

    expect((await propostaPendenteParaOperador(banco, conta))?.resumo).toContain('R$ 500');

    expect(
      await cancelarProposta(banco, operador, { accountId: conta, motivo: 'cliente desistiu' }),
    ).toBe(true);

    expect(await propostaPendenteParaOperador(banco, conta)).toBeUndefined();
    const [registro] = await conexao`
      select action from audit_log where action = 'operador.cancelou_proposta'`;
    expect(registro).toBeDefined();
  });

  it('sem proposta pendente, cancelar devolve falso', async () => {
    expect(await cancelarProposta(banco, operador, { accountId: conta, motivo: 'nada' })).toBe(
      false,
    );
  });
});

describe('o crédito de verba', () => {
  it('lança e guarda a validade do ciclo', async () => {
    expect(
      await lancarCredito(banco, admin, {
        accountId: conta,
        valorEmCentavos: 25_000,
        motivo: 'erro nosso na cobrança de setembro',
      }),
    ).toBe(true);

    const [linha] = await conexao`select valor, valido_ate from creditos_de_verba`;
    expect(linha?.['valor']).toBe('250.00');
    expect(linha?.['valido_ate']).not.toBeNull();
  });

  /**
   * `um_credito_por_ciclo` é único: lançar de novo no mesmo mês **soma** em vez
   * de criar linha. É o que o cálculo da taxa espera encontrar — uma linha por
   * ciclo de origem, com o total.
   */
  it('lançar duas vezes no mesmo ciclo soma, não duplica', async () => {
    const lancar = (centavos: number) =>
      lancarCredito(banco, admin, {
        accountId: conta,
        valorEmCentavos: centavos,
        motivo: 'teste',
      });
    await lancar(10_000);
    await lancar(5_000);

    const linhas = await conexao`select valor from creditos_de_verba`;
    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.['valor']).toBe('150.00');
  });

  it.each([0, -100, 12.5])('recusa valor %s', async (valor) => {
    await expect(
      lancarCredito(banco, admin, { accountId: conta, valorEmCentavos: valor, motivo: 'teste' }),
    ).rejects.toThrow(/centavos/);
  });

  it('exige motivo escrito', async () => {
    await expect(
      lancarCredito(banco, admin, { accountId: conta, valorEmCentavos: 100, motivo: '' }),
    ).rejects.toThrow(/motivo/);
  });
});

/**
 * **As três funções de dinheiro conferem o papel por dentro**, e não só no
 * motor. É a segunda tranca, pelo mesmo argumento do invariante do ADR-0006:
 * guarda que só existe num lugar é guarda que o próximo chamador esquece.
 *
 * A assimetria era pior que a ausência — `confirmarPagamentoAMao` conferia e as
 * outras duas não, e quem lesse o módulo não teria como saber quais se
 * protegem sozinhas.
 */
describe('dinheiro exige admin, nas três', () => {
  it('operador comum não lança crédito', async () => {
    await expect(
      lancarCredito(banco, operador, {
        accountId: conta,
        valorEmCentavos: 1000,
        motivo: 'tentando',
      }),
    ).rejects.toThrow(/administrador/);
  });

  it('operador comum não estorna', async () => {
    const id = await umaCobranca('paga');
    await expect(
      registrarEstorno(banco, operador, { cobrancaId: id, accountId: conta, motivo: 'tentando' }),
    ).rejects.toThrow(/administrador/);
  });

  /** A conferência vem **antes** da do motivo: papel errado não ganha dica. */
  it('o papel é conferido antes do motivo', async () => {
    await expect(
      lancarCredito(banco, operador, { accountId: conta, valorEmCentavos: 1000, motivo: '' }),
    ).rejects.toThrow(/administrador/);
  });
});

describe('confirmar pagamento à mão', () => {
  /**
   * **Fura a confirmação pelo webhook, e é por isso a função mais vigiada.** O
   * invariante continua valendo onde importa — nenhum caminho vindo do
   * cliente —, e o que o torna seguro é a distinção nunca se perder.
   */
  it('só admin confirma', async () => {
    const id = await umaCobranca('aberta');
    await expect(
      confirmarPagamentoAMao(banco, operador, {
        cobrancaId: id,
        accountId: conta,
        motivo: 'PIX caiu e o webhook não chegou',
      }),
    ).rejects.toThrow(/administrador/);
  });

  it('admin confirma, e a trilha diz que foi operador — não o Asaas', async () => {
    const id = await umaCobranca('aberta');
    expect(
      await confirmarPagamentoAMao(banco, admin, {
        cobrancaId: id,
        accountId: conta,
        motivo: 'PIX caiu e o webhook não chegou',
      }),
    ).toBe(true);

    const [cobranca] = await conexao`
      select estado, pago_em, id_no_provedor from cobrancas where id = ${id}`;
    expect(cobranca?.['estado']).toBe('paga');
    expect(cobranca?.['pago_em']).not.toBeNull();
    // Continua nulo: ninguém confunde esta com uma que o Asaas confirmou.
    expect(cobranca?.['id_no_provedor']).toBeNull();

    const [registro] = await conexao`
      select metadata from audit_log where action = 'operador.confirmou_pagamento'`;
    expect(registro?.['metadata']).toMatchObject({ confirmadoPor: 'operador' });
  });

  it('não confirma cobrança já paga nem reembolsada', async () => {
    for (const estado of ['paga', 'reembolsada']) {
      const id = await umaCobranca(estado);
      expect(
        await confirmarPagamentoAMao(banco, admin, {
          cobrancaId: id,
          accountId: conta,
          motivo: 'tentando',
        }),
      ).toBe(false);
    }
  });
});

describe('estornar', () => {
  it('só o que foi pago volta', async () => {
    const aberta = await umaCobranca('aberta');
    expect(
      await registrarEstorno(banco, admin, {
        cobrancaId: aberta,
        accountId: conta,
        motivo: 'tentando estornar o que não entrou',
      }),
    ).toBe(false);

    const paga = await umaCobranca('paga');
    expect(
      await registrarEstorno(banco, admin, {
        cobrancaId: paga,
        accountId: conta,
        motivo: 'campanha recusada pela Meta (RF-47)',
      }),
    ).toBe(true);

    const [linha] = await conexao`select estado from cobrancas where id = ${paga}`;
    expect(linha?.['estado']).toBe('reembolsada');
  });
});

describe('a conexão com a Meta', () => {
  async function conectar(expiraEm: string | null) {
    await conexao`
      insert into conexoes_meta (account_id, token_cifrado, tipo_de_token, token_expira_em,
                                 escopos, conta_de_anuncio_nome)
      values (${conta}, 'cifrado', 'USER', ${expiraEm}, ${conexao.array(['ads_management'])},
              'Padaria Souza')`;
  }

  /** O token **nunca** sai daqui, nem cifrado — o painel não tem o que fazer com ele. */
  it('não devolve o token', async () => {
    await conectar(null);
    const lida = await conexaoNoPainel(banco, conta);
    expect(JSON.stringify(lida)).not.toContain('cifrado');
  });

  /**
   * Relógio injetado, e não `Date.now()`: com cinco dias exatos o `floor`
   * devolve 4 ou 5 conforme os microssegundos que passaram entre o insert e a
   * leitura. Teste que depende disso falha sozinho uma vez por semana, e
   * ninguém confia no que falha sozinho.
   */
  it('conta os dias que faltam, e marca o vencido', async () => {
    const agora = new Date('2026-10-14T12:00:00Z');
    await conectar(new Date('2026-10-19T12:00:00Z').toISOString());

    const lida = await conexaoNoPainel(banco, conta, agora);
    expect(lida?.diasAteVencer).toBe(5);
    expect(lida?.vencido).toBe(false);

    const depois = await conexaoNoPainel(banco, conta, new Date('2026-10-20T12:00:01Z'));
    expect(depois?.vencido).toBe(true);
  });

  /**
   * O token é de 60 dias e `estender()` nunca é chamado. Sem este aviso, o
   * primeiro sinal de que venceu é o cliente reclamando que o anúncio sumiu.
   */
  it('lista quem vence dentro da janela de aviso, e ignora quem está longe', async () => {
    await conectar(
      new Date(Date.now() + (DIAS_PARA_AVISAR_DO_TOKEN - 2) * 86_400_000).toISOString(),
    );
    await conexao`
      insert into conexoes_meta (account_id, token_cifrado, tipo_de_token, token_expira_em)
      values (${outra}, 'cifrado', 'USER', ${new Date(Date.now() + 40 * 86_400_000).toISOString()})`;

    const vencendo = await conexoesVencendo(banco);
    expect(vencendo.map((c) => c.accountId)).toEqual([conta]);
  });

  it('token que não vence não aparece na lista', async () => {
    await conectar(null);
    expect(await conexoesVencendo(banco)).toHaveLength(0);
  });
});
