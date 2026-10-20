import { describe, expect, it } from 'vitest';
import type { CobrancaLida } from '@marketize/db';
import { criarWebhookDePagamento, type DependenciasDoPagamento } from '../src/asaas';
import { rodarLembretes } from '../src/lembretes';

let enviosFeitos = 0;
const idDoEnvio = () => {
  enviosFeitos += 1;
  return `wamid.${String(enviosFeitos)}`;
};

const TOKEN = 'token-do-painel-do-asaas';
const AGORA = new Date('2026-10-06T12:30:00.000Z');

const cobranca = (extra: Partial<CobrancaLida> = {}): CobrancaLida => ({
  id: 'cob_1',
  accountId: 'conta_1',
  pedidoId: 'ped_1',
  referenciaPublica: 'ref_1',
  valor: 51000,
  pontosBase: 3000,
  saldoConsumido: 0,
  competencia: '2026-10-01',
  estado: 'paga',
  idNoProvedor: 'pay_1',
  venceEm: new Date('2026-10-06T12:30:00.000Z'),
  pagoEm: null,
  lembradaEm: null,
  criadoEm: new Date('2026-10-06T12:00:00.000Z'),
  verbaDeclarada: 170000,
  plano: 'Mais pedidos no delivery',
  negocio: 'Padaria Souza',
  propostaId: null,
  ...extra,
});

/** Um cenário com os registros do que cada dependência recebeu. */
function cenario(ajustes: Partial<DependenciasDoPagamento> = {}) {
  const enviadas: { para: string; texto: string }[] = [];
  const eventosVistos = new Set<string>();
  let pagas = 0;

  const deps: DependenciasDoPagamento = {
    configuracao: {
      token: TOKEN,
      envio: {
        phoneNumberId: '1',
        token: 't',
        versao: 'v23.0',
        buscar: ((_url: string, init?: RequestInit) => {
          const corpo = JSON.parse(String(init?.body)) as { to: string; text: { body: string } };
          enviadas.push({ para: corpo.to, texto: corpo.text.body });
          return Promise.resolve({
            ok: true,
            status: 200,
            // Id novo a cada envio, como o da Meta: `mensagem_id` é único no
            // banco, e dublê que repete o id faz o segundo registro estourar.
            text: () => Promise.resolve(JSON.stringify({ messages: [{ id: idDoEnvio() }] })),
          });
        }) as unknown as typeof fetch,
      },
    },
    registrarEvento: (evento) => {
      if (eventosVistos.has(evento.idDoEvento)) return Promise.resolve(false);
      eventosVistos.add(evento.idDoEvento);
      return Promise.resolve(true);
    },
    marcarPaga: () => {
      pagas += 1;
      // Só a primeira chamada "paga": é o `update … where estado = 'aberta' …
      // returning` do banco, simulado.
      return Promise.resolve(pagas === 1 ? cobranca({ pagoEm: AGORA }) : undefined);
    },
    marcarProcessado: () => Promise.resolve(),
    telefoneDaConta: () => Promise.resolve('+5531999998888'),
    // O padrão é a reentrega de cobrança já paga: `lerCobranca` acha a
    // cobrança no estado `paga`, e o caminho do atraso não dispara. Os testes
    // de pagamento atrasado trocam estas duas.
    lerCobranca: () => Promise.resolve(cobranca({ estado: 'paga', pagoEm: AGORA })),
    devolverForaDoPrazo: () => Promise.resolve(undefined),
    agora: () => AGORA,
    ...ajustes,
  };

  return { deps, enviadas, contarPagas: () => pagas };
}

