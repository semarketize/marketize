/**
 * O contexto de uma conta no painel — `/contas/{id}/contexto`.
 *
 * A tela antes desenhava `Marca` e `Oferta`: tom de voz, logo, preço de
 * produto. Nada disso é coletado em lugar nenhum — o briefing real tem oito
 * campos e é **versionado**. O que estes testes protegem é justamente a parte
 * que a fixture não tinha: que o histórico venha inteiro e na ordem certa, que
 * um briefing gravado por um esquema antigo não derrube a tela, e que a
 * leitura deixe rastro.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { contextoNoPainel } from '../src/briefing-no-painel';
import type { Operador } from '../src/acesso-operador';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const padaria = '11111111-1111-4111-8111-111111111111';
const clinica = '22222222-2222-4222-8222-222222222222';
const operador: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);

  await conexao`
    insert into accounts (id, nome)
    values (${padaria}, 'Padaria Souza'), (${clinica}, 'Clínica Beta')`;
  await conexao`
    insert into users (id, papel, nome, email)
    values (${operador.id}, 'operador', 'Ana', 'ana@semarketize.com')`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from planos_estrategicos`;
  await conexao`delete from contextos_do_negocio`;
  await conexao`delete from audit_log`;
});

/** `jsonb` por literal: `conexao.json(...)` não liga no parâmetro. */
async function gravarVersao(
  accountId: string,
  versao: number,
  dados: string,
  origem = 'conversa',
): Promise<string> {
  const [linha] = await conexao<Array<{ id: string }>>`
    insert into contextos_do_negocio (account_id, versao, origem, dados)
    values (${accountId}, ${versao}, ${origem}, ${conexao.unsafe(`'${dados}'::jsonb`)})
    returning id`;
  if (linha === undefined) throw new Error('versão não gravada');
  return linha.id;
}

const COMPLETO = JSON.stringify({
  nomeDoNegocio: 'Padaria Souza',
  segmento: 'padaria',
  ondeFica: 'Savassi, Belo Horizonte',
  raio: '2 km',
  publico: 'quem mora e quem trabalha por perto',
  oQueMaisVende: 'pão de queijo e café',
  objetivo: 'encher a loja de manhã',
  verbaMensal: 1200,
});

describe('o histórico do briefing', () => {
  it('vem da versão mais recente para a mais antiga', async () => {
    await gravarVersao(padaria, 1, '{"segmento":"padaria"}');
    await gravarVersao(padaria, 2, '{"segmento":"padaria","raio":"2 km"}');
    await gravarVersao(padaria, 3, COMPLETO);

    const { versoes } = await contextoNoPainel(banco, operador, padaria);
    expect(versoes.map((v) => v.versao)).toEqual([3, 2, 1]);
    expect(versoes[0]?.dados.nomeDoNegocio).toBe('Padaria Souza');
  });

  /**
   * A metade do dado que a fixture não tinha. Sem o histórico, "o cliente diz
   * que o anúncio mudou de tom" não tem onde ser investigado.
   */
  it('guarda o que cada versão sabia, e não só a corrente', async () => {
    await gravarVersao(padaria, 1, '{"segmento":"padaria"}');
    await gravarVersao(padaria, 2, COMPLETO);

    const { versoes } = await contextoNoPainel(banco, operador, padaria);
    expect(versoes[1]?.dados.segmento).toBe('padaria');
    expect(versoes[1]?.dados.objetivo).toBeNull();
    expect(versoes[0]?.dados.objetivo).toBe('encher a loja de manhã');
  });

  it('diz de onde veio cada versão', async () => {
    await gravarVersao(padaria, 1, '{"segmento":"padaria"}', 'portal');
    await gravarVersao(padaria, 2, COMPLETO, 'conversa');

    const { versoes } = await contextoNoPainel(banco, operador, padaria);
    expect(versoes.map((v) => v.origem)).toEqual(['conversa', 'portal']);
  });

  /**
   * `dados` é `jsonb`: nada no banco obriga a forma. Um briefing gravado por
   * um esquema anterior — ou por um modelo que inventou campo — não pode
   * derrubar a tela. `briefingDe` normaliza campo a campo.
   */
  it('briefing fora do formato vira nulo em vez de quebrar', async () => {
    await gravarVersao(padaria, 1, '{"segmento":42,"invencao":"oi","verbaMensal":"mil"}');

    const { versoes } = await contextoNoPainel(banco, operador, padaria);
    expect(versoes[0]?.dados.segmento).toBeNull();
    expect(versoes[0]?.dados.verbaMensal).toBeNull();
    expect(Object.keys(versoes[0]?.dados ?? {})).not.toContain('invencao');
  });

  it('conta sem briefing devolve vazio, e não erro', async () => {
    const lido = await contextoNoPainel(banco, operador, padaria);
    expect(lido.versoes).toEqual([]);
    expect(lido.plano).toBeUndefined();
  });

  it('não traz o briefing de outra conta', async () => {
    await gravarVersao(padaria, 1, COMPLETO);
    await gravarVersao(clinica, 1, '{"segmento":"clínica"}');

    const { versoes } = await contextoNoPainel(banco, operador, padaria);
    expect(versoes).toHaveLength(1);
    expect(versoes[0]?.dados.segmento).toBe('padaria');
  });

  it('o histórico tem teto, e o que sobra são as mais recentes', async () => {
    for (let v = 1; v <= 25; v += 1) {
      await gravarVersao(padaria, v, `{"segmento":"v${String(v)}"}`);
    }
    const { versoes } = await contextoNoPainel(banco, operador, padaria);
    expect(versoes).toHaveLength(20);
    expect(versoes[0]?.versao).toBe(25);
  });
});

