import { describe, expect, it } from 'vitest';
import { provedorAsaas } from '../src/asaas';
import { FalhaDoProvedor } from '../src/porta';
import { provedorDeAndaime } from '../src/andaime';

/** Um `fetch` que registra o que recebeu e devolve o que lhe mandarem. */
function fetchDeTeste(respostas: { status?: number; corpo: unknown }[]) {
  const chamadas: { url: string; method: string; corpo: unknown }[] = [];
  let vez = 0;

  const buscar = ((url: string, init?: RequestInit) => {
    chamadas.push({
      url,
      method: init?.method ?? 'GET',
      corpo: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
    });

    const resposta = respostas[Math.min(vez, respostas.length - 1)];
    vez += 1;
    const status = resposta?.status ?? 200;

    return Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      text: () => Promise.resolve(JSON.stringify(resposta?.corpo)),
    });
  }) as unknown as typeof fetch;

  return { buscar, chamadas };
}

const configuracao = (buscar: typeof fetch) => ({
  chave: 'chave_de_teste',
  base: 'https://api.asaas.com/v3',
  buscar,
});

describe('a borda de centavos para reais', () => {
  /*
    O projeto trabalha em centavos inteiros porque `0.1 + 0.2 !== 0.3`. O Asaas
    recebe reais com casas decimais. Esta é a única linha do pacote onde a
    divisão por 100 acontece, e é a que precisa de teste: um `value` errado aqui
    cobra o número errado de uma pessoa de verdade.
  */
  it('510 reais saem como 510, não 51000', async () => {
    const { buscar, chamadas } = fetchDeTeste([{ corpo: { id: 'pay_1' } }]);

    await provedorAsaas(configuracao(buscar)).criarCobranca({
      cliente: 'cus_123',
      valor: 51000,
      vence: new Date('2026-10-06T12:30:00.000Z'),
      descricao: 'Taxa de gestão — Padaria Souza',
      referenciaExterna: 'ref_1',
    });

    expect((chamadas[0]?.corpo as { value: number }).value).toBe(510);
  });

  it('centavos quebrados não deixam resto de float', async () => {
    const { buscar, chamadas } = fetchDeTeste([{ corpo: { id: 'pay_1' } }]);

    // 7 centavos e R$ 1.234,56 são onde a divisão por 100 costuma produzir
    // 0.07000000000000001 e o provedor recusar o corpo.
    await provedorAsaas(configuracao(buscar)).criarCobranca({
      cliente: 'cus_123',
      valor: 7,
      vence: new Date('2026-10-06T12:30:00.000Z'),
      descricao: 'x',
      referenciaExterna: 'ref_1',
    });

    expect((chamadas[0]?.corpo as { value: number }).value).toBe(0.07);
  });

  it('manda a nossa referência e o PIX como forma', async () => {
    const { buscar, chamadas } = fetchDeTeste([{ corpo: { id: 'pay_1' } }]);

    await provedorAsaas(configuracao(buscar)).criarCobranca({
      cliente: 'cus_123',
      valor: 100,
      vence: new Date('2026-10-06T12:30:00.000Z'),
      descricao: 'Taxa de gestão — Padaria Souza',
      referenciaExterna: 'ref_do_nosso_lado',
    });

    const corpo = chamadas[0]?.corpo as Record<string, unknown>;
    expect(corpo.externalReference).toBe('ref_do_nosso_lado');
    expect(corpo.billingType).toBe('PIX');
    expect(corpo.dueDate).toBe('2026-10-06');
  });

  it('o vencimento é o dia de Brasília, não o de Greenwich', async () => {
    const { buscar, chamadas } = fetchDeTeste([{ corpo: { id: 'pay_1' } }]);

    await provedorAsaas(configuracao(buscar)).criarCobranca({
      cliente: 'cus_123',
      valor: 100,
      // 22h de 6 de outubro em Brasília — já é dia 7 em UTC.
      vence: new Date('2026-10-07T01:00:00.000Z'),
      descricao: 'Taxa de gestão — Padaria Souza',
      referenciaExterna: 'ref',
    });

    // Com `toISOString()` isto daria 2026-10-07, e o Asaas recusa a data de
    // amanhã nas chamadas que comparam com hoje.
    expect((chamadas[0]?.corpo as { dueDate: string }).dueDate).toBe('2026-10-06');
  });
});

