/**
 * O webhook, ponta a ponta: assinatura, idempotência, identidade e resposta.
 *
 * Contra Postgres real, pelo mesmo motivo de `packages/db`: o que esta fatia
 * promete é que dois números não se enxergam, e isso é imposto pelo motor do
 * banco. Mock provaria que o código chama o que achamos que chama.
 *
 * A Meta é dublê — a única parte que não vale a pena ter de verdade, porque
 * o protocolo dela já está preso nos testes de `packages/whatsapp`.
 */
import { createHmac } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '@marketize/db';
import EmbeddedPostgres from 'embedded-postgres';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { criarWebhook } from '../src/webhook';
import { registrarMensagemEm } from '../src/registro-de-mensagens';

const APP_SECRET = 'segredo-do-app';
const VERIFY_TOKEN = 'token-de-verificacao';
const MIGRATIONS = join(import.meta.dirname, '..', '..', '..', 'packages', 'db', 'migrations');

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
/** Os ids marcados como lidos — o tique azul mais o "digitando…". */
let lidas: string[];
let manipular: (requisicao: Request) => Promise<Response>;

function buscarDublê(): typeof fetch {
  return (async (_url: string, opcoes: RequestInit) => {
    const corpo = JSON.parse(opcoes.body as string) as {
      to: string;
      status?: string;
      message_id?: string;
      text: { body: string };
    };
    if (corpo.status === 'read') {
      lidas.push(corpo.message_id ?? '');
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
    enviadas.push({ para: corpo.to, texto: corpo.text.body });
    return new Response(JSON.stringify({ messages: [{ id: idDoEnvio() }] }), {
      status: 200,
    });
  }) as unknown as typeof fetch;
}

function entrega(mensagem: Record<string, unknown>, contato?: Record<string, unknown>): string {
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
              contacts: contato === undefined ? [] : [contato],
              messages: [mensagem],
            },
          },
        ],
      },
    ],
  });
}

function textoDe(de: string, corpo: string, id = `wamid.${String(Math.random())}`) {
  return { from: de, id, timestamp: '1759400000', type: 'text', text: { body: corpo } };
}

function post(corpo: string, segredo = APP_SECRET): Request {
  return new Request('https://worker.semarketize.com/whatsapp', {
    method: 'POST',
    headers: {
      'x-hub-signature-256': `sha256=${createHmac('sha256', segredo).update(corpo).digest('hex')}`,
    },
    body: corpo,
  });
}

beforeAll(async () => {
  const externo = process.env['DATABASE_URL_TEST'];
  let url: string;

  if (externo !== undefined && externo.trim() !== '') {
    url = externo;
  } else {
    diretorio = mkdtempSync(join(tmpdir(), 'marketize-worker-'));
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
    await pg.createDatabase('marketize_worker');
    url = `postgresql://postgres:postgres@localhost:${String(porta)}/marketize_worker`;
  }

  conexao = criarConexao(url);
  banco = criarBanco(conexao);

  for (const nome of readdirSync(MIGRATIONS)
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    await conexao.unsafe(readFileSync(join(MIGRATIONS, nome), 'utf8'));
  }

  manipular = criarWebhook({
    banco,
    registrarMensagem: registrarMensagemEm(banco),
    configuracao: {
      appSecret: APP_SECRET,
      verifyToken: VERIFY_TOKEN,
      urlDoPortal: 'https://app.semarketize.com',
      envio: {
        phoneNumberId: '1',
        token: 't',
        versao: 'v23.0',
        buscar: buscarDublê(),
      },
    },
  });
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await pg?.stop();
  if (diretorio !== undefined) rmSync(diretorio, { recursive: true, force: true });
});

beforeEach(async () => {
  enviadas = [];
  enviosFeitos = 0;
  lidas = [];
  await conexao`delete from whatsapp_mensagens`;
  await conexao`delete from links_magicos`;
  await conexao`delete from contatos`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from users`;
  await conexao`delete from accounts`;
});

describe('verificação do webhook', () => {
  it('devolve o desafio quando o token confere', async () => {
    const resposta = await manipular(
      new Request(
        `https://w/whatsapp?hub.mode=subscribe&hub.verify_token=${VERIFY_TOKEN}&hub.challenge=4242`,
      ),
    );

    expect(resposta.status).toBe(200);
    expect(await resposta.text()).toBe('4242');
  });

  it('recusa token errado', async () => {
    const resposta = await manipular(
      new Request('https://w/whatsapp?hub.mode=subscribe&hub.verify_token=chutado&hub.challenge=1'),
    );

    expect(resposta.status).toBe(403);
  });
});