describe('o plano mais recente', () => {
  async function gravarPlano(
    contextoId: string,
    estado: string,
    resumo: string | null,
  ): Promise<void> {
    const conteudo =
      estado === 'escrevendo' || estado === 'falhou'
        ? conexao.unsafe('null, null')
        : conexao.unsafe(`'${resumo ?? ''}', '[{"titulo":"Quem","corpo":"Perto"}]'::jsonb`);
    await conexao`
      insert into planos_estrategicos (account_id, contexto_id, estado, resumo, secoes)
      values (${padaria}, ${contextoId}, ${estado}, ${conteudo})`;
  }

  it('vem com o estado e o resumo', async () => {
    const ctx = await gravarVersao(padaria, 1, COMPLETO);
    await gravarPlano(ctx, 'aprovado', 'Plano de R$ 1.200,00 em duas campanhas');

    const { plano } = await contextoNoPainel(banco, operador, padaria);
    expect(plano).toMatchObject({
      estado: 'aprovado',
      resumo: 'Plano de R$ 1.200,00 em duas campanhas',
    });
  });

  /**
   * A versão, e não o id do contexto: a tela diz "gerado sobre a versão 2", e
   * um uuid ali não diz nada a ninguém — nem responde "o briefing mudou depois
   * que o plano saiu?", que é a pergunta de quem abre esta tela.
   */
  it('diz sobre qual versão do briefing foi gerado', async () => {
    const primeira = await gravarVersao(padaria, 1, '{"segmento":"padaria"}');
    await gravarVersao(padaria, 2, COMPLETO);
    await gravarPlano(primeira, 'aprovado', 'Plano antigo');

    const { plano } = await contextoNoPainel(banco, operador, padaria);
    expect(plano?.versaoDoBriefing).toBe(1);
  });

  it('plano que falhou aparece, sem resumo', async () => {
    const ctx = await gravarVersao(padaria, 1, COMPLETO);
    await gravarPlano(ctx, 'falhou', null);

    const { plano } = await contextoNoPainel(banco, operador, padaria);
    expect(plano).toMatchObject({ estado: 'falhou', resumo: null });
  });

  it('o mais recente ganha do mais antigo', async () => {
    const ctx = await gravarVersao(padaria, 1, COMPLETO);
    await gravarPlano(ctx, 'rejeitado', 'O primeiro');
    await conexao`update planos_estrategicos set criado_em = now() - interval '2 days'`;
    await gravarPlano(ctx, 'aprovado', 'O segundo');

    const { plano } = await contextoNoPainel(banco, operador, padaria);
    expect(plano?.resumo).toBe('O segundo');
  });
});

describe('a leitura deixa rastro', () => {
  it('grava a ação própria, nomeando a conta', async () => {
    await gravarVersao(padaria, 1, COMPLETO);
    await contextoNoPainel(banco, operador, padaria);

    const [registro] = await conexao`
      select actor_id, account_id, target, metadata from audit_log
      where action = 'operador.leu_contexto_do_negocio'`;
    expect(registro?.['actor_id']).toBe(operador.id);
    expect(registro?.['account_id']).toBe(padaria);
    expect(registro?.['target']).toBe(`account:${padaria}`);
    expect(registro?.['metadata']).toMatchObject({ versoes: 1, temPlano: false });
  });

  it('se a gravação falhar, a leitura inteira volta atrás', async () => {
    await gravarVersao(padaria, 1, COMPLETO);
    await conexao`
      create or replace function public.falha_auditoria() returns trigger
      language plpgsql as $$ begin raise exception 'auditoria indisponivel'; end $$`;
    await conexao`
      create trigger derruba_auditoria before insert on public.audit_log
      for each row execute function public.falha_auditoria()`;

    try {
      await expect(contextoNoPainel(banco, operador, padaria)).rejects.toThrow();
    } finally {
      await conexao`drop trigger derruba_auditoria on public.audit_log`;
      await conexao`drop function public.falha_auditoria`;
    }
  });
});
