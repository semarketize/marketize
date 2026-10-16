/**
 * A atividade dos agentes — `/atividade` do painel.
 *
 * O que estes testes protegem não é "a consulta funciona": é a **derivação**.
 * A lista não sai de uma tabela de atividade (não existe uma, por decisão de
 * 15/10/2026); sai de quatro fontes com vocabulários de estado diferentes, e
 * o risco é o mapeamento mentir — dizer "executada automaticamente" sobre um
 * plano que o cliente rejeitou, ou "não deu certo" sobre uma proposta que
 * venceu sem resposta.
 *
 * Por isso os dois desfechos que mais se confundem têm teste próprio:
 * `sem_efeito` (o cliente disse não) e `falhou` (o agente errou) levam o
 * operador a coisas opostas.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { atividadeDosAgentes } from '../src/atividade';
import { abrirExcecao } from '../src/operacao';
import type { Operador } from '../src/acesso-operador';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const contaB = '22222222-2222-4222-8222-222222222222';
const clienteA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const contatoA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const contextoA = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const operador: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);

  await conexao`
    insert into accounts (id, nome)
    values (${contaA}, 'Padaria Souza'), (${contaB}, 'Clínica Beta')`;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj) values
      (${clienteA}, 'cliente', 'Marcos', 'marcos@padaria.com', '12345678901'),
      (${operador.id}, 'operador', 'Ana', 'ana@marketize.com', null)`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${clienteA}, ${contaA})`;
  await conexao`
    insert into contatos (id, telefone, nome_do_perfil, user_id)
    values (${contatoA}, '+5531999998888', 'Marcos', ${clienteA})`;
  await conexao`
    insert into contextos_do_negocio (id, account_id, versao, origem, dados)
    values (${contextoA}, ${contaA}, 1, 'conversa', '{}'::jsonb)`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from campanhas`;
  await conexao`delete from propostas_de_campanha`;
  await conexao`delete from planos_estrategicos`;
  await conexao`delete from excecoes`;
  await conexao`delete from audit_log`;
});

/**
 * `plano_pronto_tem_conteudo` (migration 0005) recusa plano fora de
 * `escrevendo`/`falhou` sem `resumo` **e** `secoes`. O helper respeita o
 * `check` em vez de contorná-lo: o banco está certo, e um teste que precisa
 * burlar a regra do banco está testando um estado que o produto não alcança.
 */
async function plano(estado: string, resumo = 'Plano de R$ 1.200,00'): Promise<void> {
  const temConteudo = estado !== 'escrevendo' && estado !== 'falhou';
  // `secoes` por literal `::jsonb` e não por `conexao.json(...)`: o helper do
  // driver não liga no parâmetro aqui, e o erro só aparece em tempo de
  // execução ("Received an instance of Array").
  await conexao`
    insert into planos_estrategicos (account_id, contexto_id, estado, resumo, secoes)
    values (${contaA}, ${contextoA}, ${estado},
            ${temConteudo ? resumo : null},
            ${temConteudo ? conexao`'[{"titulo":"Quem","corpo":"Vizinhança"}]'::jsonb` : conexao`null`})`;
}

async function proposta(estado: string, accountId = contaA): Promise<string> {
  const [linha] = await conexao<Array<{ id: string }>>`
    insert into propostas_de_campanha
      (account_id, contato_id, especificacao, resumo, estado, expira_em)
    values (${accountId}, ${contatoA}, '{}'::jsonb, 'Pão quentinho até as 10h',
            ${estado}, now() + interval '1 day')
    returning id`;
  if (linha === undefined) throw new Error('proposta não gravada');
  return linha.id;
}

async function campanha(estado: string, erro: string | null = null): Promise<void> {
  const propostaId = await proposta('aceita');
  await conexao`
    insert into campanhas
      (account_id, proposta_id, estado, erro, conta_de_anuncio_id,
       verba_total_centavos, inicio, termino)
    values (${contaA}, ${propostaId}, ${estado}, ${erro}, 'act_1',
            120000, now(), now() + interval '7 days')`;
}

