/**
 * A campanha pela conversa, ponta a ponta — ADR-0020, emenda.
 *
 * O modelo e a Meta são falsos: o que se prova é o código em volta deles. O
 * modelo propõe; as regras conferem; só o SIM a uma proposta pendente sobe; e
 * cada trava (interruptor, isenção, teto) para tudo antes da primeira escrita.
 */
import { createHmac } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import EmbeddedPostgres from 'embedded-postgres';
import { cifrar, criarGraph, RAIO_MINIMO_DA_CIDADE_KM } from '@marketize/ads';
import {
  criarBanco,
  criarConexao,
  definirControlesDaConta,
  escolherAtivosDaMeta,
  gravarBriefing,
  gravarConexaoMeta,
  marcarEventoProcessado,
  devolverPagamentoForaDoPrazo,
  lerCobrancaPorProvedor,
  marcarPaga,
  propostaPorId,
  registrarEvento,
  type Banco,
  type Conexao,
} from '@marketize/db';
import { provedorDeAndaime, type Andaime } from '@marketize/pagamento';
import { CONSUMO_DE_TESTE, modeloFalso, type ModeloFalso } from '@marketize/agents/teste';
import { criarWebhook } from '../src/webhook';
import { criarWebhookDePagamento } from '../src/asaas';
import { montarContexto, subirDepoisDoPagamento } from '../src/campanha';
import { registrarMensagemEm } from '../src/registro-de-mensagens';

const APP_SECRET = 'segredo-do-app';
const CHAVE = 'chave-dos-tokens-de-teste';
const MIGRATIONS = join(import.meta.dirname, '..', '..', '..', 'packages', 'db', 'migrations');

const TELEFONE = '5531999990000';
const CONTA = '11111111-1111-4111-8111-111111111111';
const USUARIO = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

let pg: EmbeddedPostgres | undefined;
let diretorio: string | undefined;
let conexao: Conexao;
let banco: Banco;
let enviadas: string[];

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
let chamadasMeta: { metodo: string; caminho: string; corpo: URLSearchParams }[];
let modelo: ModeloFalso;
let andaime: Andaime;
/** Faz a Graph falhar no caminho que contiver este trecho. */
let falharEm: string | undefined;
/** A frase exata com que a Meta recusa o conjunto — é ela que o diagnóstico lê. */
let recusaDoAdset: string | undefined;
/** Campanha que nunca entregou: a Meta devolve `data: []`, não uma linha zerada. */
let semEntrega: boolean;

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

const PEDIDO = {
  o_que_anunciar: 'bolo de pote',
  objetivo: 'mensagens',
  verba_diaria_em_reais: 20,
  dias: 7,
  cidade: 'Belo Horizonte',
  raio_km: 3,
  so_a_cidade: null as boolean | null,
  cep: null as string | null,
  idade_minima: 25,
  idade_maxima: 55,
  post: null as number | null,
};

function proposta(campanha: object, texto = 'Vou montar a proposta.') {
  return {
    tipo: 'ok' as const,
    saida: { resposta: texto, intencao: 'propor_campanha', briefing: SEM_BRIEFING, campanha },
    consumo: CONSUMO_DE_TESTE,
  };
}

function whatsappDublê(): typeof fetch {
  return (async (url: string, opcoes: RequestInit) => {
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'media_1' }));
    // Baixar a mídia são dois pedidos: a descrição com a URL, e o arquivo.
    if (url.endsWith('/midia_1')) {
      return new Response(
        JSON.stringify({ url: 'https://lookaside.fb.example/audio', file_size: 4096 }),
      );
    }
    if (url.includes('lookaside.fb.example')) {
      return new Response(new Uint8Array([1, 2, 3, 4]), {
        headers: { 'content-type': 'audio/ogg; codecs=opus' },
      });
    }
    const corpo = JSON.parse(opcoes.body as string) as {
      type: string;
      status?: string;
      text?: { body: string };
      image?: { id: string; caption?: string };
    };
    // O recibo de leitura vai para o mesmo endereço e não é mensagem: a Meta
    // responde `{"success": true}`, sem id. Contá-lo aqui empurraria o índice
    // de toda asserção em um.
    if (corpo.status === 'read') return new Response(JSON.stringify({ success: true }));
    enviadas.push(
      corpo.type === 'image'
        ? `[imagem ${corpo.image?.id ?? ''}] ${corpo.image?.caption ?? ''}`
        : (corpo.text?.body ?? ''),
    );
    return new Response(JSON.stringify({ messages: [{ id: idDoEnvio() }] }));
  }) as unknown as typeof fetch;
}

const ENVIO = () => ({ phoneNumberId: '1', token: 't', versao: 'v23.0', buscar: whatsappDublê() });

/** A Graph API de mentira: responde cada caminho com o que a Meta responderia. */
function metaDublê(): typeof fetch {
  return (async (entrada: string, opcoes: RequestInit = {}) => {
    const url = new URL(entrada);
    const caminho = url.pathname.replace(/^\/v\d+\.\d+\//, '');
    const metodo = opcoes.method ?? 'GET';
    const corpo = new URLSearchParams(typeof opcoes.body === 'string' ? opcoes.body : '');
    chamadasMeta.push({ metodo, caminho, corpo });

    if (recusaDoAdset !== undefined && metodo === 'POST' && caminho.endsWith('/adsets')) {
      return new Response(JSON.stringify({ error: { message: recusaDoAdset, code: 100 } }), {
        status: 400,
      });
    }
    if (falharEm !== undefined && caminho.includes(falharEm)) {
      return new Response(JSON.stringify({ error: { message: 'Invalid parameter', code: 100 } }), {
        status: 400,
      });
    }

    const json = (dados: unknown) => new Response(JSON.stringify(dados));
    if (caminho === 'ig_1/media') {
      return json({
        data: [
          {
            id: 'post_a',
            caption: 'Bolo de pote de ninho',
            media_type: 'IMAGE',
            permalink: 'https://instagram.com/p/a',
          },
          {
            id: 'post_b',
            caption: 'Pão de queijo',
            media_type: 'IMAGE',
            permalink: 'https://instagram.com/p/b',
          },
        ],
      });
    }
    if (caminho === 'camp_1/insights') {
      if (semEntrega) return json({ data: [] });
      return json({
        data: [
          {
            spend: '37.15',
            reach: '1200',
            impressions: '2500',
            clicks: '48',
            actions: [
              { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '9' },
            ],
          },
        ],
      });
    }
    if (caminho === 'search' && url.searchParams.get('type') === 'adgeolocation') {
      // A chave do CEP vem da Meta, nunca montada por nós — então o dublê
      // devolve um formato diferente do que a gente escreveria à mão.
      const porCep = (url.searchParams.get('location_types') ?? '').includes('zip');
      return json({
        data: [
          porCep
            ? { key: 'BR:44001-000', country_code: 'BR' }
            : { key: '267730', country_code: 'BR' },
        ],
      });
    }
    if (metodo === 'POST' && caminho.endsWith('/campaigns')) return json({ id: 'camp_1' });
    if (metodo === 'GET' && caminho === 'camp_1') {
      return json({ lifetime_budget: '14000' });
    }
    if (metodo === 'POST' && caminho.endsWith('/adsets')) return json({ id: 'adset_1' });
    if (metodo === 'POST' && caminho.endsWith('/adcreatives')) return json({ id: 'criativo_1' });
    if (metodo === 'POST' && caminho.endsWith('/ads')) return json({ id: 'ad_1' });
    if (metodo === 'POST') return json({ success: true });
    return json({ data: [] });
  }) as unknown as typeof fetch;
}

function post(corpoDaMensagem: string): Request {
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
                  id: `wamid.${String(Math.random())}`,
                  timestamp: '1759400000',
                  type: 'text',
                  text: { body: corpoDaMensagem },
                },
              ],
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

