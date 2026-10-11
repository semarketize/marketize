/**
 * Migration 0005 — a conversa, o briefing e o plano.
 *
 * O que mais importa aqui não é o caminho feliz: é a RLS. O histórico da
 * conversa tem o que a pessoa disse sobre o próprio negócio, e o plano tem a
 * estratégia dela. Cada `it` de isolamento abaixo é uma tentativa de ler ou
 * escrever o que não é seu, e espera recusa.
 */
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { BRIEFING_VAZIO, type Briefing } from '@marketize/core/briefing';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import { planosEstrategicos, conversaMensagens } from '../src/schema/index';
import {
  concluirPlano,
  decidirPlano,
  falharPlano,
  gravarBriefing,
  historicoDaConversa,
  iniciarPlano,
  negociosDoCliente,
  nomeDoNegocio,
  planoMaisRecente,
  registrarFala,
} from '../src/agente';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE, VIOLACAO_DE_CHECK } from './recusa';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const contaB = '22222222-2222-4222-8222-222222222222';
const usuarioA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const usuarioB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const contatoA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const sessaoA = { accountId: contaA, userId: usuarioA };
const sessaoB = { accountId: contaB, userId: usuarioB };

const CONSUMO = {
  modelo: 'claude-opus-5-5',
  tokensDeEntrada: 1000,
  tokensDeCacheLidos: 3000,
  tokensDeCacheEscritos: 0,
  tokensDeSaida: 500,
};