describe('o que o Estrategista fez', () => {
  it.each([
    ['escrevendo', 'em_curso'],
    ['pronto', 'aguardando'],
    ['aprovado', 'executada'],
    ['falhou', 'falhou'],
  ])('plano %s vira desfecho %s', async (estado, esperado) => {
    await plano(estado);
    const [intencao] = await atividadeDosAgentes(banco, operador);
    expect(intencao).toMatchObject({
      agente: 'estrategista',
      acao: 'Gerar plano estratégico',
      desfecho: esperado,
    });
  });

  /**
   * O que mais importa desta tela. "O cliente disse não" e "o agente errou"
   * levam o operador a coisas opostas: a primeira é o produto funcionando, a
   * segunda é alguém ter de olhar. Juntá-las num desfecho só faria a tela
   * parecer cheia de erro num dia em que só houve cliente pensando.
   */
  it('plano rejeitado é sem_efeito, e não falhou', async () => {
    await plano('rejeitado');
    const [intencao] = await atividadeDosAgentes(banco, operador);
    expect(intencao?.desfecho).toBe('sem_efeito');
    expect(intencao?.detalhe).toContain('rejeitou');
  });

  /**
   * O resumo que o agente escreve não termina em ponto. Emendar a explicação
   * direto produzia "…por 7 dias Esperando o SIM do cliente.", que o olho lê
   * como uma frase só e truncada.
   */
  it('o detalhe fecha a primeira frase antes de emendar a segunda', async () => {
    await proposta('pendente');
    const [intencao] = await atividadeDosAgentes(banco, operador);
    expect(intencao?.detalhe).toBe('Pão quentinho até as 10h. Esperando o SIM do cliente.');
  });

  it('e não duplica o ponto quando o resumo já termina em um', async () => {
    await plano('aprovado', 'Plano de R$ 1.200,00.');
    const [intencao] = await atividadeDosAgentes(banco, operador);
    expect(intencao?.detalhe).toBe('Plano de R$ 1.200,00. O cliente aprovou.');
  });

  it('o resumo do plano vai no detalhe', async () => {
    await plano('aprovado', 'Plano de R$ 1.200,00 em duas campanhas');
    const [intencao] = await atividadeDosAgentes(banco, operador);
    expect(intencao?.detalhe).toContain('Plano de R$ 1.200,00 em duas campanhas');
  });

  /**
   * O instante é o do **desfecho**, não o da abertura: o operador procura
   * "quando isto virou isto". Plano que ainda escreve não tem outro e cai no
   * de criação.
   */
  it('o instante é o da decisão, não o da criação', async () => {
    await plano('aprovado');
    await conexao`
      update planos_estrategicos
      set criado_em = now() - interval '3 days',
          pronto_em = now() - interval '2 days',
          decidido_em = now() - interval '1 hour'`;

    const [intencao] = await atividadeDosAgentes(banco, operador);
    const horasAtras = (Date.now() - (intencao?.quando.getTime() ?? 0)) / 3_600_000;
    expect(horasAtras).toBeLessThan(2);
  });
});

describe('o que o Gestor de Mídia fez', () => {
  it.each([
    ['pendente', 'aguardando'],
    ['aguardando_pagamento', 'aguardando'],
    ['aceita', 'executada'],
    ['substituida', 'sem_efeito'],
    ['vencida', 'sem_efeito'],
  ])('proposta %s vira desfecho %s', async (estado, esperado) => {
    await proposta(estado);
    const [intencao] = await atividadeDosAgentes(banco, operador);
    expect(intencao).toMatchObject({
      agente: 'gestor-de-midia',
      acao: 'Propor campanha',
      desfecho: esperado,
    });
  });

  it.each([
    ['subindo', 'em_curso'],
    ['no_ar', 'executada'],
    ['pausada', 'executada'],
    ['falhou', 'falhou'],
  ])('campanha %s vira desfecho %s', async (estado, esperado) => {
    await campanha(estado);
    const daCampanha = (await atividadeDosAgentes(banco, operador)).find(
      (i) => i.acao === 'Subir campanha na Meta',
    );
    expect(daCampanha?.desfecho).toBe(esperado);
  });

  /**
   * O erro da Meta vai para a tela. Sem ele a linha diria "não subiu" e o
   * operador teria de ir ao banco para saber por quê — que é exatamente o
   * trabalho que a tela existe para poupar.
   */
  it('a campanha que falhou carrega o que a Meta disse', async () => {
    await campanha('falhou', 'Ad account is not authorized to run ads');
    const daCampanha = (await atividadeDosAgentes(banco, operador)).find(
      (i) => i.acao === 'Subir campanha na Meta',
    );
    expect(daCampanha?.detalhe).toContain('Ad account is not authorized to run ads');
  });
});