describe('o cliente da conta', () => {
  const novo = {
    nome: 'Marcos Souza',
    cpfCnpj: '12345678901',
    email: 'm@souza.com.br',
    telefone: '+5531999990000',
    referenciaExterna: 'conta_1',
  };

  it('cria com nome, documento e a nossa conta como referência', async () => {
    const { buscar, chamadas } = fetchDeTeste([{ corpo: { id: 'cus_9' } }]);

    const { idNoProvedor } = await provedorAsaas(configuracao(buscar)).criarCliente(novo);

    expect(idNoProvedor).toBe('cus_9');
    expect(chamadas[0]?.url).toBe('https://api.asaas.com/v3/customers');
    expect(chamadas[0]?.corpo).toMatchObject({
      name: 'Marcos Souza',
      cpfCnpj: '12345678901',
      email: 'm@souza.com.br',
      externalReference: 'conta_1',
    });
  });

  it('o celular vai sem o 55, como o Asaas aceita', async () => {
    const { buscar, chamadas } = fetchDeTeste([{ corpo: { id: 'cus_9' } }]);
    await provedorAsaas(configuracao(buscar)).criarCliente(novo);
    expect((chamadas[0]?.corpo as { mobilePhone: string }).mobilePhone).toBe('31999990000');
  });

  it('os avisos do Asaas ficam desligados: o PIX chega pela conversa', async () => {
    const { buscar, chamadas } = fetchDeTeste([{ corpo: { id: 'cus_9' } }]);
    await provedorAsaas(configuracao(buscar)).criarCliente(novo);
    expect((chamadas[0]?.corpo as { notificationDisabled: boolean }).notificationDisabled).toBe(
      true,
    );
  });

  it('a cobrança vai no nome do cliente da conta', async () => {
    const { buscar, chamadas } = fetchDeTeste([{ corpo: { id: 'pay_1' } }]);
    await provedorAsaas(configuracao(buscar)).criarCobranca({
      cliente: 'cus_da_conta',
      valor: 100,
      vence: new Date('2026-10-06T12:30:00.000Z'),
      descricao: 'x',
      referenciaExterna: 'ref_1',
    });
    expect((chamadas[0]?.corpo as { customer: string }).customer).toBe('cus_da_conta');
  });
});

describe('o PIX', () => {
  it('devolve payload e imagem', async () => {
    const { buscar } = fetchDeTeste([
      {
        corpo: {
          payload: '00020126...',
          encodedImage: 'iVBORw0KG',
          expirationDate: '2026-10-06T12:30:00.000Z',
        },
      },
    ]);

    const pix = await provedorAsaas(configuracao(buscar)).pixDaCobranca('pay_1');

    expect(pix.payload).toBe('00020126...');
    expect(pix.imagemBase64).toBe('iVBORw0KG');
    expect(pix.expiraEm).toEqual(new Date('2026-10-06T12:30:00.000Z'));
  });

  it('sem data de expiração, herda os trinta minutos em vez de não ter prazo', async () => {
    const { buscar } = fetchDeTeste([{ corpo: { payload: 'p', encodedImage: 'i' } }]);

    const antes = Date.now();
    const pix = await provedorAsaas(configuracao(buscar)).pixDaCobranca('pay_1');

    // Um QR sem prazo vale para sempre, e silenciaria a regra inteira do
    // ADR-0018 — os 30 minutos com lembrete no minuto 20.
    expect(pix.expiraEm.getTime()).toBeGreaterThanOrEqual(antes + 29 * 60 * 1000);
    expect(pix.expiraEm.getTime()).toBeLessThanOrEqual(Date.now() + 30 * 60 * 1000);
  });

  it('resposta sem payload é falha, não um PIX vazio', async () => {
    const { buscar } = fetchDeTeste([{ corpo: { encodedImage: 'i' } }]);

    await expect(provedorAsaas(configuracao(buscar)).pixDaCobranca('pay_1')).rejects.toBeInstanceOf(
      FalhaDoProvedor,
    );
  });
});