const BRIEFING: Briefing = {
  ...BRIEFING_VAZIO,
  nomeDoNegocio: 'Padaria Souza',
  segmento: 'padaria',
};
const SECOES = [
  { titulo: 'Quem', corpo: 'Bairro.' },
  { titulo: 'O quê', corpo: 'Pão.' },
  { titulo: 'Primeiro mês', corpo: 'Aprender.' },
];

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
  await conexao`
    insert into contatos (id, telefone, user_id) values (${contatoA}, '+5531999990000', ${usuarioA})
  `;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from planos_estrategicos`;
  await conexao`delete from contextos_do_negocio`;
  await conexao`delete from conversa_mensagens`;
});

describe('o histórico da conversa', () => {
  it('devolve as últimas N, da mais antiga para a mais nova', async () => {
    for (const [papel, texto] of [
      ['pessoa', 'um'],
      ['agente', 'dois'],
      ['pessoa', 'três'],
      ['agente', 'quatro'],
    ] as const) {
      await registrarFala(banco, { contatoId: contatoA, papel, texto });
    }

    expect(await historicoDaConversa(banco, contatoA, 3)).toEqual([
      { papel: 'agente', texto: 'dois' },
      { papel: 'pessoa', texto: 'três' },
      { papel: 'agente', texto: 'quatro' },
    ]);
  });

  it('guarda o consumo da fala do agente', async () => {
    await registrarFala(banco, {
      contatoId: contatoA,
      papel: 'agente',
      texto: 'oi',
      consumo: CONSUMO,
    });
    const [linha] = await conexao`select modelo, tokens_cache_lidos from conversa_mensagens`;
    expect(linha).toEqual({ modelo: 'claude-opus-5-5', tokens_cache_lidos: 3000 });
  });

  it('o cliente não lê o histórico — nem o próprio', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'cliente', ...sessaoA }, (tx) =>
        tx.select().from(conversaMensagens),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('o briefing, versionado', () => {
  it('cada gravação é uma versão nova, e a anterior continua lá', async () => {
    const primeira = await gravarBriefing(banco, {
      accountId: contaA,
      dados: BRIEFING,
      origem: 'conversa',
    });
    const segunda = await gravarBriefing(banco, {
      accountId: contaA,
      dados: { ...BRIEFING, raio: '3 km' },
      origem: 'portal',
    });

    expect([primeira.versao, segunda.versao]).toEqual([1, 2]);
    const [{ total }] =
      (await conexao`select count(*)::int as total from contextos_do_negocio`) as [
        { total: number },
      ];
    expect(total).toBe(2);
  });

  it('gravações simultâneas no mesmo negócio não colidem na versão', async () => {
    const versoes = await Promise.all(
      [1, 2, 3].map(() =>
        gravarBriefing(banco, { accountId: contaA, dados: BRIEFING, origem: 'conversa' }),
      ),
    );
    expect(versoes.map((v) => v.versao).sort()).toEqual([1, 2, 3]);
  });

  it('o agente lê a versão mais recente e o estado do plano', async () => {
    await gravarBriefing(banco, { accountId: contaA, dados: BRIEFING, origem: 'conversa' });
    const { contextoId } = await gravarBriefing(banco, {
      accountId: contaA,
      dados: { ...BRIEFING, raio: '3 km' },
      origem: 'conversa',
    });
    await iniciarPlano(banco, { accountId: contaA, contextoId });

    const [negocio] = await negociosDoCliente(banco, [contaA]);
    expect(negocio).toMatchObject({
      nome: 'Padaria Souza',
      briefing: { versao: 2, dados: { raio: '3 km', segmento: 'padaria' } },
      plano: 'escrevendo',
    });
  });

  it('a conta B não lê o briefing da conta A', async () => {
    await gravarBriefing(banco, { accountId: contaA, dados: BRIEFING, origem: 'conversa' });
    const lidos = await comContexto(banco, { papel: 'cliente', ...sessaoB }, (tx) =>
      tx.execute('select * from contextos_do_negocio'),
    );
    expect([...lidos]).toEqual([]);
  });

  it('versão gravada não muda — nem pelo sistema', async () => {
    await gravarBriefing(banco, { accountId: contaA, dados: BRIEFING, origem: 'conversa' });
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'sistema', motivo: 'teste' }, (tx) =>
        tx.execute(`update contextos_do_negocio set dados = '{}'::jsonb`),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('o plano estratégico', () => {
  async function planoPronto(accountId = contaA) {
    const { contextoId } = await gravarBriefing(banco, {
      accountId,
      dados: BRIEFING,
      origem: 'conversa',
    });
    const aberto = await iniciarPlano(banco, { accountId, contextoId });
    if (aberto === undefined) throw new Error('plano não abriu');
    await concluirPlano(banco, {
      planoId: aberto.planoId,
      resumo: 'Resumo.',
      secoes: SECOES,
      consumo: CONSUMO,
    });
    return aberto.planoId;
  }

  it('um plano sendo escrito por negócio: o segundo pedido não abre outro', async () => {
    const { contextoId } = await gravarBriefing(banco, {
      accountId: contaA,
      dados: BRIEFING,
      origem: 'conversa',
    });

    const [primeiro, segundo] = await Promise.all([
      iniciarPlano(banco, { accountId: contaA, contextoId }),
      iniciarPlano(banco, { accountId: contaA, contextoId }),
    ]);

    expect([primeiro, segundo].filter((p) => p !== undefined)).toHaveLength(1);
  });

  it('plano preso em "escrevendo" há mais de 15 minutos não trava o negócio', async () => {
    const { contextoId } = await gravarBriefing(banco, {
      accountId: contaA,
      dados: BRIEFING,
      origem: 'conversa',
    });
    await iniciarPlano(banco, { accountId: contaA, contextoId });

    const daquiA20Minutos = new Date(Date.now() + 20 * 60 * 1000);
    const novo = await iniciarPlano(banco, {
      accountId: contaA,
      contextoId,
      agora: daquiA20Minutos,
    });

    expect(novo).toBeDefined();
    const estados = await conexao`select estado from planos_estrategicos order by criado_em`;
    expect(estados.map((l) => l['estado'])).toEqual(['falhou', 'escrevendo']);
  });

  it('o banco recusa plano pronto sem conteúdo', async () => {
    const { contextoId } = await gravarBriefing(banco, {
      accountId: contaA,
      dados: BRIEFING,
      origem: 'conversa',
    });
    const erro = await recusaDoBanco(
      conexao`insert into planos_estrategicos (account_id, contexto_id, estado) values (${contaA}, ${contextoId}, 'pronto')`,
    );
    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
  });

  it('o cliente lê o próprio plano pronto', async () => {
    await planoPronto();
    const plano = await planoMaisRecente(banco, sessaoA);
    expect(plano).toMatchObject({ estado: 'pronto', resumo: 'Resumo.', secoes: SECOES });
  });

  it('a conta B não lê o plano da conta A', async () => {
    await planoPronto();
    expect(await planoMaisRecente(banco, sessaoB)).toBeUndefined();
  });

  it('o cliente aprova o próprio plano pronto', async () => {
    const planoId = await planoPronto();
    expect(await decidirPlano(banco, sessaoA, { planoId, decisao: 'aprovado' })).toBe(true);
    expect((await planoMaisRecente(banco, sessaoA))?.estado).toBe('aprovado');
  });

  it('a conta B não aprova o plano da conta A', async () => {
    const planoId = await planoPronto();
    expect(await decidirPlano(banco, sessaoB, { planoId, decisao: 'aprovado' })).toBe(false);
    expect((await planoMaisRecente(banco, sessaoA))?.estado).toBe('pronto');
  });

  it('não se aprova plano que ainda está sendo escrito', async () => {
    const { contextoId } = await gravarBriefing(banco, {
      accountId: contaA,
      dados: BRIEFING,
      origem: 'conversa',
    });
    const aberto = await iniciarPlano(banco, { accountId: contaA, contextoId });
    expect(
      await decidirPlano(banco, sessaoA, { planoId: aberto!.planoId, decisao: 'aprovado' }),
    ).toBe(false);
  });

  it('o cliente não reescreve o texto do plano, mesmo sendo dele', async () => {
    await planoPronto();
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'cliente', ...sessaoA }, (tx) =>
        tx.update(planosEstrategicos).set({ resumo: 'reescrito' }),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('o cliente não marca como pronto o que o Estrategista não terminou', async () => {
    const { contextoId } = await gravarBriefing(banco, {
      accountId: contaA,
      dados: BRIEFING,
      origem: 'conversa',
    });
    const aberto = await iniciarPlano(banco, { accountId: contaA, contextoId });
    await comContexto(banco, { papel: 'cliente', ...sessaoA }, (tx) =>
      tx.update(planosEstrategicos).set({ estado: 'aprovado' }),
    );
    const [linha] =
      await conexao`select estado from planos_estrategicos where id = ${aberto!.planoId}`;
    expect(linha?.['estado']).toBe('escrevendo');
  });

  it('falha registrada libera o negócio para um pedido novo', async () => {
    const { contextoId } = await gravarBriefing(banco, {
      accountId: contaA,
      dados: BRIEFING,
      origem: 'conversa',
    });
    const aberto = await iniciarPlano(banco, { accountId: contaA, contextoId });
    await falharPlano(banco, { planoId: aberto!.planoId, consumo: CONSUMO });
    expect(await iniciarPlano(banco, { accountId: contaA, contextoId })).toBeDefined();
  });
});

describe('o nome do negócio da sessão', () => {
  it('cada sessão lê o nome do próprio negócio, e só dele', async () => {
    expect(await nomeDoNegocio(banco, sessaoA)).toBe('Padaria Souza');
    expect(await nomeDoNegocio(banco, sessaoB)).toBe('Clínica Beta');
  });
});
