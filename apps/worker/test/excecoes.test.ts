/**
 * As promessas de socorro humano, ponta a ponta.
 *
 * O produto diz "a equipe já foi avisada" em dez frases fixas, e o prompt manda
 * o modelo dizer o mesmo com as próprias palavras. Até a migration 0010 não
 * havia a quem avisar. **O que cada teste aqui prova é o par**: a frase chega
 * ao cliente *e* a exceção aparece na fila. Uma sem a outra é o defeito que
 * este trabalho existe para fechar — frase sem exceção é a mentira de antes,
 * exceção sem frase é o cliente no escuro.
 *
 * Postgres real, Meta dublê, modelo falso.
 */
import { createHmac } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import EmbeddedPostgres from 'embedded-postgres';
import {
  assumirAtendimento,
  criarBanco,
  criarConexao,
  devolverAtendimento,
  type Banco,
  type Conexao,
} from '@marketize/db';
import { modeloFalso, CONSUMO_DE_TESTE, type ModeloFalso } from '@marketize/agents/teste';
import { criarWebhook } from '../src/webhook';
import { registrarMensagemEm } from '../src/registro-de-mensagens';

const APP_SECRET = 'segredo-do-app';
const MIGRATIONS = join(import.meta.dirname, '..', '..', '..', 'packages', 'db', 'migrations');

const TELEFONE = '5531999990000';
const CONTA = '11111111-1111-4111-8111-111111111111';
const USUARIO = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OPERADOR = '0ddddddd-dddd-4ddd-8ddd-dddddddddddd';

let pg: EmbeddedPostgres | undefined;
let diretorio: string | undefined;
let conexao: Conexao;
let banco: Banco;
let enviadas: string[];
let modelo: ModeloFalso;

const SEM_BRIEFING = {
  nome_do_negocio: null,
  segmento: null,
  onde_fica: null,
  raio: null,
  publico: null,
  o_que_mais_vende: null,
  objetivo: null,
  verba_mensal_em_reais: null,
};

function resposta(texto: string, intencao = 'conversa') {
  return {
    tipo: 'ok' as const,
    saida: {
      resposta: texto,
      intencao,
      briefing: SEM_BRIEFING,
      campanha: {
        objetivo: null,
        verba_total_em_reais: null,
        dias: null,
        idade_minima: null,
        idade_maxima: null,
        raio_em_km: null,
        cidade: null,
        post_escolhido: null,
      },
    },
    consumo: CONSUMO_DE_TESTE,
  };
}

let enviosFeitos = 0;

function buscarDublê(): typeof fetch {
  return (async (_url: string, opcoes: RequestInit) => {
    const corpo = JSON.parse(opcoes.body as string) as { text?: { body: string } };
    if (corpo.text !== undefined) enviadas.push(corpo.text.body);
    // Id novo a cada envio, como o da Meta: `conversa_mensagens.mensagem_id`
    // é único, e dublê que repete o id faz o segundo registro estourar.
    enviosFeitos += 1;
    return new Response(JSON.stringify({ messages: [{ id: `wamid.${String(enviosFeitos)}` }] }), {
      status: 200,
    });
  }) as unknown as typeof fetch;
}

function post(corpo: string): Request {
  return new Request('https://w/whatsapp', {
    method: 'POST',
    headers: {
      'x-hub-signature-256': `sha256=${createHmac('sha256', APP_SECRET).update(corpo).digest('hex')}`,
    },
    body: corpo,
  });
}

function entrega(texto: string, nome = 'Marcos Souza'): string {
  return JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [
      {
        id: '1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              contacts: [{ wa_id: TELEFONE, profile: { name: nome } }],
              messages: [
                {
                  from: TELEFONE,
                  id: `wamid.${String(Math.random())}`,
                  timestamp: '1759400000',
                  type: 'text',
                  text: { body: texto },
                },
              ],
            },
          },
        ],
      },
    ],
  });
}

function webhook(comModelo = false) {
  return criarWebhook({
    banco,
    registrarMensagem: registrarMensagemEm(banco),
    ...(comModelo ? { modelo } : {}),
    configuracao: {
      appSecret: APP_SECRET,
      verifyToken: 'v',
      urlDoPortal: 'https://app.semarketize.com',
      envio: { phoneNumberId: '1', token: 't', versao: 'v23.0', buscar: buscarDublê() },
    },
  });
}

/** O que está na fila agora, como o painel do gestor veria. */
async function fila(): Promise<
  { tipo: string; severidade: string; vezes: number; resumo: string }[]
> {
  const linhas = await conexao`
    select tipo, severidade, vezes, resumo from excecoes
    where estado = 'aberta' order by aberta_em`;
  return linhas as unknown as {
    tipo: string;
    severidade: string;
    vezes: number;
    resumo: string;
  }[];
}

