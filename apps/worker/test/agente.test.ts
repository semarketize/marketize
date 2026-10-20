/**
 * O agente no webhook, ponta a ponta — `docs/AI-SPEC-agente.md` §4.
 *
 * O modelo é falso: o que se prova aqui é o **código em volta dele**. O
 * modelo propõe; o código decide quem recebe link, o que vira briefing e
 * quando o Estrategista escreve. Cada `describe` abaixo é uma dessas decisões,
 * e o modelo falso é usado para propor a coisa errada de propósito — intenção
 * de agir vinda de quem não se cadastrou, briefing de quem tem dois negócios.
 */
import { createHmac } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import EmbeddedPostgres from 'embedded-postgres';
import { criarBanco, criarConexao, type Banco, type Conexao } from '@marketize/db';
import { CONSUMO_DE_TESTE, modeloFalso, type ModeloFalso } from '@marketize/agents/teste';
import { MENSAGENS_POR_HORA, criarWebhook } from '../src/webhook';
import { registrarMensagemEm } from '../src/registro-de-mensagens';
import { NAO_OUVE_AUDIO } from '../src/conversa';

const APP_SECRET = 'segredo-do-app';
const MIGRATIONS = join(import.meta.dirname, '..', '..', '..', 'packages', 'db', 'migrations');

const TELEFONE = '5531999990000';
const CONTA = '11111111-1111-4111-8111-111111111111';
const OUTRA_CONTA = '22222222-2222-4222-8222-222222222222';
const USUARIO = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

let pg: EmbeddedPostgres | undefined;
let diretorio: string | undefined;
let conexao: Conexao;
let banco: Banco;
let enviadas: { para: string; texto: string }[];

/*
  O id de cada envio, com contador próprio — **não** derivado de
  `enviadas.length`. Vários testes zeram `enviadas` no meio para simplificar a
  asserção seguinte, e aí o comprimento volta a 1 e o id se repete. O
  `mensagem_id` é único no banco desde 20/10/2026, como o da Meta de verdade, e
  id repetido estoura o registro da fala.
*/
let enviosFeitos = 0;
const idDoEnvio = () => {
  enviosFeitos += 1;
  return `wamid.${String(enviosFeitos)}`;
};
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

const BRIEFING_COMPLETO = {
  nomeDoNegocio: 'Padaria Souza',
  segmento: 'padaria',
  ondeFica: 'Savassi, BH',
  raio: '3 km',
  publico: 'gente do bairro',
  oQueMaisVende: 'pão na chapa',
  objetivo: 'encher a tarde',
  verbaMensal: 1200,
};

function resposta(texto: string, intencao = 'conversa', briefing: object = SEM_BRIEFING) {
  return {
    tipo: 'ok' as const,
    saida: { resposta: texto, intencao, briefing },
    consumo: CONSUMO_DE_TESTE,
  };
}

function buscarDublê(): typeof fetch {
  return (async (_url: string, opcoes: RequestInit) => {
    const corpo = JSON.parse(opcoes.body as string) as { to: string; text: { body: string } };
    enviadas.push({ para: corpo.to, texto: corpo.text.body });
    return new Response(JSON.stringify({ messages: [{ id: idDoEnvio() }] }), {
      status: 200,
    });
  }) as unknown as typeof fetch;
}

function post(mensagem: Record<string, unknown>): Request {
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
              messages: [mensagem],
            },
          },
        ],
      },
    ],
  });
  return new Request('https://worker.semarketize.com/whatsapp', {
    method: 'POST',
    headers: {
      'x-hub-signature-256': `sha256=${createHmac('sha256', APP_SECRET).update(corpo).digest('hex')}`,
    },
    body: corpo,
  });
}

const texto = (corpo: string) => ({
  from: TELEFONE,
  id: `wamid.${String(Math.random())}`,
  timestamp: '1759400000',
  type: 'text',
  text: { body: corpo },
});

function webhook(comModelo = true) {
  return criarWebhook({
    banco,
    registrarMensagem: registrarMensagemEm(banco),
    modelo: comModelo ? modelo : undefined,
    configuracao: {
      appSecret: APP_SECRET,
      verifyToken: 'v',
      urlDoPortal: 'https://app.semarketize.com',
      envio: { phoneNumberId: '1', token: 't', versao: 'v23.0', buscar: buscarDublê() },
    },
  });
}

