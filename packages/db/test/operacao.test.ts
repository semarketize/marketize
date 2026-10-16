/**
 * A operação (migration 0010) — a caixa de entrada, o interruptor e o
 * atendimento humano.
 *
 * Cada teste tenta atravessar uma fronteira ou forçar uma corrida: o cliente
 * lendo a fila, a mesma falha abrindo cinco exceções, dois operadores fechando
 * a mesma, dois assumindo a mesma conversa, e o prazo que não tem cron para
 * disparar.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import {
  abrirExcecao,
  assumirAtendimento,
  atendimentosAbertos,
  atendimentoAbertoDoContato,
  contarExcecoesAbertas,
  controlesGlobaisAtuais,
  definirPausaGlobal,
  devolverAtendimento,
  fecharExcecao,
  filaDeExcecoes,
  historicoDeExcecoes,
  PRAZO_DO_ATENDIMENTO_EM_HORAS,
} from '../src/operacao';
import type { Operador } from '../src/acesso-operador';
import { atendimentoHumano, auditLog, controlesGlobais, excecoes } from '../src/schema/index';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE, VIOLACAO_DE_CHECK } from './recusa';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const contaB = '22222222-2222-4222-8222-222222222222';
const clienteA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const contatoA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const contatoSemConta = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const operador: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };
const outroOperador: Operador = { id: '0eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', papel: 'operador' };
const admin: Operador = { id: '0fffffff-ffff-4fff-8fff-ffffffffffff', papel: 'admin' };

const comoClienteA = { papel: 'cliente', accountId: contaA, userId: clienteA } as const;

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
      (${operador.id}, 'operador', 'Ana', 'ana@marketize.com', null),
      (${outroOperador.id}, 'operador', 'Bruno', 'bruno@marketize.com', null),
      (${admin.id}, 'admin', 'Marco', 'marco@marketize.com', null)`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${clienteA}, ${contaA})`;
  await conexao`
    insert into contatos (id, telefone, nome_do_perfil, user_id) values
      (${contatoA}, '+5531999998888', 'Marcos', ${clienteA}),
      (${contatoSemConta}, '+5531900001111', 'Curioso', null)`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from excecoes`;
  await conexao`delete from atendimento_humano`;
  await conexao`delete from audit_log`;
  await conexao`update controles_globais set escrita_pausada = false, motivo = null`;
});

// ---------------------------------------------------------------------------

describe('o cliente não alcança a operação', () => {
  /**
   * Sem grant nenhum, nem de leitura. Mesmo argumento de `controles_da_conta`:
   * o que o cliente não lê, ele não tenta mudar. A devolutiva chega pela
   * conversa, que é onde o produto mora.
   */
  it.each([
    ['excecoes', excecoes],
    ['controles_globais', controlesGlobais],
    ['atendimento_humano', atendimentoHumano],
  ])('o papel cliente não lê %s', async (_nome, tabela) => {
    const erro = await recusaDoBanco(
      comContexto(banco, comoClienteA, async (tx) => tx.select().from(tabela)),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('o papel cliente não se solta do interruptor geral', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, comoClienteA, async (tx) =>
        tx.update(controlesGlobais).set({ escritaPausada: false }),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('a fila não duplica', () => {
  const mesmaFalha = {
    chave: `campanha_falhou:${contaA}`,
    tipo: 'campanha_falhou' as const,
    resumo: 'A campanha não subiu na Padaria Souza',
    accountId: contaA,
  };

  /**
   * O caso que faz a caixa de entrada virar ruído no primeiro dia: um cliente
   * tentando subir campanha cinco vezes seguidas.
   */
  it('cinco tentativas da mesma falha são uma linha com vezes = 5', async () => {
    const ids = new Set<string>();
    for (let i = 0; i < 5; i += 1) {
      const { id } = await abrirExcecao(banco, mesmaFalha);
      ids.add(id);
    }

    expect(ids.size).toBe(1);
    const linhas = await conexao`select vezes, repetida_em from excecoes`;
    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.['vezes']).toBe(5);
    expect(linhas[0]?.['repetida_em']).not.toBeNull();
  });

  it('só a primeira abertura vai para a trilha', async () => {
    for (let i = 0; i < 3; i += 1) await abrirExcecao(banco, mesmaFalha);

    const trilha =
      await conexao`select count(*)::int as n from audit_log where action = 'excecao.aberta'`;
    expect(trilha[0]?.['n']).toBe(1);
  });

  it('a primeira diz novaAgora; as seguintes, não', async () => {
    expect((await abrirExcecao(banco, mesmaFalha)).novaAgora).toBe(true);
    expect((await abrirExcecao(banco, mesmaFalha)).novaAgora).toBe(false);
  });

  /**
   * Chaves diferentes são problemas diferentes — é por isso que `chave` existe
   * separada de `tipo`. Dois pedidos de ajuda sobre assuntos distintos têm o
   * mesmo tipo, e juntá-los perderia o texto do segundo.
   */
  it('chaves diferentes do mesmo tipo são exceções diferentes', async () => {
    await abrirExcecao(banco, {
      chave: `pedido_de_ajuda:${contaA}:conexao`,
      tipo: 'pedido_de_ajuda',
      resumo: 'não consigo conectar',
      accountId: contaA,
    });
    await abrirExcecao(banco, {
      chave: `pedido_de_ajuda:${contaA}:cobranca`,
      tipo: 'pedido_de_ajuda',
      resumo: 'cobrança errada',
      accountId: contaA,
    });

    const linhas = await conexao`select count(*)::int as n from excecoes where estado = 'aberta'`;
    expect(linhas[0]?.['n']).toBe(2);
  });

  /**
   * O índice é parcial (`where estado = 'aberta'`), então o problema que volta
   * depois de resolvido abre linha nova. Voltar depois de resolvido é
   * informação, não repetição.
   */
  it('o problema que volta depois de resolvido abre linha nova', async () => {
    const primeira = await abrirExcecao(banco, mesmaFalha);
    await fecharExcecao(banco, operador, {
      excecaoId: primeira.id,
      como: 'resolvida',
      devolutiva: 'o token tinha vencido; reconectei com o cliente',
    });

    const segunda = await abrirExcecao(banco, mesmaFalha);
    expect(segunda.id).not.toBe(primeira.id);
    expect(segunda.vezes).toBe(1);
  });

  it('exceção sem conta e sem contato é recusada antes do banco', async () => {
    await expect(
      abrirExcecao(banco, { chave: 'orfa', tipo: 'anotacao', resumo: 'sem dono' }),
    ).rejects.toThrow(/conta ou de contato/);
  });

  /** E o banco recusa também, para o caso de alguém escrever o insert à mão. */
  it('e o banco recusa a linha órfã pelo check', async () => {
    const erro = await recusaDoBanco(
      conexao`insert into excecoes (chave, tipo, resumo) values ('orfa', 'anotacao', 'sem dono')`,
    );
    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
    expect(erro.constraint_name).toBe('excecao_tem_dono');
  });

  /** Quem não é cliente ainda também abre exceção — é quem mais pede pessoa. */
  it('contato sem conta abre exceção', async () => {
    const { id } = await abrirExcecao(banco, {
      chave: `pediu_pessoa:${contatoSemConta}`,
      tipo: 'pediu_pessoa',
      resumo: 'quer falar com alguém',
      contatoId: contatoSemConta,
    });
    expect(id).toBeTruthy();
  });
});

describe('fechar exige devolutiva, e só o primeiro fecha', () => {
  async function umaAberta(): Promise<string> {
    const { id } = await abrirExcecao(banco, {
      chave: `pediu_pessoa:${contatoA}`,
      tipo: 'pediu_pessoa',
      resumo: 'quer falar com alguém',
      accountId: contaA,
      contatoId: contatoA,
    });
    return id;
  }

  it.each(['', '   ', '\n'])('devolutiva %j é recusada', async (devolutiva) => {
    const id = await umaAberta();
    await expect(
      fecharExcecao(banco, operador, { excecaoId: id, como: 'resolvida', devolutiva }),
    ).rejects.toThrow(/devolutiva/);
  });

  /**
   * O `check` da migration é a camada que não depende de ninguém chamar a
   * função certa. Sem ele, um `update` direto fecharia sem devolutiva.
   */
  it('e o banco recusa resolvida sem devolutiva pelo check', async () => {
    const id = await umaAberta();
    const erro = await recusaDoBanco(
      conexao`
        update excecoes
        set estado = 'resolvida', resolvida_em = now(), resolvida_por = ${operador.id}
        where id = ${id}`,
    );
    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
    expect(erro.constraint_name).toBe('excecao_resolvida_tem_devolutiva');
  });

  it('dois operadores fechando a mesma: só um recebe true', async () => {
    const id = await umaAberta();
    const [um, outro] = await Promise.all([
      fecharExcecao(banco, operador, {
        excecaoId: id,
        como: 'resolvida',
        devolutiva: 'liguei para o cliente',
      }),
      fecharExcecao(banco, outroOperador, {
        excecaoId: id,
        como: 'resolvida',
        devolutiva: 'também liguei',
      }),
    ]);
    expect([um, outro].filter(Boolean)).toHaveLength(1);
  });

  it('resolver grava quem, o quê e a devolutiva na trilha', async () => {
    const id = await umaAberta();
    await fecharExcecao(banco, operador, {
      excecaoId: id,
      como: 'resolvida',
      devolutiva: 'reenviei o código e ele entrou',
    });

    const [registro] = await conexao`
      select actor_id, actor_papel, account_id, target, metadata
      from audit_log where action = 'operador.resolveu_excecao'`;
    expect(registro?.['actor_id']).toBe(operador.id);
    expect(registro?.['actor_papel']).toBe('operador');
    expect(registro?.['account_id']).toBe(contaA);
    expect(registro?.['target']).toBe(`excecao:${id}`);
    expect((registro?.['metadata'] as { devolutiva: string }).devolutiva).toBe(
      'reenviei o código e ele entrou',
    );
  });

  it('dispensar usa a ação própria, não a de resolver', async () => {
    const id = await umaAberta();
    await fecharExcecao(banco, operador, {
      excecaoId: id,
      como: 'dispensada',
      devolutiva: 'foi teste meu',
    });
    const acoes = await conexao`select action from audit_log where action like 'operador.%excecao'`;
    expect(acoes.map((l) => l['action'])).toEqual(['operador.dispensou_excecao']);
  });

  it('nem operador nem sistema apagam exceção', async () => {
    const id = await umaAberta();
    for (const contexto of [
      { papel: 'operador' as const, userId: operador.id },
      { papel: 'sistema' as const, motivo: 'tentando apagar' },
    ]) {
      const erro = await recusaDoBanco(
        comContexto(banco, contexto, async (tx) => tx.delete(excecoes).where(eq(excecoes.id, id))),
      );
      expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
    }
  });
});

describe('a fila sai da mais antiga para a mais nova', () => {
  it('ordena por idade e registra a leitura', async () => {
    const primeira = await abrirExcecao(banco, {
      chave: 'a',
      tipo: 'anotacao',
      resumo: 'mais antiga',
      accountId: contaA,
    });
    await conexao`update excecoes set aberta_em = now() - interval '5 hours' where id = ${primeira.id}`;
    const segunda = await abrirExcecao(banco, {
      chave: 'b',
      tipo: 'anotacao',
      resumo: 'mais nova',
      accountId: contaB,
    });

    const fila = await filaDeExcecoes(banco, operador);
    expect(fila.map((i) => i.id)).toEqual([primeira.id, segunda.id]);

    const [registro] = await conexao`
      select metadata from audit_log where action = 'operador.listou_fila'`;
    expect((registro?.['metadata'] as { quantidade: number }).quantidade).toBe(2);
  });

  it('o que está fechado não aparece', async () => {
    const { id } = await abrirExcecao(banco, {
      chave: 'c',
      tipo: 'anotacao',
      resumo: 'vai fechar',
      accountId: contaA,
    });
    await fecharExcecao(banco, operador, { excecaoId: id, como: 'dispensada', devolutiva: 'nada' });
    expect(await filaDeExcecoes(banco, operador)).toHaveLength(0);
  });

  /** O operador vê a conta de qualquer cliente: é a política `using (true)`. */
  it('o operador vê exceção de todas as contas', async () => {
    await abrirExcecao(banco, { chave: 'a', tipo: 'anotacao', resumo: 'A', accountId: contaA });
    await abrirExcecao(banco, { chave: 'b', tipo: 'anotacao', resumo: 'B', accountId: contaB });
    const fila = await filaDeExcecoes(banco, operador);
    expect(new Set(fila.map((i) => i.accountId))).toEqual(new Set([contaA, contaB]));
  });
});

describe('o interruptor geral', () => {
  it('nasce solto e tolera a linha não existir', async () => {
    expect(await controlesGlobaisAtuais(banco)).toMatchObject({ escritaPausada: false });

    await conexao`delete from controles_globais`;
    expect(await controlesGlobaisAtuais(banco)).toMatchObject({
      escritaPausada: false,
      motivo: null,
    });
    await conexao`insert into controles_globais (id) values (true)`;
  });

  it('pausa, guarda o motivo e registra em plataforma:global', async () => {
    await definirPausaGlobal(banco, operador, {
      pausada: true,
      motivo: 'o agente subiu campanha errada em duas contas',
    });

    const atual = await controlesGlobaisAtuais(banco);
    expect(atual.escritaPausada).toBe(true);
    expect(atual.motivo).toBe('o agente subiu campanha errada em duas contas');

    const [registro] = await conexao`
      select account_id, target, actor_id from audit_log
      where action = 'operador.pausou_escrita_global'`;
    expect(registro?.['target']).toBe('plataforma:global');
    expect(registro?.['account_id']).toBeNull();
    expect(registro?.['actor_id']).toBe(operador.id);
  });

  it('retomar usa a ação própria', async () => {
    await definirPausaGlobal(banco, admin, { pausada: false, motivo: 'passou o susto' });
    const [registro] = await conexao`
      select action from audit_log where action like 'operador.%_escrita_global'`;
    expect(registro?.['action']).toBe('operador.retomou_escrita_global');
  });

  it('exige motivo escrito', async () => {
    await expect(
      definirPausaGlobal(banco, operador, { pausada: true, motivo: '  ' }),
    ).rejects.toThrow(/motivo/);
  });

  /**
   * Uma linha só, garantida pelo tipo da chave primária: `boolean` com
   * `check (id)` não tem segundo valor possível.
   */
  it('é impossível existir uma segunda linha', async () => {
    const erro = await recusaDoBanco(conexao`insert into controles_globais (id) values (false)`);
    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
  });

  it('o operador não insere nem apaga a linha — só troca o valor', async () => {
    const comoOperador = { papel: 'operador' as const, userId: operador.id };
    for (const tentativa of [
      (tx: Parameters<Parameters<Banco['transaction']>[0]>[0]) =>
        tx.insert(controlesGlobais).values({ id: true }),
      (tx: Parameters<Parameters<Banco['transaction']>[0]>[0]) => tx.delete(controlesGlobais),
    ]) {
      const erro = await recusaDoBanco(
        comContexto(banco, comoOperador, async (tx) => tentativa(tx)),
      );
      expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
    }
  });

  /** O worker lê para saber se está pausado, e não decide que está. */
  it('o sistema lê mas não escreve', async () => {
    const comoSistema = { papel: 'sistema' as const, motivo: 'teste' };
    await comContexto(banco, comoSistema, async (tx) => tx.select().from(controlesGlobais));
    const erro = await recusaDoBanco(
      comContexto(banco, comoSistema, async (tx) =>
        tx.update(controlesGlobais).set({ escritaPausada: true }),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('o atendimento humano', () => {
  it('assumir cala o agente, e o segundo operador não assume junto', async () => {
    const primeiro = await assumirAtendimento(banco, operador, {
      contatoId: contatoA,
      accountId: contaA,
      motivo: 'cliente travado na conexão com a Meta',
    });
    expect(primeiro).toBeDefined();

    const segundo = await assumirAtendimento(banco, outroOperador, {
      contatoId: contatoA,
      accountId: contaA,
      motivo: 'também quero atender',
    });
    expect(segundo).toBeUndefined();

    const aberto = await atendimentoAbertoDoContato(banco, contatoA);
    expect(aberto?.operadorId).toBe(operador.id);
  });

  it('exige motivo escrito', async () => {
    await expect(
      assumirAtendimento(banco, operador, { contatoId: contatoA, motivo: '' }),
    ).rejects.toThrow(/motivo/);
  });

  it('devolver solta a conversa, e devolver de novo não encontra nada', async () => {
    await assumirAtendimento(banco, operador, { contatoId: contatoA, motivo: 'atendendo' });
    expect(await devolverAtendimento(banco, operador, { contatoId: contatoA })).toBe(true);
    expect(await atendimentoAbertoDoContato(banco, contatoA)).toBeUndefined();
    expect(await devolverAtendimento(banco, operador, { contatoId: contatoA })).toBe(false);
  });

  it('devolvido, dá para assumir de novo', async () => {
    await assumirAtendimento(banco, operador, { contatoId: contatoA, motivo: 'primeira vez' });
    await devolverAtendimento(banco, operador, { contatoId: contatoA });
    const outra = await assumirAtendimento(banco, outroOperador, {
      contatoId: contatoA,
      motivo: 'segunda vez',
    });
    expect(outra).toBeDefined();
  });

  /**
   * **O prazo sem cron.** Não existe agendador no projeto, então a devolução
   * acontece na leitura — que é o caminho que o webhook percorre antes de
   * decidir se o agente fala. Um prazo que dependesse de cron seria um prazo
   * que nunca chega.
   */
  it('passadas 24 horas o agente volta sozinho, sem ninguém disparar nada', async () => {
    const assumidoEm = new Date('2026-10-14T08:00:00Z');
    await assumirAtendimento(banco, operador, {
      contatoId: contatoA,
      accountId: contaA,
      motivo: 'atendendo',
      agora: assumidoEm,
    });

    const quaseNoPrazo = new Date(
      assumidoEm.getTime() + (PRAZO_DO_ATENDIMENTO_EM_HORAS - 1) * 3_600_000,
    );
    expect(await atendimentoAbertoDoContato(banco, contatoA, quaseNoPrazo)).toBeDefined();

    const depoisDoPrazo = new Date(
      assumidoEm.getTime() + (PRAZO_DO_ATENDIMENTO_EM_HORAS + 1) * 3_600_000,
    );
    expect(await atendimentoAbertoDoContato(banco, contatoA, depoisDoPrazo)).toBeUndefined();

    const [registro] = await conexao`
      select actor_id, actor_papel, target, metadata from audit_log
      where action = 'atendimento.devolvido_por_prazo'`;
    expect(registro?.['target']).toBe(`contato:${contatoA}`);
    // Devolução pelo prazo não tem autor: foi o relógio, não uma pessoa.
    expect(registro?.['actor_id']).toBeNull();
    expect(registro?.['actor_papel']).toBeNull();
  });

  it('a devolução pelo prazo acontece uma vez, não a cada leitura', async () => {
    const assumidoEm = new Date('2026-10-14T08:00:00Z');
    await assumirAtendimento(banco, operador, {
      contatoId: contatoA,
      motivo: 'atendendo',
      agora: assumidoEm,
    });
    const depois = new Date(assumidoEm.getTime() + 48 * 3_600_000);

    await atendimentoAbertoDoContato(banco, contatoA, depois);
    await atendimentoAbertoDoContato(banco, contatoA, depois);
    await atendimentoAbertoDoContato(banco, contatoA, depois);

    const trilha = await conexao`
      select count(*)::int as n from audit_log where action = 'atendimento.devolvido_por_prazo'`;
    expect(trilha[0]?.['n']).toBe(1);
  });

  /**
   * **A lista que a `/` do gestor mostra.** Até ela existir, o atendimento só
   * aparecia entrando na conta daquele cliente — e quem não soubesse em qual
   * conta procurar não tinha como descobrir que alguém assumiu e esqueceu. O
   * agente fica calado enquanto isso: o cliente fica sem a máquina e sem a
   * pessoa.
   */
  it('a lista de abertos traz quem assumiu, o motivo e o prazo', async () => {
    await assumirAtendimento(banco, operador, {
      contatoId: contatoA,
      accountId: contaA,
      motivo: 'cliente travado na conexão',
    });

    const abertos = await atendimentosAbertos(banco, operador);
    expect(abertos).toHaveLength(1);
    expect(abertos[0]).toMatchObject({
      contatoId: contatoA,
      accountId: contaA,
      operadorId: operador.id,
      operador: 'Ana',
      motivo: 'cliente travado na conexão',
    });
  });

  it('devolvido sai da lista', async () => {
    await assumirAtendimento(banco, operador, { contatoId: contatoA, motivo: 'atendendo' });
    await devolverAtendimento(banco, operador, { contatoId: contatoA });
    expect(await atendimentosAbertos(banco, operador)).toHaveLength(0);
  });

  /**
   * O vencido não aparece porque o agente **já voltou** a responder: quem
   * devolve de fato é a leitura por contato, no caminho do webhook. Listá-lo
   * aqui mostraria um problema que não existe mais, e mandaria alguém devolver
   * o que já foi devolvido.
   */
  it('o vencido não aparece, porque o agente já voltou', async () => {
    const ontem = new Date(Date.now() - 30 * 3_600_000);
    await assumirAtendimento(banco, operador, {
      contatoId: contatoA,
      motivo: 'esqueci de devolver',
      agora: ontem,
    });
    expect(await atendimentosAbertos(banco, operador)).toHaveLength(0);
  });

  it('atendimento de um contato não cala a conversa de outro', async () => {
    await assumirAtendimento(banco, operador, { contatoId: contatoA, motivo: 'atendendo' });
    expect(await atendimentoAbertoDoContato(banco, contatoSemConta)).toBeUndefined();
  });
});

describe('a trilha é só de escrita', () => {
  it('ninguém reescreve nem apaga audit_log', async () => {
    await abrirExcecao(banco, { chave: 'a', tipo: 'anotacao', resumo: 'A', accountId: contaA });

    for (const contexto of [
      { papel: 'operador' as const, userId: operador.id },
      { papel: 'sistema' as const, motivo: 'tentando' },
    ]) {
      for (const tentativa of [
        (tx: Parameters<Parameters<Banco['transaction']>[0]>[0]) =>
          tx.update(auditLog).set({ action: 'sessao.iniciada' }),
        (tx: Parameters<Parameters<Banco['transaction']>[0]>[0]) => tx.delete(auditLog),
      ]) {
        const erro = await recusaDoBanco(comContexto(banco, contexto, async (tx) => tentativa(tx)));
        expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
      }
    }
  });

  /** Se a auditoria falhar, a escrita volta atrás — o par é atômico. */
  it('auditoria que falha derruba a escrita junto', async () => {
    await conexao`alter table audit_log add constraint auditoria_quebrada check (false) not valid`;
    await conexao`alter table audit_log validate constraint auditoria_quebrada`.catch(() => {});

    await expect(
      abrirExcecao(banco, {
        chave: 'nao-deve-existir',
        tipo: 'anotacao',
        resumo: 'A',
        accountId: contaA,
      }),
    ).rejects.toThrow();

    const linhas =
      await conexao`select count(*)::int as n from excecoes where chave = 'nao-deve-existir'`;
    expect(linhas[0]?.['n']).toBe(0);

    await conexao`alter table audit_log drop constraint auditoria_quebrada`;
  });
});

/**
 * O histórico de exceções de uma conta — a aba de solicitações do painel.
 *
 * A fila responde "o que eu atendo agora"; isto responde "o que já aconteceu
 * com este cliente". As provocações atacam as três diferenças: as fechadas
 * entrarem, a ordem inverter, e o recorte por conta não vazar.
 */
describe('o histórico de exceções de uma conta', () => {
  async function abrir(chave: string, resumo: string, accountId: string): Promise<{ id: string }> {
    return abrirExcecao(banco, { chave, tipo: 'pedido_de_ajuda', resumo, accountId });
  }

  it('traz as fechadas junto com as abertas, com a devolutiva e quem respondeu', async () => {
    const aberta = await abrir('viva', 'ainda esperando', contaA);
    const fechada = await abrir('morta', 'já resolvido', contaA);
    await fecharExcecao(banco, operador, {
      excecaoId: fechada.id,
      como: 'resolvida',
      devolutiva: 'liguei e reconectei a conta',
    });

    const historico = await historicoDeExcecoes(banco, operador, { accountId: contaA });

    expect(historico).toHaveLength(2);
    const porId = new Map(historico.map((e) => [e.id, e]));
    expect(porId.get(aberta.id)).toMatchObject({ estado: 'aberta', devolutiva: null });
    expect(porId.get(fechada.id)).toMatchObject({
      estado: 'resolvida',
      devolutiva: 'liguei e reconectei a conta',
      resolvidaPor: operador.id,
      // O nome, e não só o id: a tela diz "respondido por Ana", não por um uuid.
      fechadaPorNome: 'Ana',
    });
    expect(porId.get(fechada.id)?.resolvidaEm).toBeInstanceOf(Date);
  });

  /**
   * A ordem é o oposto da fila, e de propósito: num histórico o que interessa
   * primeiro é o que acabou de acontecer. Na fila é o contrário — quem espera
   * há mais tempo está mais perto de furar a promessa.
   */
  it('vem da mais recente para a mais antiga, ao contrário da fila', async () => {
    const velha = await abrir('velha', 'de cinco horas atrás', contaA);
    await conexao`update excecoes set aberta_em = now() - interval '5 hours' where id = ${velha.id}`;
    const nova = await abrir('nova', 'de agora', contaA);

    const historico = await historicoDeExcecoes(banco, operador, { accountId: contaA });
    expect(historico.map((e) => e.id)).toEqual([nova.id, velha.id]);

    // E a fila continua na ordem dela.
    const fila = await filaDeExcecoes(banco, operador);
    expect(fila.map((i) => i.id)).toEqual([velha.id, nova.id]);
  });

  it('não traz a exceção de outra conta', async () => {
    await abrir('da-a', 'da Padaria', contaA);
    await abrir('da-b', 'da Clínica', contaB);

    const historico = await historicoDeExcecoes(banco, operador, { accountId: contaA });
    expect(historico.map((e) => e.resumo)).toEqual(['da Padaria']);
  });

  it('a leitura entra na trilha, nomeando a conta e quantas estavam abertas', async () => {
    await abrir('viva', 'ainda esperando', contaA);
    const fechada = await abrir('morta', 'resolvido', contaA);
    await fecharExcecao(banco, operador, {
      excecaoId: fechada.id,
      como: 'dispensada',
      devolutiva: 'não era nada',
    });

    await historicoDeExcecoes(banco, operador, { accountId: contaA });

    const [registro] = await conexao`
      select account_id, target, actor_id, metadata from audit_log
      where action = 'operador.leu_excecoes_da_conta'`;
    expect(registro?.['account_id']).toBe(contaA);
    expect(registro?.['target']).toBe(`account:${contaA}`);
    expect(registro?.['actor_id']).toBe(operador.id);
    expect(registro?.['metadata']).toMatchObject({ quantidade: 2, abertas: 1 });
  });

  /**
   * O `check excecao_fechada_tem_quando` só exige `resolvida_por` depois de
   * fechada, então **toda exceção aberta tem a coluna nula**. Com junção
   * interna em `users`, o histórico perderia justamente as abertas — as que o
   * cliente ainda está esperando.
   *
   * (A outra leitura do `leftJoin`, "operador excluído do `users`", não existe:
   * a chave estrangeira de `resolvida_por` é `no action`, então o banco recusa
   * apagar quem fechou alguma coisa. Tentar simular isso foi o que encontrou o
   * quarto `check` da tabela.)
   */
  it('a aberta aparece mesmo sem ninguém em quem fechou', async () => {
    const aberta = await abrir('viva', 'ainda esperando', contaA);

    const historico = await historicoDeExcecoes(banco, operador, { accountId: contaA });
    expect(historico.map((e) => e.id)).toEqual([aberta.id]);
    expect(historico[0]).toMatchObject({
      estado: 'aberta',
      resolvidaPor: null,
      fechadaPorNome: null,
      resolvidaEm: null,
    });
  });

  it('o limite corta, e o que sobra são as mais recentes', async () => {
    const velha = await abrir('v', 'velha', contaA);
    await conexao`update excecoes set aberta_em = now() - interval '5 hours' where id = ${velha.id}`;
    const nova = await abrir('n', 'nova', contaA);

    const historico = await historicoDeExcecoes(banco, operador, {
      accountId: contaA,
      limite: 1,
    });
    expect(historico.map((e) => e.id)).toEqual([nova.id]);
  });

  /**
   * O contador existe separado da lista pelo mesmo motivo de
   * `contarExcecoesAbertas` global: um número não nomeia ninguém, e a visão
   * geral da conta o desenha em toda abertura.
   */
  it('contar as abertas de uma conta não deixa rastro, e não conta as da outra', async () => {
    await abrir('a1', 'uma', contaA);
    const fechada = await abrir('a2', 'outra', contaA);
    await fecharExcecao(banco, operador, {
      excecaoId: fechada.id,
      como: 'resolvida',
      devolutiva: 'feito',
    });
    await abrir('b1', 'da outra conta', contaB);
    await conexao`delete from audit_log`;

    expect(await contarExcecoesAbertas(banco, operador, { accountId: contaA })).toBe(1);
    expect(await contarExcecoesAbertas(banco, operador, { accountId: contaB })).toBe(1);
    // Sem recorte continua contando a carteira inteira.
    expect(await contarExcecoesAbertas(banco, operador)).toBe(2);

    const [contagem] = await conexao`select count(*)::int as n from audit_log`;
    expect(contagem?.['n']).toBe(0);
  });

  it('o cliente não lê o histórico da própria conta por aqui', async () => {
    await abrir('a1', 'uma', contaA);
    const erro = await recusaDoBanco(
      comContexto(banco, comoClienteA, async (tx) => tx.select().from(excecoes)),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});