describe('o agente tropeçando aparece como tropeço', () => {
  it.each(['agente_sem_modelo', 'agente_afirmou_execucao'])('%s vira falhou', async (tipo) => {
    await abrirExcecao(banco, {
      chave: `${tipo}:${contaA}`,
      tipo: tipo as 'agente_sem_modelo',
      resumo: 'o agente escorregou',
      accountId: contaA,
    });

    const [intencao] = await atividadeDosAgentes(banco, operador);
    expect(intencao?.desfecho).toBe('falhou');
    expect(intencao?.acao).not.toBe(tipo);
  });

  /** Exceção que não é sobre o agente não é atividade de agente. */
  it('exceção de outro tipo não entra', async () => {
    await abrirExcecao(banco, {
      chave: `campanha_falhou:${contaA}`,
      tipo: 'campanha_falhou',
      resumo: 'a campanha não subiu',
      accountId: contaA,
    });
    expect(await atividadeDosAgentes(banco, operador)).toHaveLength(0);
  });

  /**
   * A atividade é por conta, e quem conversou sem se cadastrar não tem uma
   * (ADR-0014). Sem o filtro, a linha entraria com `accountId` nulo e a tela
   * não teria onde pendurá-la.
   */
  it('exceção de contato sem conta não entra', async () => {
    await abrirExcecao(banco, {
      chave: 'agente_sem_modelo:contato',
      tipo: 'agente_sem_modelo',
      resumo: 'sem modelo para quem não é cliente',
      contatoId: contatoA,
    });
    expect(await atividadeDosAgentes(banco, operador)).toHaveLength(0);
  });

  /**
   * E o descarte tem de acontecer **no `where`**, não ao montar a lista.
   *
   * Com o filtro só em JavaScript, a linha sem conta vem do banco, gasta uma
   * vaga do `limit` da consulta e é jogada fora depois — e a atividade que
   * deveria aparecer fica de fora porque uma linha que ninguém vê ocupou o
   * lugar dela. É o caso real de quem conversa com o agente sem se cadastrar,
   * que é justamente quem mais faz o agente tropeçar.
   */
  it('e a linha sem conta não ocupa vaga do limite', async () => {
    const daConta = await abrirExcecao(banco, {
      chave: `agente_sem_modelo:${contaA}`,
      tipo: 'agente_sem_modelo',
      resumo: 'o agente caiu nas frases fixas com a Padaria',
      accountId: contaA,
    });
    await conexao`update excecoes set aberta_em = now() - interval '1 hour' where id = ${daConta.id}`;

    // Mais recente, e sem conta. Com o descarte só em JavaScript, esta linha
    // viria do banco, gastaria a única vaga do `limit` e seria jogada fora
    // depois — e a da conta, que deveria aparecer, ficaria de fora.
    await abrirExcecao(banco, {
      chave: 'agente_sem_modelo:contato',
      tipo: 'agente_sem_modelo',
      resumo: 'sem modelo para quem não é cliente',
      contatoId: contatoA,
    });

    const lista = await atividadeDosAgentes(banco, operador, { limite: 1 });
    expect(lista.map((i) => i.detalhe)).toEqual(['o agente caiu nas frases fixas com a Padaria.']);
  });
});