describe('assinatura', () => {
  it('recusa payload assinado com outro segredo, e não responde nada no WhatsApp', async () => {
    const corpo = entrega(textoDe('5531999998888', 'oi'));

    const resposta = await manipular(post(corpo, 'segredo-de-outro-app'));

    expect(resposta.status).toBe(403);
    expect(enviadas).toHaveLength(0);
  });

  it('recusa quando não há assinatura nenhuma', async () => {
    const resposta = await manipular(
      new Request('https://w/whatsapp', { method: 'POST', body: entrega(textoDe('553199', 'oi')) }),
    );

    expect(resposta.status).toBe(403);
  });

  it('payload que não é JSON devolve 200 — reentregar não melhora', async () => {
    const resposta = await manipular(post('isto não é json'));

    expect(resposta.status).toBe(200);
    expect(enviadas).toHaveLength(0);
  });
});

describe('recibo de leitura', () => {
  it('marca a mensagem como lida antes de responder', async () => {
    const corpo = entrega(textoDe('5531999998888', 'oi', 'wamid.DAPESSOA'));

    await manipular(post(corpo));

    // O id da mensagem que chegou, não o da resposta: é a mensagem da pessoa
    // que ganha o tique azul.
    expect(lidas).toEqual(['wamid.DAPESSOA']);
    expect(enviadas).toHaveLength(1);
  });

  it('reentrega da Meta não repinta o tique de quem já foi atendido', async () => {
    const corpo = entrega(textoDe('5531999998888', 'oi', 'wamid.REPETIDA'));

    await manipular(post(corpo));
    await manipular(post(corpo));

    expect(lidas).toEqual(['wamid.REPETIDA']);
  });
});

describe('primeiro contato', () => {
  it('cria o contato a partir do número e responde a apresentação', async () => {
    const corpo = entrega(textoDe('5531999998888', 'oi'), {
      wa_id: '5531999998888',
      profile: { name: 'Marcos Souza' },
    });

    const resposta = await manipular(post(corpo));

    expect(resposta.status).toBe(200);
    expect(enviadas).toHaveLength(1);
    expect(enviadas[0]?.para).toBe('+5531999998888');
    expect(enviadas[0]?.texto).toContain('de graça');

    // Contato, não usuário: quem só mandou "oi" não tem nome, e-mail nem
    // documento, e `users` existe para quem tem os três (ADR-0014).
    const [contato] = await conexao<
      { telefone: string; nome_do_perfil: string | null; user_id: string | null }[]
    >`select telefone, nome_do_perfil, user_id from contatos`;

    expect(contato).toMatchObject({
      telefone: '+5531999998888',
      nome_do_perfil: 'Marcos Souza',
      user_id: null,
    });

    const usuarios = await conexao<{ contagem: number }[]>`
      select count(*)::int as contagem from users
    `;
    expect(usuarios[0]?.contagem).toBe(0);
  });

  it('o número é guardado em E.164, com o + que a Meta não manda', async () => {
    await manipular(post(entrega(textoDe('5531999998888', 'oi'))));

    const [contato] = await conexao<{ telefone: string }[]>`select telefone from contatos`;
    expect(contato?.telefone).toBe('+5531999998888');
  });
});

describe('idempotência', () => {
  it('a mesma mensagem reentregue não responde duas vezes', async () => {
    // O caso real: a Meta reentrega quando não recebe 200 a tempo. Sem isto,
    // uma lentidão nossa viraria duas respostas — e um dia, duas campanhas.
    const corpo = entrega(textoDe('5531999998888', 'oi', 'wamid.MESMA'));

    await manipular(post(corpo));
    await manipular(post(corpo));

    expect(enviadas).toHaveLength(1);
  });

  it('e não cria dois contatos', async () => {
    const corpo = entrega(textoDe('5531999998888', 'oi', 'wamid.MESMA'));

    await manipular(post(corpo));
    await manipular(post(corpo));

    const linhas = await conexao<
      { contagem: number }[]
    >`select count(*)::int as contagem from contatos`;
    expect(linhas[0]?.contagem).toBe(1);
  });
});

