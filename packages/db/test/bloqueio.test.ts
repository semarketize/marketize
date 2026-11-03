/**
 * Números bloqueados e os sinais de robô (migration 0014).
 *
 * A fatura de outubro/2026 veio de três robôs de atendimento em laço com o
 * agente. Cada teste aqui prova uma das duas metades da defesa: a lista que o
 * worker consulta antes de responder, e o que o banco conta para o worker
 * decidir que do outro lado não tem gente.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import {
  anotarBloqueioNaMeta,
  bloquearNumeroDaExcecao,
  tentativaDeNumeroBloqueado,
} from '../src/bloqueio';
import { agenteDisseDesde, sinaisDaConversa, silenciarContato } from '../src/agente';
import { abrirExcecao, fecharExcecao } from '../src/operacao';
import type { Operador } from '../src/acesso-operador';
import { contatos, numerosBloqueados } from '../src/schema/index';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE } from './recusa';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const ROBO = '+557199990000';
const contatoRobo = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const operador: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);

  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj)
    values (${operador.id}, 'operador', 'Ana', 'ana@marketize.com', null)`;
  await conexao`insert into contatos (id, telefone) values (${contatoRobo}, ${ROBO})`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from numeros_bloqueados where telefone = ${ROBO}`;
  await conexao`delete from excecoes`;
  await conexao`delete from audit_log`;
  await conexao`delete from conversa_mensagens`;
  await conexao`update contatos set silenciado_ate = null`;
});

async function suspeitoAberto(tipo: 'suspeito_de_robo' | 'pediu_pessoa' = 'suspeito_de_robo') {
  const { id } = await abrirExcecao(banco, {
    chave: `${tipo}:${contatoRobo}`,
    tipo,
    resumo: 'Parece um robô',
    contatoId: contatoRobo,
  });
  return id;
}

describe('a lista', () => {
  it('já nasce com os três robôs da fatura de outubro', async () => {
    const linhas = await conexao`select telefone from numeros_bloqueados order by telefone`;
    expect(linhas.map((l) => l['telefone'])).toEqual([
      '+5511999910621',
      '+557133706350',
      '+557140205353',
    ]);
  });

  it('número fora da lista não é bloqueio, e não conta nada', async () => {
    expect(await tentativaDeNumeroBloqueado(banco, ROBO)).toBeUndefined();
  });

  it('número da lista conta cada tentativa', async () => {
    await conexao`insert into numeros_bloqueados (telefone, motivo) values (${ROBO}, 'teste')`;

    await tentativaDeNumeroBloqueado(banco, ROBO);
    const segunda = await tentativaDeNumeroBloqueado(banco, ROBO);

    expect(segunda).toEqual({ telefone: ROBO, naMetaEm: null, tentativas: 2 });
    const [linha] =
      await conexao`select ultima_tentativa_em from numeros_bloqueados where telefone = ${ROBO}`;
    expect(linha?.['ultima_tentativa_em']).not.toBeNull();
  });

  /**
   * Pôr e tirar número da lista é decisão de gente. O worker só conta e anota:
   * um laço de código que conseguisse bloquear números sozinho seria um jeito
   * novo de perder cliente de verdade.
   */
  it('o sistema não põe nem tira número da lista', async () => {
    const sistema = { papel: 'sistema', motivo: 'tentando' } as const;
    const inserir = await recusaDoBanco(
      comContexto(banco, sistema, async (tx) =>
        tx.insert(numerosBloqueados).values({ telefone: ROBO, motivo: 'x' }),
      ),
    );
    const apagar = await recusaDoBanco(
      comContexto(banco, sistema, async (tx) => tx.delete(numerosBloqueados)),
    );
    expect(inserir.code).toBe(PRIVILEGIO_INSUFICIENTE);
    expect(apagar.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('o que a Meta respondeu', () => {
  beforeEach(async () => {
    await conexao`insert into numeros_bloqueados (telefone, motivo) values (${ROBO}, 'teste')`;
  });

  it('recusa fica guardada com o código, e o número segue sem bloqueio na Meta', async () => {
    await anotarBloqueioNaMeta(banco, ROBO, {
      tipo: 'recusado',
      motivo: '131047 Re-engagement check failed',
    });

    const [linha] =
      await conexao`select na_meta_em, meta_recusou from numeros_bloqueados where telefone = ${ROBO}`;
    expect(linha?.['na_meta_em']).toBeNull();
    expect(linha?.['meta_recusou']).toBe('131047 Re-engagement check failed');
  });

  it('aceito grava quando, e limpa a recusa anterior', async () => {
    await anotarBloqueioNaMeta(banco, ROBO, { tipo: 'recusado', motivo: '131047' });
    await anotarBloqueioNaMeta(banco, ROBO, { tipo: 'aceito' });

    const bloqueio = await tentativaDeNumeroBloqueado(banco, ROBO);
    expect(bloqueio?.naMetaEm).toBeInstanceOf(Date);
    const [linha] =
      await conexao`select meta_recusou from numeros_bloqueados where telefone = ${ROBO}`;
    expect(linha?.['meta_recusou']).toBeNull();
  });
});

describe('bloquear pela fila', () => {
  it('põe o número na lista com quem decidiu, fecha a exceção e audita', async () => {
    const excecaoId = await suspeitoAberto();

    const bloqueado = await bloquearNumeroDaExcecao(banco, operador, {
      excecaoId,
      motivo: 'menu numerado, é robô da operadora',
    });

    expect(bloqueado).toEqual({ telefone: ROBO });
    const [linha] =
      await conexao`select motivo, bloqueado_por from numeros_bloqueados where telefone = ${ROBO}`;
    expect(linha?.['motivo']).toBe('menu numerado, é robô da operadora');
    expect(linha?.['bloqueado_por']).toBe(operador.id);

    const [excecao] =
      await conexao`select estado, devolutiva from excecoes where id = ${excecaoId}`;
    expect(excecao?.['estado']).toBe('resolvida');
    expect(excecao?.['devolutiva']).toBe('menu numerado, é robô da operadora');

    const acoes =
      await conexao`select action from audit_log where action like 'operador.%' order by ocorrido_em`;
    expect(acoes.map((l) => l['action'])).toEqual([
      'operador.resolveu_excecao',
      'operador.bloqueou_numero',
    ]);
  });

  /**
   * O botão só existe no cartão de suspeito de robô, mas a regra é daqui: um
   * pedido forjado com o id de outra exceção não pode virar bloqueio de quem
   * pediu para falar com alguém.
   */
  it('só vale para suspeito de robô', async () => {
    const excecaoId = await suspeitoAberto('pediu_pessoa');

    expect(
      await bloquearNumeroDaExcecao(banco, operador, { excecaoId, motivo: 'x' }),
    ).toBeUndefined();
    expect(await conexao`select 1 from numeros_bloqueados where telefone = ${ROBO}`).toHaveLength(
      0,
    );
  });

  it('exceção já fechada não bloqueia de novo', async () => {
    const excecaoId = await suspeitoAberto();
    await bloquearNumeroDaExcecao(banco, operador, { excecaoId, motivo: 'robô' });

    expect(
      await bloquearNumeroDaExcecao(banco, operador, { excecaoId, motivo: 'robô' }),
    ).toBeUndefined();
  });

  /**
   * O caminho de volta de quem foi silenciado por engano. Seis horas de
   * silêncio para uma pessoa de verdade, depois de alguém já ter olhado e
   * visto que é gente, seria a proteção virando o problema.
   */
  it('"é gente" na fila tira o silêncio na hora, e não bloqueia nada', async () => {
    await silenciarContato(banco, contatoRobo, new Date(Date.now() + 6 * 60 * 60 * 1000));
    const excecaoId = await suspeitoAberto();

    await fecharExcecao(banco, operador, {
      excecaoId,
      como: 'dispensada',
      devolutiva: 'é o dono da padaria',
    });

    const [contato] = await conexao`select silenciado_ate from contatos where id = ${contatoRobo}`;
    expect(contato?.['silenciado_ate']).toBeNull();
    expect(await conexao`select 1 from numeros_bloqueados where telefone = ${ROBO}`).toHaveLength(
      0,
    );
  });

  it('o operador só alcança o silêncio do contato, não o resto dele', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) =>
        tx.update(contatos).set({ telefone: '+5500000000000' }).where(eq(contatos.id, contatoRobo)),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('motivo em branco é recusado antes do banco', async () => {
    const excecaoId = await suspeitoAberto();
    await expect(
      bloquearNumeroDaExcecao(banco, operador, { excecaoId, motivo: '  ' }),
    ).rejects.toThrow();
  });
});

describe('os sinais da conversa', () => {
  const umaHoraAtras = () => new Date(Date.now() - 60 * 60 * 1000);

  it('conta as falas da hora e quantas vezes o mesmo texto já chegou', async () => {
    await conexao`
      insert into conversa_mensagens (contato_id, papel, texto, criado_em) values
        (${contatoRobo}, 'pessoa', 'Digite a opção', now() - interval '2 hours'),
        (${contatoRobo}, 'pessoa', 'Digite a opção', now() - interval '10 minutes'),
        (${contatoRobo}, 'pessoa', 'Digite a opção', now() - interval '5 minutes'),
        (${contatoRobo}, 'pessoa', 'outra coisa', now() - interval '4 minutes'),
        (${contatoRobo}, 'agente', 'Oi!', now() - interval '3 minutes')`;

    const sinais = await sinaisDaConversa(banco, contatoRobo, {
      texto: 'Digite a opção',
      desde: umaHoraAtras(),
    });

    expect(sinais.falasDaPessoa).toBe(3);
    expect(sinais.vezesDesteTexto).toBe(2);
    expect(sinais.ultimaFalaDoAgenteEm).toBeInstanceOf(Date);
    expect(sinais.silenciadoAte).toBeNull();
  });

  it('o silêncio fica no contato até a hora marcada', async () => {
    const ate = new Date(Date.now() + 6 * 60 * 60 * 1000);
    await silenciarContato(banco, contatoRobo, ate);

    const sinais = await sinaisDaConversa(banco, contatoRobo, { desde: umaHoraAtras() });
    expect(sinais.silenciadoAte?.getTime()).toBe(ate.getTime());
  });

  it('sabe se o agente já disse a mesma frase há pouco', async () => {
    await conexao`
      insert into conversa_mensagens (contato_id, papel, texto, criado_em) values
        (${contatoRobo}, 'agente', 'Recebi sua mensagem.', now() - interval '40 minutes')`;
    const meiaHoraAtras = new Date(Date.now() - 30 * 60 * 1000);

    expect(await agenteDisseDesde(banco, contatoRobo, 'Recebi sua mensagem.', meiaHoraAtras)).toBe(
      false,
    );

    await conexao`
      insert into conversa_mensagens (contato_id, papel, texto) values
        (${contatoRobo}, 'agente', 'Recebi sua mensagem.')`;
    expect(await agenteDisseDesde(banco, contatoRobo, 'Recebi sua mensagem.', meiaHoraAtras)).toBe(
      true,
    );
  });
});