async function tornarCliente(contas: string[] = [CONTA]) {
  await conexao`insert into users (id, papel, nome, email, cpf_cnpj) values (${USUARIO}, 'cliente', 'Marcos Souza', 'm@souza.com.br', '12345678901')`;
  for (const [indice, conta] of contas.entries()) {
    await conexao`insert into accounts (id, nome) values (${conta}, ${indice === 0 ? 'Padaria Souza' : 'Souza Bolos'})`;
    await conexao`insert into usuarios_contas (user_id, account_id) values (${USUARIO}, ${conta})`;
  }
  await conexao`insert into contatos (telefone, user_id) values (${`+${TELEFONE}`}, ${USUARIO})`;
}

beforeAll(async () => {
  diretorio = mkdtempSync(join(tmpdir(), 'marketize-agente-'));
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
  await pg.createDatabase('marketize_agente');

  conexao = criarConexao(
    `postgresql://postgres:postgres@localhost:${String(porta)}/marketize_agente`,
  );
  banco = criarBanco(conexao);

  for (const nome of readdirSync(MIGRATIONS)
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    await conexao.unsafe(readFileSync(join(MIGRATIONS, nome), 'utf8'));
  }
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await pg?.stop();
  if (diretorio !== undefined) rmSync(diretorio, { recursive: true, force: true });
});