describe('o portão do cadastro', () => {
  it('pedir campanha sem cadastro gera link, e o link vai sozinho na segunda mensagem', async () => {
    await manipular(post(entrega(textoDe('5531999998888', 'oi'))));
    enviadas = [];

    await manipular(post(entrega(textoDe('5531999998888', 'quero subir uma campanha'))));

    expect(enviadas).toHaveLength(2);
    // A segunda mensagem é só o link: tocar e segurar copia a mensagem
    // inteira, e link no meio de uma frase não dá para isolar.
    expect(enviadas[1]?.texto).toMatch(
      /^https:\/\/app\.semarketize\.com\/cadastro\/[A-Za-z0-9_-]{43}$/,
    );
    expect(enviadas[1]?.texto).not.toContain(' ');
  });

  it('o banco guarda o resumo do código, não o código que foi para a conversa', async () => {
    await manipular(post(entrega(textoDe('5531999998888', 'oi'))));
    await manipular(post(entrega(textoDe('5531999998888', 'quero anunciar'))));

    const codigo = enviadas[enviadas.length - 1]?.texto.split('/').pop() ?? '';
    const linhas = await conexao`select * from links_magicos`;

    expect(codigo).toHaveLength(43);
    expect(JSON.stringify(linhas)).not.toContain(codigo);
  });

  it('só conversar não gera link nenhum', async () => {
    await manipular(post(entrega(textoDe('5531999998888', 'oi'))));
    await manipular(post(entrega(textoDe('5531999998888', 'vocês atendem em Belo Horizonte?'))));

    const linhas = await conexao<{ contagem: number }[]>`
      select count(*)::int as contagem from links_magicos
    `;
    expect(linhas[0]?.contagem).toBe(0);
  });
});

describe('dois números não se misturam', () => {
  it('cada um vira um contato, e cada resposta vai para quem falou', async () => {
    await manipular(
      post(
        entrega(textoDe('5531999998888', 'oi'), {
          wa_id: '5531999998888',
          profile: { name: 'Marcos' },
        }),
      ),
    );
    await manipular(
      post(
        entrega(textoDe('5511888887777', 'oi'), {
          wa_id: '5511888887777',
          profile: { name: 'Ana' },
        }),
      ),
    );

    const contatos = await conexao<{ telefone: string; nome_do_perfil: string }[]>`
      select telefone, nome_do_perfil from contatos order by telefone
    `;

    expect(contatos).toEqual([
      { telefone: '+5511888887777', nome_do_perfil: 'Ana' },
      { telefone: '+5531999998888', nome_do_perfil: 'Marcos' },
    ]);
    expect(enviadas.map((e) => e.para)).toEqual(['+5531999998888', '+5511888887777']);
  });

  it('o link de um não serve para o outro — cada código é de um contato só', async () => {
    await manipular(post(entrega(textoDe('5531999998888', 'quero anunciar'))));
    await manipular(post(entrega(textoDe('5511888887777', 'quero anunciar'))));

    const links = await conexao<{ contato_id: string }[]>`select contato_id from links_magicos`;
    expect(new Set(links.map((l) => l.contato_id)).size).toBe(2);
  });
});

describe('conta suspensa', () => {
  it('não recebe nem convite nem conversa, só o aviso', async () => {
    await manipular(post(entrega(textoDe('5531999998888', 'oi'))));

    // Vira cliente cadastrado e bloqueado. O bloqueio mora em `users` porque
    // só existe para quem se cadastrou — não se suspende quem só mandou "oi".
    const [contato] = await conexao<{ id: string }[]>`select id from contatos`;
    const [usuario] = await conexao<{ id: string }[]>`
      insert into users (papel, nome, email, cpf_cnpj, bloqueado_em)
      values ('cliente', 'Marcos Souza', 'marcos@padaria.com.br', '12345678901', now())
      returning id
    `;
    await conexao`
      update contatos set user_id = ${usuario?.id ?? ''} where id = ${contato?.id ?? ''}
    `;
    enviadas = [];

    await manipular(post(entrega(textoDe('5531999998888', 'quero subir uma campanha'))));

    expect(enviadas).toHaveLength(1);
    expect(enviadas[0]?.texto).toContain('suspensa');
  });
});

describe('método não suportado', () => {
  it('DELETE não é webhook', async () => {
    const resposta = await manipular(new Request('https://w/whatsapp', { method: 'DELETE' }));
    expect(resposta.status).toBe(405);
  });
});