describe('as quatro fontes viram uma lista só', () => {
  it('ordena por quando, da mais recente para a mais antiga', async () => {
    await plano('aprovado');
    await conexao`update planos_estrategicos set criado_em = now() - interval '3 days', decidido_em = now() - interval '3 days'`;
    await proposta('pendente');
    await conexao`update propostas_de_campanha set criada_em = now() - interval '1 hour'`;
    await abrirExcecao(banco, {
      chave: `agente_sem_modelo:${contaA}`,
      tipo: 'agente_sem_modelo',
      resumo: 'acabou de acontecer',
      accountId: contaA,
    });

    const lista = await atividadeDosAgentes(banco, operador);
    expect(lista.map((i) => i.acao)).toEqual([
      'Responder sem o modelo',
      'Propor campanha',
      'Gerar plano estratégico',
    ]);
  });

  /**
   * O corte acontece **depois** de juntar. Com o limite aplicado só por
   * consulta, uma fonte barulhenta — dez propostas numa manhã — empurraria o
   * plano e a falha do agente para fora da tela.
   */
  it('o limite corta o conjunto, não cada fonte', async () => {
    await plano('aprovado');
    // Uma pendente só: `propostas_uma_pendente_por_conta` é índice único
    // parcial, e o banco recusa a segunda. As vencidas não disputam o índice.
    await proposta('pendente');
    await proposta('vencida');
    await proposta('vencida');

    const lista = await atividadeDosAgentes(banco, operador, { limite: 2 });
    expect(lista).toHaveLength(2);
  });

  /**
   * A `/` do gestor diz "ações nas últimas 24 horas" e precisava ser verdade.
   *
   * O recorte é pelo instante do **desfecho**, não pelo da abertura: o plano
   * começado na semana passada e aprovado hoje é exatamente o que mudou nas
   * últimas 24 horas, e recortar por `criado_em` o esconderia.
   */
  it('a janela recorta pelo instante do desfecho, não pelo da abertura', async () => {
    await plano('aprovado');
    await conexao`
      update planos_estrategicos
      set criado_em = now() - interval '8 days',
          pronto_em = now() - interval '8 days',
          decidido_em = now() - interval '2 hours'`;

    await proposta('vencida');
    await conexao`
      update propostas_de_campanha
      set criada_em = now() - interval '10 days', respondida_em = now() - interval '9 days'`;

    const ontem = new Date(Date.now() - 24 * 3_600_000);
    const recente = await atividadeDosAgentes(banco, operador, { desde: ontem });

    expect(recente.map((i) => i.acao)).toEqual(['Gerar plano estratégico']);
    // Sem janela, os dois.
    expect(await atividadeDosAgentes(banco, operador)).toHaveLength(2);
  });

  it('o recorte por conta deixa a outra de fora', async () => {
    await proposta('pendente', contaA);
    await proposta('pendente', contaB);

    const daA = await atividadeDosAgentes(banco, operador, { accountId: contaA });
    expect(daA).toHaveLength(1);
    expect(daA[0]?.accountId).toBe(contaA);

    // Sem recorte, a carteira inteira.
    expect(await atividadeDosAgentes(banco, operador)).toHaveLength(2);
  });

  /**
   * O id carrega a fonte porque quatro tabelas têm uuid próprio e a tela usa
   * o id como chave de lista. Dois uuid iguais em tabelas diferentes é
   * improvável, e "improvável" não é um contrato de chave de React.
   */
  it('o id diz de qual fonte a linha veio', async () => {
    await plano('aprovado');
    await proposta('pendente');
    const lista = await atividadeDosAgentes(banco, operador);
    expect(lista.map((i) => i.id.split(':')[0]).sort()).toEqual(['plano', 'proposta']);
  });
});

describe('a leitura é auditada', () => {
  it('grava alvo global quando é a carteira inteira', async () => {
    await plano('aprovado');
    await atividadeDosAgentes(banco, operador);

    const [registro] = await conexao`
      select account_id, target, actor_id, metadata from audit_log
      where action = 'operador.leu_atividade_dos_agentes'`;
    expect(registro?.['target']).toBe('plataforma:global');
    expect(registro?.['account_id']).toBeNull();
    expect(registro?.['actor_id']).toBe(operador.id);
    expect(registro?.['metadata']).toMatchObject({ quantidade: 1 });
  });

  it('grava a conta quando é uma conta', async () => {
    await plano('aprovado');
    await atividadeDosAgentes(banco, operador, { accountId: contaA });

    const [registro] = await conexao`
      select account_id, target from audit_log
      where action = 'operador.leu_atividade_dos_agentes'`;
    expect(registro?.['account_id']).toBe(contaA);
    expect(registro?.['target']).toBe(`account:${contaA}`);
  });

  it('se a gravação falhar, a leitura inteira volta atrás', async () => {
    await plano('aprovado');
    await conexao`
      create or replace function public.falha_auditoria() returns trigger
      language plpgsql as $$ begin raise exception 'auditoria indisponivel'; end $$`;
    await conexao`
      create trigger derruba_auditoria before insert on public.audit_log
      for each row execute function public.falha_auditoria()`;

    try {
      await expect(atividadeDosAgentes(banco, operador)).rejects.toThrow();
    } finally {
      await conexao`drop trigger derruba_auditoria on public.audit_log`;
      await conexao`drop function public.falha_auditoria`;
    }
  });

  /**
   * Nenhum teste de RLS aqui, de propósito: este módulo lê como `operador`
   * tabelas que o operador já lia desde as migrations 0005 e 0007, e o
   * isolamento delas está provado em `isolamento.test.ts`. Repetir ali seria
   * testar a migration de novo, não a derivação — que é o que este arquivo
   * existe para guardar.
   */
});