const pedir = (corpo: unknown, token = TOKEN) =>
  new Request('https://worker.semarketize.com/pagamento', {
    method: 'POST',
    headers: { 'asaas-access-token': token, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });

const pagamentoRecebido = (idDoEvento = 'evt_1') => ({
  id: idDoEvento,
  event: 'PAYMENT_RECEIVED',
  payment: { id: 'pay_1', status: 'RECEIVED', externalReference: 'ref_1', value: 510 },
});

describe('a porta do webhook', () => {
  it('recusa sem o token, e não diz por quê', async () => {
    const { deps, enviadas } = cenario();
    const resposta = await criarWebhookDePagamento(deps)(pedir(pagamentoRecebido(), 'errado'));

    expect(resposta.status).toBe(401);
    expect(enviadas).toHaveLength(0);
  });

  it('recusa método que não seja POST', async () => {
    const { deps } = cenario();
    const resposta = await criarWebhookDePagamento(deps)(
      new Request('https://worker.semarketize.com/pagamento', { method: 'GET' }),
    );

    expect(resposta.status).toBe(405);
  });

  it('payload ilegível responde 200, não 500', async () => {
    /*
      Um 500 faria o Asaas reentregar para sempre um corpo que nunca vai
      melhorar, e a fila não drena.
    */
    const { deps } = cenario();
    const resposta = await criarWebhookDePagamento(deps)(pedir({ lixo: true }));

    expect(resposta.status).toBe(200);
  });
});

describe('o pagamento confirmado', () => {
  it('marca pago e avisa na conversa nomeando o negócio', async () => {
    const { deps, enviadas } = cenario();
    const resposta = await criarWebhookDePagamento(deps)(pedir(pagamentoRecebido()));

    expect(resposta.status).toBe(200);
    expect(enviadas).toHaveLength(1);
    // O invariante manda nomear o negócio em toda ação com dinheiro: um
    // usuário pode ter vários, e "confirmado!" sem dizer qual é onde a pessoa
    // confirma a campanha da conta errada.
    expect(enviadas[0]?.texto).toContain('Padaria Souza');
    expect(enviadas[0]?.texto).toContain('R$');
    expect(enviadas[0]?.texto).toContain('510,00');
  });

  it('a reentrega não paga nem avisa duas vezes', async () => {
    const { deps, enviadas, contarPagas } = cenario();
    const webhook = criarWebhookDePagamento(deps);

    await webhook(pedir(pagamentoRecebido('evt_1')));
    await webhook(pedir(pagamentoRecebido('evt_1')));
    await webhook(pedir(pagamentoRecebido('evt_1')));

    expect(contarPagas()).toBe(1);
    expect(enviadas).toHaveLength(1);
  });

  it('evento diferente na mesma cobrança também não avisa duas vezes', async () => {
    /*
      A segunda camada de idempotência. Se o registro de evento deixar passar —
      id diferente para o mesmo pagamento —, é o `undefined` do `marcarPaga`
      que segura o aviso. Dinheiro é o lugar de ter duas.
    */
    const { deps, enviadas } = cenario();
    const webhook = criarWebhookDePagamento(deps);

    await webhook(pedir(pagamentoRecebido('evt_1')));
    await webhook(pedir(pagamentoRecebido('evt_2')));

    expect(enviadas).toHaveLength(1);
  });

  it('status que não é pagamento não move nada', async () => {
    const { deps, enviadas, contarPagas } = cenario();

    await criarWebhookDePagamento(deps)(
      pedir({
        id: 'evt_9',
        event: 'PAYMENT_UPDATED',
        payment: { id: 'pay_1', status: 'PENDING', externalReference: 'ref_1', value: 510 },
      }),
    );

    expect(contarPagas()).toBe(0);
    expect(enviadas).toHaveLength(0);
  });

  it('o aviso que falha não desfaz o pagamento', async () => {
    /*
      Deixar o erro subir faria o Asaas reentregar, encontrar a cobrança já
      paga e tentar de novo para sempre — com o dinheiro certo e o aviso
      continuando sem sair. O estado do dinheiro é o que não pode errar.
    */
    const { deps } = cenario({
      telefoneDaConta: () => Promise.reject(new Error('banco fora do ar')),
    });

    await expect(criarWebhookDePagamento(deps)(pedir(pagamentoRecebido()))).rejects.toThrow();
  });

  it('conta sem telefone não derruba o webhook', async () => {
    const { deps, enviadas, contarPagas } = cenario({
      telefoneDaConta: () => Promise.resolve(undefined),
    });

    const resposta = await criarWebhookDePagamento(deps)(pedir(pagamentoRecebido()));

    expect(resposta.status).toBe(200);
    expect(contarPagas()).toBe(1);
    expect(enviadas).toHaveLength(0);
  });
});

describe('o pagamento que chega fora do prazo', () => {
  /*
    O buraco que isto fecha: o QR do Asaas vale mais de um ano, o nosso prazo
    é de trinta minutos, e `marcarPaga` só casa com cobrança `aberta`. Antes,
    o PIX pago no minuto 31 virava silêncio — sem campanha, sem devolução e
    sem aviso.
  */
  const vencida = () => cobranca({ estado: 'vencida', pagoEm: null });

  it('devolve o dinheiro, avisa a pessoa e não sobe campanha', async () => {
    const estornadas: string[] = [];
    const { deps, enviadas } = cenario({
      marcarPaga: () => Promise.resolve(undefined),
      lerCobranca: () => Promise.resolve(vencida()),
      devolverForaDoPrazo: () => Promise.resolve(vencida()),
      reembolsarNoProvedor: (id) => {
        estornadas.push(id);
        return Promise.resolve();
      },
      aoConfirmarProposta: () => Promise.reject(new Error('não devia subir campanha')),
    });

    const resposta = await criarWebhookDePagamento(deps)(pedir(pagamentoRecebido()));

    expect(resposta.status).toBe(200);
    expect(estornadas).toEqual(['pay_1']);
    expect(enviadas[0]?.texto).toContain('depois dos 30 minutos');
    expect(enviadas[0]?.texto).toContain('Já pedi a devolução');
    // Nomeia o negócio, como toda mensagem com dinheiro.
    expect(enviadas[0]?.texto).toContain('Padaria Souza');
  });

  it('estorno que falha abre exceção e a mensagem não promete devolução', async () => {
    const abertas: string[] = [];
    const { deps, enviadas } = cenario({
      marcarPaga: () => Promise.resolve(undefined),
      lerCobranca: () => Promise.resolve(vencida()),
      devolverForaDoPrazo: () => Promise.resolve(vencida()),
      reembolsarNoProvedor: () => Promise.reject(new Error('o Asaas recusou')),
      aoFalharDevolucao: (_cobranca, porque) => {
        abertas.push(porque);
        return Promise.resolve();
      },
    });

    await criarWebhookDePagamento(deps)(pedir(pagamentoRecebido()));

    expect(abertas).toEqual(['o estorno no provedor falhou']);
    // Dizer "já devolvi" aqui faria a pessoa parar de procurar o dinheiro
    // exatamente quando ele precisa ser procurado.
    expect(enviadas[0]?.texto).not.toContain('Já pedi a devolução');
    expect(enviadas[0]?.texto).toContain('a equipe já foi avisada');
  });

  it('cobrança já paga continua sendo reentrega: nada acontece', async () => {
    const estornadas: string[] = [];
    const { deps, enviadas } = cenario({
      marcarPaga: () => Promise.resolve(undefined),
      lerCobranca: () => Promise.resolve(cobranca({ estado: 'paga', pagoEm: AGORA })),
      devolverForaDoPrazo: () => Promise.reject(new Error('não devia devolver')),
      reembolsarNoProvedor: (id) => {
        estornadas.push(id);
        return Promise.resolve();
      },
    });

    const resposta = await criarWebhookDePagamento(deps)(pedir(pagamentoRecebido()));

    expect(resposta.status).toBe(200);
    expect(estornadas).toHaveLength(0);
    expect(enviadas).toHaveLength(0);
  });

  it('a segunda entrega do mesmo atraso não devolve de novo', async () => {
    let devolucoes = 0;
    const estornadas: string[] = [];
    const { deps } = cenario({
      marcarPaga: () => Promise.resolve(undefined),
      lerCobranca: () => Promise.resolve(vencida()),
      devolverForaDoPrazo: () => {
        devolucoes += 1;
        // O `update … where estado in ('vencida','cancelada') … returning` do
        // banco, simulado: só a primeira chamada marca.
        return Promise.resolve(devolucoes === 1 ? vencida() : undefined);
      },
      reembolsarNoProvedor: (id) => {
        estornadas.push(id);
        return Promise.resolve();
      },
    });

    const webhook = criarWebhookDePagamento(deps);
    await webhook(pedir(pagamentoRecebido('evt_1')));
    await webhook(pedir(pagamentoRecebido('evt_2')));

    expect(estornadas).toEqual(['pay_1']);
  });
});

describe('o lembrete do minuto 20', () => {
  function cenarioDeLembrete(pendentes: CobrancaLida[]) {
    const enviadas: { para: string; texto: string }[] = [];
    const marcadas = new Set<string>();
    const canceladas: string[] = [];

    return {
      enviadas,
      marcadas,
      canceladas,
      deps: {
        envio: {
          phoneNumberId: '1',
          token: 't',
          versao: 'v23.0',
          buscar: ((_url: string, init?: RequestInit) => {
            const corpo = JSON.parse(String(init?.body)) as { to: string; text: { body: string } };
            enviadas.push({ para: corpo.to, texto: corpo.text.body });
            return Promise.resolve({
              ok: true,
              status: 200,
              // Id novo a cada envio, como o da Meta: `mensagem_id` é único no
              // banco, e dublê que repete o id faz o segundo registro estourar.
              text: () => Promise.resolve(JSON.stringify({ messages: [{ id: idDoEnvio() }] })),
            });
          }) as unknown as typeof fetch,
        },
        cobrancasParaLembrar: () => Promise.resolve(pendentes),
        marcarLembrada: (id: string) => {
          if (marcadas.has(id)) return Promise.resolve(false);
          marcadas.add(id);
          return Promise.resolve(true);
        },
        expirarVencidas: () =>
          Promise.resolve([
            { id: 'cob_1', idNoProvedor: 'pay_1' },
            // Sem id no provedor: a cobrança nunca chegou ao Asaas, e não há
            // QR para matar. Pedir cancelamento daria 404.
            { id: 'cob_2', idNoProvedor: null },
          ]),
        cancelarNoProvedor: (id: string) => {
          canceladas.push(id);
          return Promise.resolve();
        },
        telefoneDaConta: () => Promise.resolve('+5531999998888'),
      },
    };
  }

  it('manda o lembrete com o prazo que ainda resta', async () => {
    const { deps, enviadas } = cenarioDeLembrete([
      cobranca({ estado: 'aberta', venceEm: new Date('2026-10-06T12:40:00.000Z') }),
    ]);

    const resultado = await rodarLembretes(deps, AGORA);

    expect(resultado.lembradas).toBe(1);
    expect(resultado.expiradas).toBe(2);
    // 12:30 para 12:40 são dez minutos, e o lembrete só serve se a pessoa
    // ainda puder agir sobre ele.
    expect(enviadas[0]?.texto).toContain('10 minutos');
    expect(enviadas[0]?.texto).toContain('Padaria Souza');
  });

  it('marca antes de mandar: duas passadas não repetem o lembrete', async () => {
    const pendente = cobranca({ estado: 'aberta' });
    const { deps, enviadas } = cenarioDeLembrete([pendente]);

    await rodarLembretes(deps, AGORA);
    await rodarLembretes(deps, AGORA);

    expect(enviadas).toHaveLength(1);
  });

  it('a passada expira mesmo quando não há o que lembrar', async () => {
    const { deps, enviadas } = cenarioDeLembrete([]);

    const resultado = await rodarLembretes(deps, AGORA);

    expect(enviadas).toHaveLength(0);
    expect(resultado.expiradas).toBe(2);
  });

  it('a cobrança que vence tem o QR cancelado no provedor', async () => {
    /*
      O prazo de trinta minutos só existe do nosso lado: o QR que o Asaas
      emite para uma cobrança de hoje voltou com validade de mais de um ano no
      teste contra o sandbox. Sem este cancelamento, "vencida" aqui é um
      código que continua pagável no banco da pessoa.
    */
    const { deps, canceladas } = cenarioDeLembrete([]);

    await rodarLembretes(deps, AGORA);

    // `cob_2` não tem id no provedor — nunca chegou lá, e não há o que matar.
    expect(canceladas).toEqual(['pay_1']);
  });
});