describe('a recusa do provedor', () => {
  it('carrega status e corpo, que é o que torna o erro acionável', async () => {
    const { buscar } = fetchDeTeste([
      { status: 400, corpo: { errors: [{ description: 'customer inválido' }] } },
    ]);

    await expect(
      provedorAsaas(configuracao(buscar)).criarCobranca({
        cliente: 'cus_123',
        valor: 100,
        vence: new Date(),
        descricao: 'x',
        referenciaExterna: 'ref_1',
      }),
    ).rejects.toThrow(/400.*customer inválido/s);
  });
});

describe('o andaime', () => {
  it('não cobra, e o controle de estado fica fora da porta', async () => {
    const { provedor, declararPago } = provedorDeAndaime();

    const { idNoProvedor } = await provedor.criarCobranca({
      cliente: 'cus_123',
      valor: 51000,
      vence: new Date(),
      descricao: 'x',
      referenciaExterna: 'ref_1',
    });

    expect(await provedor.estadoDaCobranca(idNoProvedor)).toBe('aberta');

    declararPago(idNoProvedor);
    expect(await provedor.estadoDaCobranca(idNoProvedor)).toBe('paga');

    /*
      A razão de `declararPago` viver ao lado da porta e não dentro dela: pela
      `ProvedorDePagamento` não existe caminho para marcar algo como pago. Se
      existisse, seria por ali que um dia alguém ativa campanha sem webhook.
    */
    expect('declararPago' in provedor).toBe(false);
  });

  it('o payload é deliberadamente impagável', async () => {
    const { provedor } = provedorDeAndaime();
    const { idNoProvedor } = await provedor.criarCobranca({
      cliente: 'cus_123',
      valor: 100,
      vence: new Date(),
      descricao: 'x',
      referenciaExterna: 'ref_1',
    });

    const pix = await provedor.pixDaCobranca(idNoProvedor);
    expect(pix.payload).toContain('ANDAIME-NAO-E-UM-PIX-VALIDO');
  });
});

describe('o QR do andaime', () => {
  /*
    Este teste existe por um defeito que chegou à tela: o base64 do lugar
    reservado estava corrompido, e o navegador desenhou um quadrado vermelho
    sólido — que numa tela de pagamento lê como erro. TypeScript não olha
    dentro de uma string, então o único jeito de travar isso é decodificar.
  */
  it('decodifica para um PNG de verdade', async () => {
    const { provedor } = provedorDeAndaime();
    const { idNoProvedor } = await provedor.criarCobranca({
      cliente: 'cus_123',
      valor: 100,
      vence: new Date(),
      descricao: 'x',
      referenciaExterna: 'ref_1',
    });

    const { imagemBase64 } = await provedor.pixDaCobranca(idNoProvedor);
    const bytes = Buffer.from(imagemBase64, 'base64');

    // A assinatura de 8 bytes que todo PNG começa.
    expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(bytes.subarray(12, 16).toString()).toBe('IHDR');
    // E termina em IEND: base64 cortado passaria pelos dois testes acima.
    expect(bytes.subarray(-8, -4).toString()).toBe('IEND');
  });
});

describe('o id do andaime atravessa reinício', () => {
  /*
    O defeito que este teste trava: o id vinha de um contador que reiniciava
    com o processo. O banco de desenvolvimento sobrevive ao reinício, então a
    segunda subida reemitia `andaime_0001` e o `unique` de `id_no_provedor`
    recusava a cobrança — com a falha aparecendo longe da causa.
  */
  it('dois andaimes diferentes não emitem o mesmo id', async () => {
    const criar = async () => {
      const { provedor } = provedorDeAndaime();
      const { idNoProvedor } = await provedor.criarCobranca({
        cliente: 'cus_123',
        valor: 100,
        vence: new Date(),
        descricao: 'x',
        referenciaExterna: 'ref_1',
      });
      return idNoProvedor;
    };

    // Cada chamada constrói um andaime novo, que é o que acontece a cada
    // processo que sobe.
    const ids = new Set(await Promise.all(Array.from({ length: 50 }, criar)));
    expect(ids.size).toBe(50);
  });
});