/** Uma resposta de conversa, sem intenção de agir: o caminho mais curto. */
function conversa(texto: string) {
  return {
    tipo: 'ok' as const,
    saida: {
      resposta: texto,
      intencao: 'conversa' as const,
      briefing: SEM_BRIEFING,
      campanha: PEDIDO,
    },
    consumo: CONSUMO_DE_TESTE,
  };
}

/** Uma mensagem de voz, como a Cloud API entrega. */
function postDeAudio(midiaId = 'midia_1'): Request {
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
                  id: `wamid.${String(Math.random())}`,
                  timestamp: '1759400000',
                  type: 'audio',
                  audio: { id: midiaId, mime_type: 'audio/ogg; codecs=opus', voice: true },
                },
              ],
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

/** A transcrição que o modelo devolve para um áudio. */
function transcreveu(texto: string) {
  return { tipo: 'ok' as const, saida: { transcricao: texto }, consumo: CONSUMO_DE_TESTE };
}

/** Um aviso de entrega da Meta sobre uma mensagem que a gente mandou. */
function avisoDeEntrega(
  mensagemId: string,
  status: 'sent' | 'delivered' | 'read' | 'failed',
  erro?: { code: number; title: string; details?: string },
): Request {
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
              statuses: [
                {
                  id: mensagemId,
                  status,
                  timestamp: '1759400500',
                  recipient_id: TELEFONE,
                  ...(erro === undefined
                    ? {}
                    : {
                        errors: [
                          {
                            code: erro.code,
                            title: erro.title,
                            ...(erro.details === undefined
                              ? {}
                              : { error_data: { details: erro.details } }),
                          },
                        ],
                      }),
                },
              ],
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

const meta = (escritaLigada = true) => ({
  graph: criarGraph({ versao: 'v23.0', buscar: metaDublê() }),
  chaveDosTokens: CHAVE,
  escritaLigada,
});

function webhook({ escritaLigada = true, comModelo = true, comCobranca = false } = {}) {
  return criarWebhook({
    banco,
    registrarMensagem: registrarMensagemEm(banco),
    modelo: comModelo ? modelo : undefined,
    configuracao: {
      appSecret: APP_SECRET,
      verifyToken: 'v',
      urlDoPortal: 'https://app.semarketize.com',
      envio: ENVIO(),
    },
    meta: meta(escritaLigada),
    pagamento: comCobranca ? { provedor: andaime.provedor } : undefined,
  });
}

const TOKEN_DO_ASAAS = 'token-do-asaas';

/** O webhook do Asaas, ligado como no `servidor.ts`, com a Meta e o WhatsApp de mentira. */
function webhookDoAsaas() {
  return criarWebhookDePagamento({
    configuracao: { token: TOKEN_DO_ASAAS, envio: ENVIO() },
    registrarEvento: (evento) => registrarEvento(banco, { idDoEvento: evento.idDoEvento }),
    marcarPaga: (idNoProvedor, pagoEm) => marcarPaga(banco, { idNoProvedor, pagoEm }),
    marcarProcessado: (id) => marcarEventoProcessado(banco, id),
    telefoneDaConta: () => Promise.resolve(`+${TELEFONE}`),
    lerCobranca: (idNoProvedor) => lerCobrancaPorProvedor(banco, idNoProvedor),
    devolverForaDoPrazo: (idNoProvedor) => devolverPagamentoForaDoPrazo(banco, idNoProvedor),
    reembolsarNoProvedor: (id) => andaime.provedor.reembolsar(id),
    aoConfirmarProposta: async (paga) => {
      const proposta = await propostaPorId(banco, paga.propostaId ?? '');
      if (proposta === undefined) return;
      const pagamento = { provedor: andaime.provedor };
      const ctx = montarContexto({
        banco,
        meta: meta(),
        envio: ENVIO(),
        telefone: `+${TELEFONE}`,
        accountId: paga.accountId,
        nomeDoNegocio: paga.negocio,
        contatoId: proposta.contatoId,
        linkDoPortal: () => Promise.resolve('https://app.semarketize.com/entrar/x'),
        pagamento,
      });
      await subirDepoisDoPagamento(ctx, pagamento, paga, { avisar: true });
    },
  });
}

/** O Asaas avisando que o PIX caiu. */
function pixPago(idNoProvedor: string, evento = 'evt_1') {
  return new Request('https://worker.semarketize.com/asaas', {
    method: 'POST',
    headers: { 'asaas-access-token': TOKEN_DO_ASAAS, 'content-type': 'application/json' },
    body: JSON.stringify({
      id: evento,
      event: 'PAYMENT_RECEIVED',
      payment: { id: idNoProvedor, status: 'RECEIVED', value: 42 },
    }),
  });
}

async function idDaCobranca(): Promise<string> {
  const [linha] =
    await conexao`select id_no_provedor from cobrancas order by criado_em desc limit 1`;
  return linha?.['id_no_provedor'] as string;
}

async function conectar() {
  await gravarConexaoMeta(banco, {
    accountId: CONTA,
    tokenCifrado: cifrar('token-do-cliente', CHAVE),
    tipoDeToken: 'USER',
    tokenExpiraEm: undefined,
    escopos: ['ads_management'],
    usuarioMetaId: 'u1',
    opcoes: {
      contas: [{ id: 'act_111', nome: 'Padaria Souza', moeda: 'BRL', status: 1 }],
      paginas: [
        {
          id: 'pg_1',
          nome: 'Padaria Souza',
          instagram: { id: 'ig_1', usuario: 'padariasouza' },
          local: { latitude: -19.93, longitude: -43.93, cidade: 'Belo Horizonte' },
        },
      ],
    },
  });
  await escolherAtivosDaMeta(banco, {
    accountId: CONTA,
    contaDeAnuncioId: 'act_111',
    paginaId: 'pg_1',
  });
}

/** A mesma conexão, mas com a Página sem endereço — a mira cai na cidade. */
async function conectarSemEnderecoNaPagina() {
  await gravarConexaoMeta(banco, {
    accountId: CONTA,
    tokenCifrado: cifrar('token-do-cliente', CHAVE),
    tipoDeToken: 'USER',
    tokenExpiraEm: undefined,
    escopos: ['ads_management'],
    usuarioMetaId: 'u1',
    opcoes: {
      contas: [{ id: 'act_111', nome: 'Padaria Souza', moeda: 'BRL', status: 1 }],
      paginas: [
        {
          id: 'pg_1',
          nome: 'Padaria Souza',
          instagram: { id: 'ig_1', usuario: 'padariasouza' },
          local: undefined,
        },
      ],
    },
  });
  await escolherAtivosDaMeta(banco, {
    accountId: CONTA,
    contaDeAnuncioId: 'act_111',
    paginaId: 'pg_1',
  });
}

/** Com a cobrança ligada: pede a campanha, escolhe o post e deixa a proposta pendente. */
async function chegarAPropostaComCobranca() {
  modelo.responder(proposta(PEDIDO, 'Vou te mostrar seus posts.'));
  await webhook({ comCobranca: true })(post('quero anunciar o bolo de pote'));
  modelo.responder(proposta({ ...PEDIDO, post: 1 }));
  await webhook({ comCobranca: true })(post('o 1'));
}

async function isentar() {
  await definirControlesDaConta(banco, {
    accountId: CONTA,
    mudanca: { isentaDeTaxa: true },
    quem: { papel: 'sistema', motivo: 'teste' },
  });
}

/** Pede a campanha, escolhe o post 1 e deixa a proposta pendente. */
async function chegarAProposta() {
  modelo.responder(proposta(PEDIDO, 'Vou te mostrar seus posts.'));
  await webhook()(post('quero anunciar o bolo de pote, 20 por dia por 7 dias em BH'));
  modelo.responder(proposta({ ...PEDIDO, post: 1 }));
  await webhook()(post('o 1'));
}

beforeAll(async () => {
  diretorio = mkdtempSync(join(tmpdir(), 'marketize-campanha-'));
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
  await pg.createDatabase('marketize_campanha');
  conexao = criarConexao(
    `postgresql://postgres:postgres@localhost:${String(porta)}/marketize_campanha`,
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
  chamadasMeta = [];
  falharEm = undefined;
  recusaDoAdset = undefined;
  semEntrega = false;
  modelo = modeloFalso();
  andaime = provedorDeAndaime();
  for (const tabela of [
    'excecoes',
    'atendimento_humano',
    'audit_log',
    'campanhas',
    'cobrancas',
    'pedidos_de_campanha',
    'creditos_de_verba',
    'clientes_no_provedor',
    'webhook_eventos',
    'propostas_de_campanha',
    'conexoes_meta',
    'controles_da_conta',
    'whatsapp_mensagens',
    'links_magicos',
    'conversa_mensagens',
    'contatos',
    'usuarios_contas',
    'users',
    'accounts',
  ]) {
    await conexao.unsafe(`delete from ${tabela}`);
  }
  await conexao`insert into users (id, papel, nome, email, cpf_cnpj) values (${USUARIO}, 'cliente', 'Marcos Souza', 'm@souza.com.br', '12345678901')`;
  await conexao`insert into accounts (id, nome) values (${CONTA}, 'Padaria Souza')`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${USUARIO}, ${CONTA})`;
  await conexao`insert into contatos (telefone, user_id) values (${`+${TELEFONE}`}, ${USUARIO})`;
  await conexao`update controles_globais set escrita_pausada = false, motivo = null`;
});

const escritas = () => chamadasMeta.filter((c) => c.metodo === 'POST');

describe('o pedido de campanha', () => {
  it('sem a Meta conectada, o sistema manda o link de conectar no portal', async () => {
    modelo.responder(proposta(PEDIDO, 'Primeiro, conecte o Facebook. O link vai já já.'));
    await webhook()(post('quero anunciar'));

    expect(enviadas[0]).toBe('Primeiro, conecte o Facebook. O link vai já já.');
    expect(enviadas[1]).toMatch(
      /^https:\/\/app\.semarketize\.com\/entrar\/[\w-]{43}\?para=\/ativar\/conectar$/,
    );
    expect(escritas()).toHaveLength(0);
  });

  it('sem o post escolhido, o sistema mostra a lista numerada e guarda a ordem', async () => {
    await conectar();
    modelo.responder(proposta(PEDIDO, 'Vou te mostrar seus posts.'));
    await webhook()(post('quero anunciar o bolo de pote'));

    expect(enviadas[1]).toContain('*1.* Bolo de pote de ninho');
    expect(enviadas[1]).toContain('*2.* Pão de queijo');
    const [linha] = await conexao`select posts_mostrados from conexoes_meta`;
    expect((linha?.['posts_mostrados'] as { id: string }[]).map((p) => p.id)).toEqual([
      'post_a',
      'post_b',
    ]);
  });

  it('com tudo combinado, a proposta nomeia o negócio e pede SIM — e nada sobe ainda', async () => {
    await conectar();
    await chegarAProposta();

    const resumo = enviadas.at(-1) ?? '';
    expect(resumo).toContain('Proposta de campanha para *Padaria Souza*');
    expect(resumo).toContain('R$ 20,00 por dia');
    expect(resumo).toContain('R$ 140,00 no total');
    expect(resumo).toContain('Bolo de pote de ninho');
    expect(resumo).toMatch(/SIM.*Padaria Souza/s);
    expect(escritas()).toHaveLength(0);

    const [pendente] = await conexao`select estado, especificacao from propostas_de_campanha`;
    expect(pendente?.['estado']).toBe('pendente');
    expect(pendente?.['especificacao']).toMatchObject({
      contaId: 'act_111',
      postId: 'post_a',
      verbaTotalEmCentavos: 14000,
      local: { tipo: 'raio', raioKm: 3 },
    });
  });

  /*
    Duas campanhas foram recusadas em 20/10/2026 com "o raio geográfico
    selecionado por você não está dentro dos limites especificados": a Página
    conectada não tinha endereço, a mira caiu na cidade, e em volta de uma
    cidade a Meta só aceita de 17 a 80 km. As campanhas de antes passavam
    porque a Página tinha endereço, e ali 3 km é válido.
  */
  it('Página sem endereço: a proposta já diz o raio que a Meta aceita, e por quê', async () => {
    await conectarSemEnderecoNaPagina();
    await isentar();
    await chegarAProposta();

    const resumo = enviadas.at(-1) ?? '';
    expect(resumo).toContain('17 km em volta');
    expect(resumo).toContain('eu preciso saber o bairro');
    expect(resumo).not.toContain('3 km em volta');
  });

  it('subida recusada no meio: a campanha que nasceu sai da conta do cliente', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    // O conjunto é o primeiro passo depois da campanha, e é onde a recusa do
    // raio aparecia.
    falharEm = '/adsets';
    await webhook()(post('SIM'));

    const apagadas = chamadasMeta.filter((c) => c.metodo === 'DELETE');
    expect(apagadas.map((c) => c.caminho)).toEqual(['camp_1']);
    const [campanha] = await conexao`select estado from campanhas`;
    expect(campanha?.['estado']).toBe('falhou');
  });

  it('campanha que já ligou nunca é apagada por uma falha posterior', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    await webhook()(post('SIM'));

    expect(chamadasMeta.some((c) => c.metodo === 'DELETE')).toBe(false);
    const [campanha] = await conexao`select estado from campanhas`;
    expect(campanha?.['estado']).toBe('no_ar');
  });

  it('Página sem endereço: a Meta recebe a cidade com o raio do piso', async () => {
    await conectarSemEnderecoNaPagina();
    await isentar();
    await chegarAProposta();
    await webhook()(post('SIM'));

    const conjunto = escritas().find((c) => c.caminho.endsWith('/adsets'));
    expect(conjunto?.corpo.get('targeting')).toContain('"radius":17');
    expect(conjunto?.corpo.get('targeting')).toContain('"key":"267730"');
  });

  it('abaixo do piso, o sistema explica o mínimo e não grava proposta', async () => {
    await conectar();
    modelo.responder(proposta({ ...PEDIDO, verba_diaria_em_reais: 10, post: 1 }));
    await webhook()(post('10 por dia'));

    expect(enviadas.at(-1)).toContain('R$ 15,00 por dia');
    const propostas = await conexao`select 1 from propostas_de_campanha`;
    expect(propostas).toHaveLength(0);
  });
});

describe('o SIM', () => {
  it('conta isenta: sobe campanha, conjunto, criativo do post e anúncio, e liga', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    enviadas = [];

    await webhook()(post('SIM'));

    const caminhos = escritas().map((c) => c.caminho);
    expect(caminhos).toEqual([
      'act_111/campaigns',
      'act_111/adsets',
      'act_111/adcreatives',
      'act_111/ads',
      'camp_1',
      'adset_1',
      'ad_1',
    ]);
    // O teto: orçamento total da campanha igual ao confirmado, lido de volta.
    expect(escritas()[0]?.corpo.get('lifetime_budget')).toBe('14000');
    // A marca: a campanha nasce na conta do cliente com o nome padronizado, e
    // o conjunto, o criativo e o anúncio herdam o mesmo nome.
    expect(escritas()[0]?.corpo.get('name')).toMatch(
      /^MKTZE - ENGAGEMENT \| WHATSAPP \| \d{4}-\d{2}-\d{2} a \d{4}-\d{2}-\d{2} \| bolo de pote$/,
    );
    expect(escritas()[1]?.corpo.get('name')).toContain('MKTZE - ENGAGEMENT');
    expect(chamadasMeta.some((c) => c.metodo === 'GET' && c.caminho === 'camp_1')).toBe(true);
    // O criativo é o post escolhido, com Instagram e Página juntos (ADR-0012).
    const criativo = escritas()[2]?.corpo;
    expect(criativo?.get('source_instagram_media_id')).toBe('post_a');
    expect(criativo?.get('instagram_user_id')).toBe('ig_1');
    expect(criativo?.get('object_id')).toBe('pg_1');

    expect(enviadas[0]).toContain('Subindo a campanha na *Padaria Souza*');
    expect(enviadas[1]).toContain('está no ar na *Padaria Souza*');
    expect(enviadas[2]).toContain('adsmanager.facebook.com');

    const [campanha] = await conexao`select estado, progresso from campanhas`;
    expect(campanha?.['estado']).toBe('no_ar');
    expect(campanha?.['progresso']).toMatchObject({ campanhaId: 'camp_1', ligada: true });
  });

  it('conta não isenta: não sobe — a cobrança ainda não existe no beta', async () => {
    await conectar();
    await chegarAProposta();
    enviadas = [];

    await webhook()(post('sim'));

    expect(escritas()).toHaveLength(0);
    expect(enviadas[0]).toContain('cobrança da taxa');
  });

  it('interruptor desligado: nada sobe', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    enviadas = [];

    await webhook({ escritaLigada: false })(post('SIM'));

    expect(escritas()).toHaveLength(0);
    expect(enviadas[0]).toContain('pausada');
  });

  it('o segundo SIM não sobe outra campanha', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    await webhook()(post('SIM'));
    const depoisDoPrimeiro = escritas().length;

    // Sem proposta pendente, o SIM é só uma mensagem — sem modelo, a frase fixa.
    await webhook({ comModelo: false })(post('SIM'));

    expect(escritas()).toHaveLength(depoisDoPrimeiro);
    const campanhas = await conexao`select 1 from campanhas`;
    expect(campanhas).toHaveLength(1);
  });

  it('"sim, mas muda a idade" não é SIM: vai para o modelo', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    modelo.responder(proposta({ ...PEDIDO, post: 1, idade_minima: 30 }, 'Ajusto a idade.'));

    await webhook()(post('sim, mas muda a idade para 30'));

    expect(escritas()).toHaveLength(0);
    expect(enviadas.at(-1)).toContain('de 30 a 55 anos');
  });

  it('falha no meio: o que foi criado fica registrado, nada é ligado, e a pessoa sabe', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    enviadas = [];
    falharEm = 'adsets';

    await webhook()(post('SIM'));

    expect(escritas().some((c) => c.corpo.get('status') === 'ACTIVE')).toBe(false);
    const [campanha] = await conexao`select estado, progresso, erro from campanhas`;
    expect(campanha?.['estado']).toBe('falhou');
    expect(campanha?.['progresso']).toMatchObject({ campanhaId: 'camp_1' });
    expect(campanha?.['erro']).toContain('Invalid parameter');
    expect(enviadas.at(-1)).toContain('nada foi ligado nem gasto');
  });
});

describe('a cobrança da taxa pelo SIM (B11)', () => {
  it('a proposta mostra a taxa antes do SIM, calculada no ciclo real', async () => {
    await conectar();
    await chegarAPropostaComCobranca();

    // R$ 140 de verba, primeira do mês: 30%.
    expect(enviadas.at(-1)).toContain('Taxa de gestão da Marketize: R$ 42,00 (30%');
    expect(enviadas.at(-1)).toMatch(/PIX da taxa.*Padaria Souza/s);
  });

  it('o SIM manda o PIX em três mensagens, e nada sobe na Meta', async () => {
    await conectar();
    await chegarAPropostaComCobranca();
    enviadas = [];

    await webhook({ comCobranca: true })(post('SIM'));

    expect(escritas()).toHaveLength(0);
    expect(enviadas).toHaveLength(3);
    expect(enviadas[0]).toContain('*Padaria Souza*');
    expect(enviadas[0]).toContain('*R$ 42,00*');
    expect(enviadas[0]).toContain('30% sobre R$ 140,00');
    // O código vai sozinho: tocar e segurar copia a mensagem inteira.
    expect(enviadas[1]).toBe((await andaime.provedor.pixDaCobranca(await idDaCobranca())).payload);
    expect(enviadas[2]).toBe('[imagem media_1] QR do PIX — R$ 42,00 para Padaria Souza');

    const [p] = await conexao`select estado from propostas_de_campanha`;
    expect(p?.['estado']).toBe('aguardando_pagamento');
    const [c] =
      await conexao`select c.valor, c.estado, p.proposta_id from cobrancas c join pedidos_de_campanha p on p.id = c.pedido_id`;
    expect(c).toMatchObject({ valor: '42.00', estado: 'aberta' });
    expect(c?.['proposta_id']).toBeDefined();

    // O código do PIX não vai para o histórico que o modelo lê.
    const historico = await conexao`select texto from conversa_mensagens`;
    expect(historico.some((h) => String(h['texto']).includes('ANDAIME'))).toBe(false);
  });

  it('o PIX caiu: a campanha sobe, e a pessoa ouve o negócio nomeado', async () => {
    await conectar();
    await chegarAPropostaComCobranca();
    await webhook({ comCobranca: true })(post('SIM'));
    enviadas = [];

    const resposta = await webhookDoAsaas()(pixPago(await idDaCobranca()));

    expect(resposta.status).toBe(200);
    expect(escritas().map((c) => c.caminho)).toContain('act_111/campaigns');
    expect(escritas()[0]?.corpo.get('lifetime_budget')).toBe('14000');
    expect(enviadas[0]).toContain(
      'Pagamento confirmado: R$ 42,00 de taxa de gestão, para *Padaria Souza*',
    );
    expect(enviadas[1]).toContain('está no ar na *Padaria Souza*');

    const [campanha] = await conexao`select estado from campanhas`;
    expect(campanha?.['estado']).toBe('no_ar');
  });

  it('o Asaas reentrega o aviso: a campanha não sobe duas vezes', async () => {
    await conectar();
    await chegarAPropostaComCobranca();
    await webhook({ comCobranca: true })(post('SIM'));
    const id = await idDaCobranca();

    await webhookDoAsaas()(pixPago(id, 'evt_1'));
    const depoisDaPrimeira = escritas().length;
    await webhookDoAsaas()(pixPago(id, 'evt_1'));
    await webhookDoAsaas()(pixPago(id, 'evt_2'));

    expect(escritas()).toHaveLength(depoisDaPrimeira);
    expect(await conexao`select 1 from campanhas`).toHaveLength(1);
  });

  it('a Meta recusou depois do pagamento: a taxa volta inteira, e a pessoa sabe', async () => {
    await conectar();
    await chegarAPropostaComCobranca();
    await webhook({ comCobranca: true })(post('SIM'));
    const id = await idDaCobranca();
    falharEm = 'adsets';
    enviadas = [];

    await webhookDoAsaas()(pixPago(id));

    expect(escritas().some((c) => c.corpo.get('status') === 'ACTIVE')).toBe(false);
    expect(await andaime.provedor.estadoDaCobranca(id)).toBe('cancelada');
    const [c] = await conexao`select estado from cobrancas`;
    expect(c?.['estado']).toBe('reembolsada');
    expect(enviadas.at(-1)).toContain('nada foi ligado nem gasto');
    expect(enviadas.at(-1)).toContain('devolução dos R$ 42,00');
  });

  it('o SIM repetido com o PIX aberto manda o mesmo PIX, e não cria outra cobrança', async () => {
    await conectar();
    await chegarAPropostaComCobranca();
    await webhook({ comCobranca: true })(post('SIM'));
    enviadas = [];

    await webhook({ comCobranca: true, comModelo: false })(post('sim'));

    expect(enviadas[0]).toContain('ainda vale por');
    expect(enviadas[1]).toMatch(/^00020126ANDAIME/);
    expect(await conexao`select 1 from cobrancas`).toHaveLength(1);
  });

  it('o PIX venceu: o SIM seguinte gera um PIX novo', async () => {
    await conectar();
    await chegarAPropostaComCobranca();
    await webhook({ comCobranca: true })(post('SIM'));
    await conexao`update cobrancas set vence_em = now() - interval '1 minute'`;
    const { expirarVencidas } = await import('@marketize/db');
    await expirarVencidas(banco, new Date());
    enviadas = [];

    await webhook({ comCobranca: true })(post('SIM'));

    expect(enviadas[0]).toContain('falta a taxa de gestão');
    const cobrancas = await conexao`select estado from cobrancas order by criado_em`;
    expect(cobrancas.map((c) => c['estado'])).toEqual(['vencida', 'aberta']);
  });

  it('o Asaas fora do ar: nada é cobrado, e a proposta continua esperando o SIM', async () => {
    await conectar();
    await chegarAPropostaComCobranca();
    andaime.provedor.criarCobranca = () => Promise.reject(new Error('Asaas fora'));
    enviadas = [];

    await webhook({ comCobranca: true })(post('SIM'));

    expect(enviadas.at(-1)).toContain('nada foi cobrado');
    const [p] = await conexao`select estado from propostas_de_campanha`;
    expect(p?.['estado']).toBe('pendente');
    const [c] = await conexao`select estado from cobrancas`;
    expect(c?.['estado']).toBe('cancelada');
  });
});

describe('pausar, retomar e ver resultados pela conversa (B9, B10)', () => {
  /** Uma campanha no ar, subida pelo SIM da conta isenta. */
  async function campanhaNoAr() {
    await conectar();
    await isentar();
    await chegarAProposta();
    await webhook()(post('SIM'));
    chamadasMeta = [];
    enviadas = [];
  }

  const status = () =>
    escritas()
      .filter((c) => c.caminho === 'camp_1')
      .map((c) => c.corpo.get('status'));

  it('"como estão meus anúncios?" responde com os números da Meta, sem o modelo', async () => {
    await campanhaNoAr();
    await webhook({ comModelo: false })(post('Como estão meus anúncios?'));

    expect(enviadas[0]).toContain('Os últimos 7 dias da *Padaria Souza*');
    expect(enviadas[0]).toContain('R$ 37,15 gastos');
    expect(enviadas[0]).toContain('9 conversas iniciadas');
    expect(enviadas[0]).toContain('R$ 4,13 cada');
    expect(escritas()).toHaveLength(0);
  });

  it('a campanha pausada que nunca entregou mostra os números zerados, sem o modelo', async () => {
    await campanhaNoAr();
    await webhook({ comModelo: false })(post('PAUSAR'));
    semEntrega = true;
    enviadas = [];

    await webhook({ comModelo: false })(post('como estão os meus anúncios?'));

    expect(enviadas[0]).toContain('Os últimos 7 dias da *Padaria Souza*');
    expect(enviadas[0]).toContain('(pausada)');
    expect(enviadas[0]).toContain('R$ 0,00 gastos');
    expect(enviadas[0]).toContain('0 pessoas viram');
  });

  it('o pedido de pausa pergunta, nomeando campanha e negócio, e nada muda', async () => {
    await campanhaNoAr();
    await webhook({ comModelo: false })(post('quero pausar a campanha'));

    expect(enviadas[0]).toMatch(
      /Para pausar a campanha \*.+\* da \*Padaria Souza\*, responda \*PAUSAR\*/,
    );
    expect(status()).toEqual([]);
  });

  it('PAUSAR pausa na Meta e no banco; RETOMAR liga de novo', async () => {
    await campanhaNoAr();

    await webhook({ comModelo: false })(post('PAUSAR'));
    expect(status()).toEqual(['PAUSED']);
    expect(enviadas[0]).toContain('está pausada e parou de gastar');
    let [c] = await conexao`select estado from campanhas`;
    expect(c?.['estado']).toBe('pausada');

    await webhook({ comModelo: false })(post('retomar'));
    expect(status()).toEqual(['PAUSED', 'ACTIVE']);
    expect(enviadas[1]).toContain('voltou a rodar');
    [c] = await conexao`select estado from campanhas`;
    expect(c?.['estado']).toBe('no_ar');
  });

  it('pausar vale com o interruptor desligado; retomar, não', async () => {
    await campanhaNoAr();
    await webhook({ escritaLigada: false, comModelo: false })(post('pausar'));
    expect(status()).toEqual(['PAUSED']);

    await webhook({ escritaLigada: false, comModelo: false })(post('retomar'));
    expect(status()).toEqual(['PAUSED']);
    expect(enviadas.at(-1)).toContain('pausadas agora');
  });

  it('sem campanha no ar, o comando diz isso e não chama a Meta', async () => {
    await conectar();
    await webhook({ comModelo: false })(post('pausar'));
    expect(enviadas[0]).toContain('Não há campanha no ar na *Padaria Souza*');
    expect(chamadasMeta).toHaveLength(0);
  });
});

describe('o que trava a campanha chega ao operador', () => {
  /**
   * Cada um destes desfechos já dizia ao cliente "a equipe já foi avisada", e
   * ninguém era avisado. O que se prova aqui é o par: a frase que ele lê **e**
   * a linha que aparece na fila.
   */
  const fila = async () =>
    (await conexao`select tipo, severidade, detalhe from excecoes where estado = 'aberta'`) as unknown as {
      tipo: string;
      severidade: string;
      detalhe: Record<string, unknown>;
    }[];

  it('interruptor desligado: a pessoa ouve "pausada" e a fila ganha o item', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    enviadas = [];

    await webhook({ escritaLigada: false })(post('SIM'));

    expect(enviadas[0]).toContain('pausada');
    const abertas = await fila();
    expect(abertas).toHaveLength(1);
    expect(abertas[0]).toMatchObject({ tipo: 'escrita_pausada' });
    expect(abertas[0]?.detalhe).toMatchObject({ pedido: 'criar' });
  });

  it('conta não isenta sem cobrança ligada: a fila diz que alguém quer pagar', async () => {
    await conectar();
    await chegarAProposta();
    enviadas = [];

    await webhook()(post('sim'));

    expect(enviadas[0]).toContain('cobrança da taxa');
    const abertas = await fila();
    expect(abertas[0]).toMatchObject({ tipo: 'cobranca_desligada', severidade: 'alta' });
  });

  it('falha no meio da subida: a fila ganha o erro da Meta, com a campanha', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    enviadas = [];
    falharEm = 'adsets';

    await webhook()(post('SIM'));

    expect(enviadas.at(-1)).toContain('nada foi ligado nem gasto');
    const abertas = await fila();
    expect(abertas[0]).toMatchObject({ tipo: 'campanha_falhou', severidade: 'alta' });
    expect(String(abertas[0]?.detalhe['erro'])).toContain('Invalid parameter');
    expect(abertas[0]?.detalhe['campanhaId']).toBeDefined();
  });

  /** Insistir não multiplica a fila: o SIM repetido é a mesma situação. */
  it('dois SIM com o interruptor desligado são uma linha só', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();

    const manipular = webhook({ escritaLigada: false });
    await manipular(post('SIM'));
    await manipular(post('SIM'));

    const abertas = await conexao`select vezes from excecoes where tipo = 'escrita_pausada'`;
    expect(abertas).toHaveLength(1);
    expect(abertas[0]?.['vezes']).toBe(2);
  });
});

describe('o interruptor geral do painel', () => {
  /**
   * **O KillSwitch do painel para o worker de verdade.**
   *
   * Até aqui a pausa geral era `ESCRITA_EM_ADS` lida no boot, e o botão do
   * painel era `useState` — mostrava "Interrompida" até a primeira recarga e
   * não parava nada. O que este teste prende é o laço inteiro: a linha que o
   * painel escreve é a linha que o worker lê, **por pedido**, sem reiniciar
   * processo nenhum.
   */
  it('com a plataforma pausada, o SIM não sobe nada — mesmo com a conta liberada', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    enviadas = [];
    await conexao`update controles_globais set escrita_pausada = true, motivo = 'teste'`;

    await webhook()(post('SIM'));

    expect(escritas()).toHaveLength(0);
    expect(enviadas[0]).toContain('pausada');
    const abertas = await conexao`select tipo from excecoes where estado = 'aberta'`;
    expect(abertas.map((l) => l['tipo'])).toContain('escrita_pausada');
  });

  /**
   * O worker lê a tabela a cada pedido. Soltar o interruptor volta a liberar
   * sem reiniciar nada — que é o que separa um controle de emergência de um
   * deploy.
   */
  it('soltar o interruptor volta a liberar, sem reiniciar o worker', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    await conexao`update controles_globais set escrita_pausada = true`;

    const manipular = webhook();
    await manipular(post('SIM'));
    expect(escritas()).toHaveLength(0);

    await conexao`update controles_globais set escrita_pausada = false`;
    await manipular(post('SIM'));

    expect(escritas().length).toBeGreaterThan(0);
  });
});

describe('o token da Meta vencendo', () => {
  /**
   * **O incêndio com data marcada.** O token é de 60 dias, `estender()` existe
   * em `packages/ads` e nunca é chamado: quando vence, a campanha para de
   * veicular e a tela do cliente continua dizendo "Conectada". Sem este aviso,
   * o primeiro sinal é o cliente reclamando que o anúncio sumiu.
   *
   * O aviso mora no caminho da conversa porque **não há agendador no
   * projeto** — é o caminho mais frequente que o produto tem.
   */
  it('conversa de conta com token perto de vencer abre exceção', async () => {
    await conectar();
    await conexao`update conexoes_meta set token_expira_em = now() + interval '3 days'`;
    modelo.responder(proposta({ ...PEDIDO, post: 1 }, 'Vamos lá.'));

    await webhook()(post('e aí, como estão meus anúncios?'));

    const [aberta] = await conexao`
      select tipo, severidade, detalhe, resumo from excecoes where estado = 'aberta'`;
    expect(aberta?.['tipo']).toBe('token_vencendo');
    expect(aberta?.['resumo']).toContain('Padaria Souza');
    expect((aberta?.['detalhe'] as { diasQueFaltam: number }).diasQueFaltam).toBe(2);
  });

  it('token já vencido abre a exceção grave, não a de aviso', async () => {
    await conectar();
    await conexao`update conexoes_meta set token_expira_em = now() - interval '1 day'`;
    modelo.responder(proposta({ ...PEDIDO, post: 1 }, 'Vamos lá.'));

    await webhook()(post('oi'));

    const [aberta] = await conexao`select tipo, severidade from excecoes where estado = 'aberta'`;
    expect(aberta).toMatchObject({ tipo: 'token_vencido', severidade: 'alta' });
  });

  it('token longe de vencer não enche a fila', async () => {
    await conectar();
    await conexao`update conexoes_meta set token_expira_em = now() + interval '45 days'`;
    modelo.responder(proposta({ ...PEDIDO, post: 1 }, 'Vamos lá.'));

    await webhook()(post('oi'));

    const abertas = await conexao`select 1 from excecoes where tipo like 'token%'`;
    expect(abertas).toHaveLength(0);
  });

  /** Conversar dez vezes com o token vencendo é um item na fila, não dez. */
  it('conversar de novo não duplica o aviso', async () => {
    await conectar();
    await conexao`update conexoes_meta set token_expira_em = now() + interval '3 days'`;
    const manipular = webhook();
    modelo.responder(proposta({ ...PEDIDO, post: 1 }, 'Oi.'));
    modelo.responder(proposta({ ...PEDIDO, post: 1 }, 'Oi de novo.'));

    await manipular(post('oi'));
    await manipular(post('oi de novo'));

    const abertas = await conexao`select vezes from excecoes where tipo = 'token_vencendo'`;
    expect(abertas).toHaveLength(1);
  });
});

/*
  Marco, em 20/10/2026: "o endereço da Página não vale muito, depende da
  configuração. A gente tem que levar em conta aquilo que o cliente quer
  adicionar na hora de subir a campanha, e o contexto daquele negócio, de onde
  ele fica. E quando der errado, identificar o erro, ver como solucionar, e
  falar para o cliente: do jeito que você pediu não dá, tem que fazer tal
  ajuste, aprovado? Não pode deixar o cliente com 'sua campanha não subiu,
  uma equipe vai entrar em contato'."
*/
describe('a mira vem do que o cliente contou, não da configuração da Página', () => {
  it('Página sem endereço: a mira é o endereço do briefing, e o raio curto vale', async () => {
    await conectarSemEnderecoNaPagina();
    await gravarBriefing(banco, {
      accountId: CONTA,
      origem: 'conversa',
      dados: {
        nomeDoNegocio: 'Padaria Souza',
        segmento: 'padaria',
        ondeFica: 'Savassi, Belo Horizonte',
        raio: '3 km',
        publico: 'vizinhança',
        oQueMaisVende: 'bolo de pote',
        objetivo: 'mais clientes',
        verbaMensal: 600,
      },
    });
    await isentar();
    await chegarAProposta();

    // O resumo que a pessoa confirma nomeia o lugar que ela mesma descreveu.
    expect(enviadas.at(-1)).toContain('até 3 km de Savassi, Belo Horizonte');

    await webhook()(post('SIM'));
    const conjunto = escritas().find((c) => c.caminho.endsWith('/adsets'));
    expect(conjunto?.corpo.get('targeting')).toContain(
      '"address_string":"Savassi, Belo Horizonte"',
    );
    expect(conjunto?.corpo.get('targeting')).toContain('"radius":3');
  });

  it('briefing de outra cidade não desvia a campanha: manda o que ele acabou de dizer', async () => {
    await conectarSemEnderecoNaPagina();
    await gravarBriefing(banco, {
      accountId: CONTA,
      origem: 'conversa',
      dados: {
        nomeDoNegocio: 'Padaria Souza',
        segmento: 'padaria',
        ondeFica: 'Centro, Salvador',
        raio: '3 km',
        publico: 'vizinhança',
        oQueMaisVende: 'bolo de pote',
        objetivo: 'mais clientes',
        verbaMensal: 600,
      },
    });
    await isentar();
    await chegarAProposta();

    // O pedido é Belo Horizonte; o briefing diz Salvador. Centrar em Salvador
    // seria anunciar na cidade errada com o resumo parecendo certo.
    expect(enviadas.at(-1)).not.toContain('Salvador');
    expect(enviadas.at(-1)).toContain('Belo Horizonte');
  });
});

describe('a recusa da Meta volta como contraproposta', () => {
  async function recusarCom(mensagem: string) {
    recusaDoAdset = mensagem;
    await conectar();
    await isentar();
    await chegarAProposta();
    await webhook()(post('SIM'));
  }

  it('o que a gente sabe consertar vira proposta nova esperando SIM', async () => {
    await recusarCom(
      'O raio geográfico selecionado por você não está dentro dos limites especificados.',
    );

    const ditas = enviadas.join('\n');
    expect(ditas).toContain('Do jeito que você pediu a Meta não aceitou');
    expect(ditas).toContain('Tenho um jeito que a Meta aceita');
    expect(ditas).toContain(`${String(RAIO_MINIMO_DA_CIDADE_KM)} km`);
    expect(ditas).not.toContain('equipe');

    // A proposta nova está pendente: o SIM que vier sobe ela, pelo mesmo
    // caminho de sempre.
    const [pendente] = await conexao`
      select especificacao from propostas_de_campanha where estado = 'pendente'`;
    expect(pendente?.['especificacao']).toMatchObject({
      local: { tipo: 'cidade', raioKm: RAIO_MINIMO_DA_CIDADE_KM },
    });

    // E a recusa que o cliente resolve não enche a fila do operador (ADR-0010).
    const fila = await conexao`select 1 from excecoes where tipo = 'campanha_falhou'`;
    expect(fila).toHaveLength(0);
  });

  it('o SIM na contraproposta sobe a campanha', async () => {
    await recusarCom(
      'O raio geográfico selecionado por você não está dentro dos limites especificados.',
    );
    recusaDoAdset = undefined;
    enviadas = [];

    await webhook()(post('SIM'));

    expect(enviadas.join('\n')).toContain('está no ar');
    // A última escrita, não a primeira: a primeira é a que a Meta recusou.
    const conjunto = escritas()
      .filter((c) => c.caminho.endsWith('/adsets'))
      .at(-1);
    expect(conjunto?.corpo.get('targeting')).toContain(
      `"radius":${String(RAIO_MINIMO_DA_CIDADE_KM)}`,
    );
  });

  it('a verba recusada é pergunta, não beco', async () => {
    await recusarCom('O orçamento diário é muito baixo para este público.');
    const ditas = enviadas.join('\n');
    expect(ditas).toContain('me diga uma verba diária maior');
    expect(ditas).not.toContain('equipe');
  });

  it('conta sem forma de pagamento diz onde resolver, e não convoca a equipe', async () => {
    await recusarCom('There is no valid payment method on this ad account');
    const ditas = enviadas.join('\n');
    expect(ditas).toContain('Gerenciador de Anúncios');
    expect(ditas).not.toContain('a equipe já foi avisada');
  });

  it('o erro que a gente não sabe ler segue aberto, e o técnico fica na fila', async () => {
    await recusarCom('Invalid parameter (#100), subcode 1815946');

    const ditas = enviadas.join('\n');
    // O cliente não lê o erro da Meta: em inglês, com subcódigo, ele não
    // informa — assusta, e faz parecer que o problema é ele.
    expect(ditas).not.toContain('Invalid parameter');
    expect(ditas).not.toContain('1815946');
    expect(ditas).toContain('a equipe já está com o detalhe técnico');
    expect(ditas).toContain('Me diga uma verba, um raio ou um post diferente');

    // E o detalhe técnico está onde alguém sabe lê-lo.
    const [naFila] = await conexao`
      select detalhe from excecoes where tipo = 'campanha_falhou'`;
    expect(JSON.stringify(naFila?.['detalhe'])).toContain('1815946');
    // Este, sim, acorda um humano: é o único que a gente não sabe resolver.
    const fila = await conexao`select 1 from excecoes where tipo = 'campanha_falhou'`;
    expect(fila.length).toBeGreaterThan(0);
  });
});

/*
  Marco, em 20/10/2026: "nas configurações da campanha da Meta tem a questão de
  eu poder escolher anunciar somente naquela cidade que eu selecionei, e não na
  cidade e mais um raio. E se eu só quiser anunciar dentro de um raio de 5 km do
  CEP da minha loja, tem que ter tudo isso também."
*/
describe('o cliente escolhe a mira, e a escolha dele ganha do nosso palpite', () => {
  it('"só em Belo Horizonte" vira a cidade sem raio, mesmo com a Página tendo endereço', async () => {
    // A Página desta conexão tem endereço em BH, que é o degrau mais preciso
    // que existe. A escolha dela passa na frente de propósito.
    await conectar();
    await isentar();
    // Duas voltas, como toda proposta: a primeira traz a lista de posts.
    const soACidade = { ...PEDIDO, so_a_cidade: true };
    modelo.responder(proposta(soACidade, 'Vou te mostrar seus posts.'));
    await webhook()(post('quero anunciar, mas só em Belo Horizonte mesmo'));
    modelo.responder(proposta({ ...soACidade, post: 1 }));
    await webhook()(post('o 1'));

    expect(enviadas.at(-1)).toContain('só ela — sem as cidades em volta');

    await webhook()(post('SIM'));
    const alvo = escritas()
      .find((c) => c.caminho.endsWith('/adsets'))
      ?.corpo.get('targeting');
    expect(alvo).toContain('"cities":[{"key":"267730"}]');
    expect(alvo).not.toContain('radius');
  });

  it('o CEP vira CEP, e a Meta recebe a chave que ela mesma devolveu', async () => {
    await conectar();
    await isentar();
    const comCep = { ...PEDIDO, cep: '44001-000' };
    modelo.responder(proposta(comCep, 'Vou te mostrar seus posts.'));
    await webhook()(post('quero anunciar no CEP 44001-000'));
    modelo.responder(proposta({ ...comCep, post: 1 }));
    await webhook()(post('o 1'));

    expect(enviadas.at(-1)).toContain('o CEP 44001000');

    await webhook()(post('SIM'));
    const alvo = escritas()
      .find((c) => c.caminho.endsWith('/adsets'))
      ?.corpo.get('targeting');
    expect(alvo).toContain('"zips":[{"key":"BR:44001-000"}]');
  });

  it('CEP com número errado é recusado antes de a Meta ver', async () => {
    await conectar();
    await isentar();
    modelo.responder(proposta({ ...PEDIDO, post: 1, cep: '123' }, 'Vou montar.'));
    await webhook()(post('no CEP 123'));

    expect(enviadas.at(-1)).toContain('O CEP tem oito números');
    const propostas = await conexao`select 1 from propostas_de_campanha`;
    expect(propostas).toHaveLength(0);
  });

  it('toda campanha sai com a expansão da Meta desligada por escrito', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    await webhook()(post('SIM'));

    const alvo = escritas()
      .find((c) => c.caminho.endsWith('/adsets'))
      ?.corpo.get('targeting');
    expect(alvo).toContain('"advantage_audience":0');
    expect(alvo).toContain('"individual_setting":{"geo":0}');
  });
});

/*
  A primeira cliente de fora não recebeu o link para conectar a conta da Meta.
  Do nosso lado o registro dizia "enviado", porque a Meta devolveu 200 e um id
  — e o aviso que explicava a diferença chegava no webhook, em `value.statuses`,
  que a gente descartava sem abrir.
*/
describe('saber se a mensagem chegou', () => {
  it('a resposta do agente nasce com o id da Meta e o estado "enviada"', async () => {
    modelo.responder(conversa('Oi! Sou da Marketize.'));
    await webhook()(post('oi'));

    const [linha] = await conexao`
      select mensagem_id, entrega from conversa_mensagens
      where papel = 'agente' order by criado_em desc limit 1`;
    expect(linha?.['mensagem_id']).toBe('wamid.1');
    expect(linha?.['entrega']).toBe('enviada');
  });

  it('entregue e lida avançam na mesma linha', async () => {
    modelo.responder(conversa('Oi!'));
    await webhook()(post('oi'));

    await webhook()(avisoDeEntrega('wamid.1', 'delivered'));
    let [linha] =
      await conexao`select entrega from conversa_mensagens where mensagem_id = 'wamid.1'`;
    expect(linha?.['entrega']).toBe('entregue');

    await webhook()(avisoDeEntrega('wamid.1', 'read'));
    [linha] = await conexao`select entrega from conversa_mensagens where mensagem_id = 'wamid.1'`;
    expect(linha?.['entrega']).toBe('lida');
  });

  it('aviso atrasado não apaga o que já se sabe', async () => {
    modelo.responder(conversa('Oi!'));
    await webhook()(post('oi'));

    await webhook()(avisoDeEntrega('wamid.1', 'read'));
    // A Meta não garante a ordem dos webhooks. Um `sent` chegando depois do
    // `read` não pode fazer a linha voltar no tempo.
    await webhook()(avisoDeEntrega('wamid.1', 'sent'));

    const [linha] =
      await conexao`select entrega from conversa_mensagens where mensagem_id = 'wamid.1'`;
    expect(linha?.['entrega']).toBe('lida');
  });

  it('a falha grava o motivo na linha e abre exceção para o operador', async () => {
    modelo.responder(conversa('Vou te mandar o link.'));
    await webhook()(post('oi'));

    await webhook()(
      avisoDeEntrega('wamid.1', 'failed', {
        code: 131036,
        title: "Message failed to be delivered on at least one of the user's device",
        details: 'Message payload not found',
      }),
    );

    const [linha] = await conexao`
      select entrega, entrega_erro_codigo, entrega_erro, entrega_em
      from conversa_mensagens where mensagem_id = 'wamid.1'`;
    expect(linha?.['entrega']).toBe('falhou');
    expect(linha?.['entrega_erro_codigo']).toBe(131036);
    expect(String(linha?.['entrega_erro'])).toContain('Message payload not found');
    expect(linha?.['entrega_em']).not.toBeNull();

    const [fila] = await conexao`
      select tipo, severidade, detalhe from excecoes where tipo = 'mensagem_nao_chegou'`;
    expect(fila?.['severidade']).toBe('alta');
    // O trecho do texto é o que diz **qual** mensagem se perdeu.
    expect(JSON.stringify(fila?.['detalhe'])).toContain('Vou te mandar o link');
  });

  it('só a falha acorda alguém: entregue e lida não enchem a fila', async () => {
    modelo.responder(conversa('Oi!'));
    await webhook()(post('oi'));
    await webhook()(avisoDeEntrega('wamid.1', 'delivered'));
    await webhook()(avisoDeEntrega('wamid.1', 'read'));

    const fila = await conexao`select 1 from excecoes where tipo = 'mensagem_nao_chegou'`;
    expect(fila).toHaveLength(0);
  });

  it('aviso de uma mensagem sem id gravado é silêncio, não erro', async () => {
    modelo.responder(conversa('Oi!'));
    await webhook()(post('oi'));

    // O recibo de leitura que **a gente** manda não tem linha no histórico.
    const resposta = await webhook()(
      avisoDeEntrega('wamid.desconhecida', 'failed', {
        code: 131026,
        title: 'Message undeliverable',
      }),
    );
    expect(resposta.status).toBe(200);

    const fila = await conexao`select 1 from excecoes where tipo = 'mensagem_nao_chegou'`;
    expect(fila).toHaveLength(0);
  });
});

describe('a mensagem que não chegou, contada ao cliente', () => {
  /*
    Marco, em 20/10/2026: "o código de erro deve ser enviado apenas para nós no
    painel do gestor, e para o cliente deve ser enviada uma mensagem amigável."
  */
  it('texto de verdade é reenviado na íntegra, e o código fica só na fila', async () => {
    modelo.responder(conversa('O clareamento pode render bem no seu bairro.'));
    await webhook()(post('oi'));
    enviadas = [];

    await webhook()(
      avisoDeEntrega('wamid.1', 'failed', {
        code: 131036,
        title: 'Message failed to be delivered',
      }),
    );

    const dita = enviadas.join('\n');
    expect(dita).toContain('Acho que esta mensagem não chegou até você');
    expect(dita).toContain('O clareamento pode render bem no seu bairro.');
    // Nada de código nem de inglês da Meta para quem só quer anunciar.
    expect(dita).not.toContain('131036');
    expect(dita).not.toContain('Message failed');

    const [naFila] = await conexao`
      select resumo, detalhe from excecoes where tipo = 'mensagem_nao_chegou'`;
    expect(String(naFila?.['resumo'])).toContain('131036');
    // O resumo diz **qual** mensagem se perdeu: é o que o operador quer de
    // relance, e o rótulo do tipo já disse a categoria.
    expect(String(naFila?.['resumo'])).toContain('O clareamento pode render');
    // Duas chaves nomeadas pelo significado: o cartão do gestor as rotula, e
    // `mensagem` já quer dizer "o que a pessoa escreveu" em outra exceção.
    expect(naFila?.['detalhe']).toMatchObject({
      oQueAMetaDisse: expect.stringContaining('Message failed') as unknown as string,
      oQueNaoChegou: expect.stringContaining('O clareamento pode render bem') as unknown as string,
    });
  });

  it('o que foi marcador — link, código do PIX — convida a pedir de novo', async () => {
    // O link é credencial e não fica no banco (ADR-0014 §4), e código de PIX
    // velho pode ter expirado: não há o que reenviar na íntegra.
    //
    // Sem `conectar()`: é exatamente o caso real de 20/10/2026 — o link para
    // conectar a conta da Meta, que foi a mensagem que se perdeu.
    modelo.responder(proposta(PEDIDO, 'Vou te mandar o link para conectar.'));
    await webhook()(post('quero anunciar o clareamento'));
    enviadas = [];

    // A segunda mensagem foi o link, gravado como marcador.
    await webhook()(
      avisoDeEntrega('wamid.2', 'failed', { code: 131026, title: 'Message undeliverable' }),
    );

    const dita = enviadas.join('\n');
    expect(dita).toContain('Me diga o que você estava esperando e eu mando de novo');
    expect(dita).not.toContain('131026');
  });

  it('a desculpa que também se perde não vira um laço de desculpas', async () => {
    modelo.responder(conversa('Oi!'));
    await webhook()(post('oi'));
    await webhook()(avisoDeEntrega('wamid.1', 'failed', { code: 131036, title: 'falhou' }));
    const depoisDaPrimeira = enviadas.length;

    // O reenvio foi a wamid.2. Se ele também falhar, nada de novo sai.
    await webhook()(avisoDeEntrega('wamid.2', 'failed', { code: 131036, title: 'falhou' }));

    expect(enviadas).toHaveLength(depoisDaPrimeira);
    const fila = await conexao`select 1 from excecoes where tipo = 'mensagem_nao_chegou'`;
    expect(fila).toHaveLength(1);
  });
});

/*
  Marco, em 21/10/2026: "eu gostaria muito que ele entendesse áudio. Que a
  gente consiga mandar um áudio e ele entender e subir a campanha a partir
  desse áudio."
*/
describe('a mensagem de voz', () => {
  it('vira texto no histórico, e o modelo responde a ela como a qualquer frase', async () => {
    modelo.responder(transcreveu('Quero anunciar o bolo de pote, 20 por dia por 7 dias em BH'));
    modelo.responder(conversa('Boa! Deixa eu montar isso.'));

    await webhook()(postDeAudio());

    // O que a pessoa **disse** é o que fica gravado: a próxima volta da
    // conversa continua de onde parou, sem precisar do áudio de novo.
    const [dela] = await conexao`
      select texto from conversa_mensagens where papel = 'pessoa' order by criado_em desc limit 1`;
    expect(String(dela?.['texto'])).toContain('Quero anunciar o bolo de pote');
    expect(enviadas.at(-1)).toBe('Boa! Deixa eu montar isso.');

    // O áudio foi mandado ao modelo como áudio, com o formato do WhatsApp.
    expect(modelo.pedidos[0]?.agente).toBe('transcricao');
    expect(modelo.pedidos[0]?.audio?.formato).toBe('ogg');
  });

  /*
    O ponto todo de transcrever **antes** do modelo da conversa: metade do
    produto decide no código, sem IA. Com a voz já em texto, dizer "sim" sobe a
    campanha pelo mesmo caminho que digitar SIM.
  */
  it('"sim" falado sobe a campanha, pelo mesmo caminho do SIM digitado', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    enviadas = [];

    modelo.responder(transcreveu('Sim'));
    await webhook()(postDeAudio());

    expect(escritas().map((c) => c.caminho)).toContain('act_111/campaigns');
    expect(enviadas.join('\n')).toContain('está no ar');
  });

  it('PAUSAR falado pausa, sem passar pelo modelo da conversa', async () => {
    await conectar();
    await isentar();
    await chegarAProposta();
    await webhook()(post('SIM'));
    enviadas = [];

    modelo.responder(transcreveu('Pausar'));
    await webhook()(postDeAudio());

    expect(enviadas.join('\n')).toContain('pausada e parou de gastar');
  });

  it('áudio sem fala nenhuma não fica em silêncio', async () => {
    modelo.responder(transcreveu('   '));
    modelo.responder(conversa('Não consegui ouvir nada nesse áudio. Pode mandar de novo?'));

    await webhook()(postDeAudio());

    const [dela] = await conexao`
      select texto from conversa_mensagens where papel = 'pessoa' order by criado_em desc limit 1`;
    expect(String(dela?.['texto'])).toContain('não dá para ouvir nenhuma fala');
    expect(enviadas.at(-1)).toContain('Não consegui ouvir nada');
  });

  it('transcrição que falha volta ao comportamento de hoje: pede que escreva', async () => {
    modelo.responder({ tipo: 'falhou', motivo: 'erro', detalhe: 'o modelo recusou o formato' });

    await webhook()(postDeAudio());

    // O andaime, que é a resposta de antes do áudio existir. Nunca silêncio.
    expect(enviadas.at(-1) ?? '').not.toBe('');
    expect(enviadas.join('\n').toLowerCase()).toContain('ouvir esse áudio');
  });
});