beforeEach(async () => {
  enviadas = [];
  enviosFeitos = 0;
  modelo = modeloFalso();
  await conexao`delete from whatsapp_mensagens`;
  await conexao`delete from links_magicos`;
  await conexao`delete from contatos`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from users`;
  await conexao`delete from accounts`;
});

describe('a conversa com o modelo', () => {
  it('responde com o texto do modelo e guarda o histórico com o consumo', async () => {
    modelo.responder(resposta('Oi, Marcos! Eu sou o agente da Marketize.'));

    await webhook()(post(texto('oi')));

    expect(enviadas).toEqual([
      { para: `+${TELEFONE}`, texto: 'Oi, Marcos! Eu sou o agente da Marketize.' },
    ]);
    const falas =
      await conexao`select papel, texto, modelo from conversa_mensagens order by criado_em`;
    expect(falas.map((f) => [f['papel'], f['modelo']])).toEqual([
      ['pessoa', null],
      ['agente', 'modelo-de-teste'],
    ]);
  });

  it('a segunda mensagem chega ao modelo com a primeira no histórico', async () => {
    modelo.responder(resposta('Oi!'));
    modelo.responder(resposta('Que bom!'));
    const manipular = webhook();

    await manipular(post(texto('oi')));
    await manipular(post(texto('tenho uma padaria')));

    expect(modelo.pedidos[1]?.falas).toEqual([
      { papel: 'pessoa', texto: 'oi' },
      { papel: 'agente', texto: 'Oi!' },
      { papel: 'pessoa', texto: 'tenho uma padaria' },
    ]);
    // E o número novo foi apresentado como tal, com o nome do perfil.
    expect(modelo.pedidos[0]?.sistemaVariavel).toContain('número novo');
    expect(modelo.pedidos[0]?.sistemaVariavel).toContain('Marcos');
  });

  it('o modelo falhando, a pessoa recebe a resposta fixa — nunca silêncio', async () => {
    modelo.responder({ tipo: 'falhou', motivo: 'recusa', consumo: CONSUMO_DE_TESTE });

    await webhook()(post(texto('oi')));

    expect(enviadas).toHaveLength(1);
    expect(enviadas[0]?.texto).toContain('Marketize');
  });

  it('sem modelo configurado, as frases fixas respondem e o histórico é guardado', async () => {
    await webhook(false)(post(texto('oi')));

    expect(enviadas).toHaveLength(1);
    const [{ total }] = (await conexao`select count(*)::int as total from conversa_mensagens`) as [
      { total: number },
    ];
    expect(total).toBe(2);
  });

  it('áudio não vai ao modelo, e a resposta pede para escrever', async () => {
    await tornarCliente();

    await webhook()(
      post({
        from: TELEFONE,
        id: 'wamid.audio',
        timestamp: '1759400000',
        type: 'audio',
        audio: { id: 'm1' },
      }),
    );

    expect(modelo.pedidos).toHaveLength(0);
    expect(enviadas[0]?.texto).toBe(
      `Marcos, ${NAO_OUVE_AUDIO.charAt(0).toLowerCase()}${NAO_OUVE_AUDIO.slice(1)}`,
    );
  });

  it('conta suspensa não chega ao modelo', async () => {
    await tornarCliente();
    await conexao`update users set bloqueado_em = now()`;

    await webhook()(post(texto('quero anunciar')));

    expect(modelo.pedidos).toHaveLength(0);
    expect(enviadas[0]?.texto).toContain('suspensa');
  });
});

describe('o portão do cadastro é do código, não do modelo', () => {
  it('quem não se cadastrou e quer agir recebe o link, sozinho na mensagem seguinte', async () => {
    modelo.responder(
      resposta('Para isso preciso do seu cadastro — o link vai logo abaixo.', 'quer_agir'),
    );

    await webhook()(post(texto('quero anunciar minha padaria')));

    expect(enviadas).toHaveLength(2);
    expect(enviadas[1]?.texto).toMatch(/^https:\/\/app\.semarketize\.com\/cadastro\/[\w-]+$/);
  });

  it('pedir plano sem cadastro também leva ao cadastro, e não ao Estrategista', async () => {
    modelo.responder(
      resposta('Preciso do seu cadastro.', 'pedir_plano', {
        ...SEM_BRIEFING,
        nome_do_negocio: 'Padaria Souza',
      }),
    );

    await webhook()(post(texto('me faz um plano')));

    expect(modelo.pedidos).toHaveLength(1);
    expect(enviadas[1]?.texto).toContain('/cadastro/');
    const [{ total }] =
      (await conexao`select count(*)::int as total from contextos_do_negocio`) as [
        { total: number },
      ];
    expect(total).toBe(0);
  });

  it('cliente que quer agir não recebe link de cadastro', async () => {
    await tornarCliente();
    modelo.responder(resposta('Vamos lá! Me conta onde fica a padaria?', 'quer_agir'));

    await webhook()(post(texto('quero anunciar')));

    expect(enviadas).toHaveLength(1);
  });
});

describe('o briefing pela conversa', () => {
  it('o que o cliente contou vira versão nova do briefing', async () => {
    await tornarCliente();
    modelo.responder(
      resposta('Anotado!', 'conversa', { ...SEM_BRIEFING, onde_fica: 'Savassi, BH' }),
    );

    await webhook()(post(texto('fico na Savassi')));

    const versoes = await conexao`select versao, dados, origem from contextos_do_negocio`;
    expect(versoes).toHaveLength(1);
    expect(versoes[0]).toMatchObject({
      versao: 1,
      origem: 'conversa',
      dados: { ondeFica: 'Savassi, BH' },
    });
  });

  it('mensagem sem nada novo não cria versão', async () => {
    await tornarCliente();
    modelo.responder(resposta('Bom dia!'));

    await webhook()(post(texto('bom dia')));

    expect(await conexao`select 1 from contextos_do_negocio`).toHaveLength(0);
  });

  it('o modelo recebe o briefing que já existe e o que falta', async () => {
    await tornarCliente();
    await conexao`insert into contextos_do_negocio (account_id, versao, dados, origem) values (${CONTA}, 1, ${JSON.stringify({ ...BRIEFING_COMPLETO, verbaMensal: null })}::jsonb, 'portal')`;
    modelo.responder(resposta('Quanto você pode investir?'));

    await webhook()(post(texto('oi')));

    const contexto = modelo.pedidos[0]?.sistemaVariavel ?? '';
    expect(contexto).toContain('- onde fica (bairro e cidade): Savassi, BH');
    expect(contexto).toContain('Falta no briefing: quanto pode investir por mês em anúncio.');
  });

  it('com dois negócios, o briefing não é gravado — o modelo não escolhe conta', async () => {
    await tornarCliente([CONTA, OUTRA_CONTA]);
    modelo.responder(resposta('Anotado!', 'conversa', { ...SEM_BRIEFING, onde_fica: 'Savassi' }));

    await webhook()(post(texto('fico na Savassi')));

    expect(await conexao`select 1 from contextos_do_negocio`).toHaveLength(0);
  });
});

describe('o Estrategista', () => {
  const PLANO = {
    tipo: 'ok' as const,
    saida: {
      resumo: 'Padaria de bairro com a tarde vazia.',
      secoes: [
        { titulo: 'Quem', corpo: 'O bairro.' },
        { titulo: 'O quê', corpo: 'Pão na chapa.' },
        { titulo: 'Primeiro mês', corpo: 'Aprender o horário.' },
      ],
    },
    consumo: CONSUMO_DE_TESTE,
  };

  async function comBriefingCompleto() {
    await tornarCliente();
    await conexao`insert into contextos_do_negocio (account_id, versao, dados, origem) values (${CONTA}, 1, ${JSON.stringify(BRIEFING_COMPLETO)}::jsonb, 'conversa')`;
  }

  it('briefing completo e pedido de plano: escreve, grava e manda o resumo com o link certo', async () => {
    await comBriefingCompleto();
    modelo.responder(
      resposta('Vou pedir ao Estrategista. Chega em alguns minutos.', 'pedir_plano'),
    );
    modelo.responder(PLANO);

    await webhook()(post(texto('pode fazer o plano')));

    expect(modelo.pedidos.map((p) => p.agente)).toEqual(['conversa', 'estrategista']);
    const [plano] = await conexao`select estado, resumo, modelo from planos_estrategicos`;
    expect(plano).toMatchObject({
      estado: 'pronto',
      resumo: PLANO.saida.resumo,
      modelo: 'modelo-de-teste',
    });

    expect(enviadas).toHaveLength(3);
    expect(enviadas[1]?.texto).toContain('*Padaria Souza*');
    expect(enviadas[1]?.texto).toContain(PLANO.saida.resumo);
    expect(enviadas[2]?.texto).toMatch(
      /^https:\/\/app\.semarketize\.com\/entrar\/[\w-]+\?para=\/plano\/estrategico$/,
    );
  });

  it('briefing incompleto: o pedido de plano não chama o Estrategista', async () => {
    await tornarCliente();
    modelo.responder(resposta('Antes, me conta onde fica a padaria?', 'pedir_plano'));

    await webhook()(post(texto('faz o plano')));

    expect(modelo.pedidos).toHaveLength(1);
    expect(await conexao`select 1 from planos_estrategicos`).toHaveLength(0);
  });

  it('plano já sendo escrito: o segundo pedido não abre outro', async () => {
    await comBriefingCompleto();
    const [{ id: contextoId }] = (await conexao`select id from contextos_do_negocio`) as [
      { id: string },
    ];
    await conexao`insert into planos_estrategicos (account_id, contexto_id) values (${CONTA}, ${contextoId})`;
    modelo.responder(resposta('Ele já está sendo escrito.', 'pedir_plano'));

    await webhook()(post(texto('e o plano?')));

    expect(modelo.pedidos).toHaveLength(1);
  });

  it('o Estrategista falhando, o plano fica como falhou e a pessoa é avisada', async () => {
    await comBriefingCompleto();
    modelo.responder(resposta('Vou pedir ao Estrategista.', 'pedir_plano'));
    modelo.responder({ tipo: 'falhou', motivo: 'erro', detalhe: '529' });

    await webhook()(post(texto('pode fazer o plano')));

    const [plano] = await conexao`select estado from planos_estrategicos`;
    expect(plano?.['estado']).toBe('falhou');
    expect(enviadas[1]?.texto).toContain('Me peça de novo');
  });
});

describe('o que nunca vai para o histórico, e o teto de custo', () => {
  it('o link é credencial: o histórico guarda que ele foi enviado, nunca o código', async () => {
    modelo.responder(resposta('O link do cadastro vai logo abaixo.', 'quer_agir'));

    await webhook()(post(texto('quero anunciar')));

    const codigo = enviadas[1]?.texto.split('/').pop() ?? '';
    expect(codigo).not.toBe('');
    const comCodigo =
      await conexao`select 1 from conversa_mensagens where texto like ${`%${codigo}%`}`;
    expect(comCodigo).toHaveLength(0);
    const marcador =
      await conexao`select texto from conversa_mensagens where texto like '[sistema:%'`;
    expect(marcador).toHaveLength(1);
  });

  it('acima do teto por hora, o número volta às frases fixas e o modelo não é chamado', async () => {
    await tornarCliente();
    const [{ id: contatoId }] = (await conexao`select id from contatos`) as [{ id: string }];
    for (let i = 0; i < MENSAGENS_POR_HORA; i += 1) {
      await conexao`insert into conversa_mensagens (contato_id, papel, texto) values (${contatoId}, 'pessoa', ${`msg ${String(i)}`})`;
    }

    await webhook()(post(texto('mais uma')));

    expect(modelo.pedidos).toHaveLength(0);
    expect(enviadas).toHaveLength(1);
  });

  it('mensagens antigas não contam para o teto', async () => {
    await tornarCliente();
    const [{ id: contatoId }] = (await conexao`select id from contatos`) as [{ id: string }];
    for (let i = 0; i < MENSAGENS_POR_HORA; i += 1) {
      await conexao`insert into conversa_mensagens (contato_id, papel, texto, criado_em) values (${contatoId}, 'pessoa', 'antiga', now() - interval '2 hours')`;
    }
    modelo.responder(resposta('Oi!'));

    await webhook()(post(texto('oi')));

    expect(modelo.pedidos).toHaveLength(1);
  });
});