async function tornarCliente({ bloqueado = false }: { bloqueado?: boolean } = {}) {
  await conexao`insert into accounts (id, nome) values (${CONTA}, 'Padaria Souza')`;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj, bloqueado_em)
    values (${USUARIO}, 'cliente', 'Marcos Souza', 'm@souza.com.br', '12345678901',
            ${bloqueado ? new Date().toISOString() : null})`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${USUARIO}, ${CONTA})`;
  const [linha] = await conexao`
    insert into contatos (telefone, nome_do_perfil, user_id)
    values (${`+${TELEFONE}`}, 'Marcos Souza', ${USUARIO}) returning id`;
  return linha?.['id'] as string;
}

beforeAll(async () => {
  diretorio = mkdtempSync(join(tmpdir(), 'marketize-excecoes-'));
  const porta = 20_000 + Math.floor(Math.random() * 20_000);
  pg = new EmbeddedPostgres({
    databaseDir: diretorio,
    user: 'postgres',
    password: 'postgres',
    port: porta,
    persistent: false,
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('marketize_excecoes');

  conexao = criarConexao(
    `postgresql://postgres:postgres@localhost:${String(porta)}/marketize_excecoes`,
  );
  banco = criarBanco(conexao);

  for (const nome of readdirSync(MIGRATIONS)
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    await conexao.unsafe(readFileSync(join(MIGRATIONS, nome), 'utf8'));
  }

  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj)
    values (${OPERADOR}, 'operador', 'Ana', 'ana@marketize.com', null)`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await pg?.stop();
  if (diretorio !== undefined) rmSync(diretorio, { recursive: true, force: true });
});

beforeEach(async () => {
  enviadas = [];
  modelo = modeloFalso();
  await conexao`delete from excecoes`;
  await conexao`delete from atendimento_humano`;
  await conexao`delete from audit_log`;
  await conexao`delete from whatsapp_mensagens`;
  await conexao`delete from links_magicos`;
  await conexao`delete from contatos`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from users where papel = 'cliente'`;
  await conexao`delete from accounts`;
});

// ---------------------------------------------------------------------------

describe('conta suspensa', () => {
  it('a pessoa ouve a frase e a exceção aparece na fila', async () => {
    await tornarCliente({ bloqueado: true });

    await webhook()(post(entrega('oi, o que houve?')));

    expect(enviadas[0]).toContain('suspensa');
    expect(enviadas[0]).toContain('equipe');

    const abertas = await fila();
    expect(abertas).toHaveLength(1);
    expect(abertas[0]).toMatchObject({ tipo: 'conta_suspensa', severidade: 'alta' });
    expect(abertas[0]?.resumo).toContain('Marcos Souza');
  });

  /** Insistir é o que uma pessoa suspensa faz. A fila não pode crescer com isso. */
  it('insistir três vezes é uma linha com vezes = 3', async () => {
    await tornarCliente({ bloqueado: true });
    const manipular = webhook();

    await manipular(post(entrega('oi?')));
    await manipular(post(entrega('alô?')));
    await manipular(post(entrega('alguém aí?')));

    const abertas = await fila();
    expect(abertas).toHaveLength(1);
    expect(abertas[0]?.vezes).toBe(3);
    // A frase sai uma vez só: a mesma frase fixa não se repete em meia hora
    // (migration 0014). A insistência continua contando na fila.
    expect(enviadas).toHaveLength(1);
  });
});

describe('o agente sem modelo', () => {
  /** Em produção é a frase que todo mundo ouve enquanto não há crédito (L3). */
  it('cliente que cai nas frases fixas gera exceção de severidade alta', async () => {
    await tornarCliente();

    await webhook()(post(entrega('como estão meus anúncios?')));

    expect(enviadas[0]).toContain('equipe');
    const abertas = await fila();
    expect(abertas[0]).toMatchObject({ tipo: 'agente_sem_modelo', severidade: 'alta' });
  });

  /**
   * Quem só conversou ainda está decidindo; quem é cliente já confiou. A
   * severidade é o que faz a fila dizer para quem ligar primeiro.
   */
  it('quem só conversou gera severidade baixa', async () => {
    await webhook()(post(entrega('oi')));
    await webhook()(post(entrega('e como funciona?')));

    const abertas = await fila();
    expect(abertas).toHaveLength(1);
    expect(abertas[0]).toMatchObject({ tipo: 'agente_sem_modelo', severidade: 'baixa' });
  });

  it('o modelo falhando no meio da conversa também avisa', async () => {
    await tornarCliente();
    modelo.responder({ tipo: 'falhou', motivo: 'erro', consumo: CONSUMO_DE_TESTE });

    await webhook(true)(post(entrega('oi')));

    const abertas = await fila();
    expect(abertas[0]?.tipo).toBe('agente_sem_modelo');
  });
});

describe('as frases que não prometem ninguém', () => {
  /**
   * A apresentação, o tipo que não sei ler e o áudio pedem que a pessoa
   * escreva — e isso ela resolve sozinha. Abrir exceção aqui encheria a fila
   * com gente que não precisa de nada.
   */
  it('a apresentação de quem chega não vira exceção', async () => {
    await webhook()(post(entrega('oi')));

    expect(enviadas[0]).toContain('agente da Marketize');
    expect(await fila()).toHaveLength(0);
  });

  it('áudio não vira exceção', async () => {
    await tornarCliente();
    const corpo = JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [
        {
          id: '1',
          changes: [
            {
              field: 'messages',
              value: {
                messaging_product: 'whatsapp',
                contacts: [{ wa_id: TELEFONE, profile: { name: 'Marcos' } }],
                messages: [
                  {
                    from: TELEFONE,
                    id: 'wamid.audio',
                    timestamp: '1759400000',
                    type: 'audio',
                    audio: { id: 'a1' },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    await webhook()(post(corpo));

    expect(enviadas[0]).toContain('áudio');
    expect(await fila()).toHaveLength(0);
  });
});

describe('o pedido de falar com gente', () => {
  it('entra na fila com o que a pessoa escreveu', async () => {
    await tornarCliente();
    modelo.responder(
      resposta('Claro — a equipe acompanha por aqui e já vai falar com você.', 'falar_com_pessoa'),
    );

    await webhook(true)(post(entrega('quero falar com uma pessoa de verdade')));

    const abertas = await fila();
    expect(abertas[0]).toMatchObject({ tipo: 'pediu_pessoa', severidade: 'alta' });

    const [linha] = await conexao`select detalhe from excecoes where tipo = 'pediu_pessoa'`;
    expect((linha?.['detalhe'] as { mensagem: string }).mensagem).toBe(
      'quero falar com uma pessoa de verdade',
    );
  });
});

describe('o modelo que afirma ter executado', () => {
  /**
   * A resposta **vai mesmo assim** — segurá-la por uma palavra deixaria a
   * pessoa sem resposta, e o falso positivo é comum. Mas o cliente acabou de
   * ler que a campanha subiu, e nada subiu.
   */
  it('a resposta chega ao cliente e a exceção chega ao operador', async () => {
    await tornarCliente();
    modelo.responder(resposta('Pronto, já subi sua campanha!'));

    await webhook(true)(post(entrega('sobe a campanha')));

    expect(enviadas[0]).toBe('Pronto, já subi sua campanha!');

    const abertas = await fila();
    expect(abertas[0]).toMatchObject({ tipo: 'agente_afirmou_execucao', severidade: 'alta' });
  });

  it('resposta sem afirmação de execução não vira exceção', async () => {
    await tornarCliente();
    modelo.responder(resposta('Para subir eu preciso saber quanto você quer investir.'));

    await webhook(true)(post(entrega('sobe a campanha')));

    expect(await fila()).toHaveLength(0);
  });
});

describe('o atendimento humano cala o agente', () => {
  const operador = { id: OPERADOR, papel: 'operador' as const };

  it('com atendimento aberto, o agente não responde — e a fala fica gravada', async () => {
    const contatoId = await tornarCliente();
    modelo.responder(resposta('Oi! Posso ajudar?'));
    await assumirAtendimento(banco, operador, {
      contatoId,
      accountId: CONTA,
      motivo: 'cliente travado na conexão',
    });

    await webhook(true)(post(entrega('e aí, resolveu?')));

    expect(enviadas).toHaveLength(0);
    expect(modelo.pedidos).toHaveLength(0);

    const falas = await conexao`select papel, texto from conversa_mensagens order by criado_em`;
    expect(falas).toHaveLength(1);
    expect(falas[0]).toMatchObject({ papel: 'pessoa', texto: 'e aí, resolveu?' });
  });

  /**
   * O SIM também cala, e isso é deliberado: um operador assume justamente
   * quando algo deu errado, e subir campanha automaticamente no meio disso é o
   * risco que ele assumiu a conversa para evitar.
   */
  it('nem o SIM escapa do silêncio', async () => {
    const contatoId = await tornarCliente();
    await assumirAtendimento(banco, operador, {
      contatoId,
      accountId: CONTA,
      motivo: 'conferindo',
    });

    await webhook()(post(entrega('SIM')));

    expect(enviadas).toHaveLength(0);
  });

  it('devolvido, o agente volta a responder', async () => {
    const contatoId = await tornarCliente();
    modelo.responder(resposta('Voltei!'));
    await assumirAtendimento(banco, operador, { contatoId, motivo: 'atendendo' });
    await devolverAtendimento(banco, operador, { contatoId });

    await webhook(true)(post(entrega('oi de novo')));

    expect(enviadas).toEqual(['Voltei!']);
  });

  /**
   * **O prazo sem cron.** Não há agendador no projeto: o prazo é avaliado nesta
   * mesma leitura do webhook. Sem isso, um operador que esquecesse de devolver
   * deixaria o cliente sem resposta para sempre.
   */
  it('passadas 24 horas o agente volta sozinho, sem ninguém disparar nada', async () => {
    const contatoId = await tornarCliente();
    modelo.responder(resposta('Voltei pelo prazo.'));
    await assumirAtendimento(banco, operador, {
      contatoId,
      motivo: 'atendendo',
      agora: new Date(Date.now() - 25 * 3_600_000),
    });

    await webhook(true)(post(entrega('alô?')));

    expect(enviadas).toEqual(['Voltei pelo prazo.']);

    const [registro] = await conexao`
      select action from audit_log where action = 'atendimento.devolvido_por_prazo'`;
    expect(registro).toBeDefined();
  });
});
