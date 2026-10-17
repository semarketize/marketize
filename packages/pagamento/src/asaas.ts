import {
  FalhaDoProvedor,
  type EstadoNoProvedor,
  type NovaCobranca,
  type NovoCliente,
  type Pix,
  type ProvedorDePagamento,
} from './porta';

/**
 * O Asaas — o gateway decidido na Q1, em 24/09/2026.
 *
 * O ADR-0009 derrubou a exigência de tokenização e recorrência: cobrança
 * avulsa basta. Então deste provedor usamos a parte mais simples que existe —
 * criar cobrança PIX, pegar o QR, consultar o estado, devolver.
 *
 * **A Q1 ficou como estava depois da medição do ADR-0018.** Trocar para o
 * Pagar.me reabriria a decisão sem comprar o que a motivava: o iframe de
 * captura de cartão não existe em nenhum dos dois.
 */
export type ConfiguracaoDoAsaas = {
  /** A chave da conta. Nunca aparece em log, nunca chega ao browser. */
  chave: string;
  /** `https://api.asaas.com/v3` em produção, `.../sandbox/api/v3` no sandbox. */
  base: string;
  /** Injetável para teste. O padrão é o `fetch` do runtime. */
  buscar?: typeof fetch;
};

/**
 * Centavos inteiros viram reais decimais **só aqui**.
 *
 * O Asaas recebe `value` em reais com casas decimais, e o projeto trabalha em
 * centavos inteiros justamente para não ter float no meio da conta. Esta é a
 * borda: a divisão por 100 acontece numa linha, no último momento, e nunca
 * volta para dentro.
 */
const emReais = (centavos: number) => Number((centavos / 100).toFixed(2));

/**
 * `YYYY-MM-DD` **no fuso de Brasília**, que é o formato que o Asaas espera em
 * `dueDate`.
 *
 * `toISOString()` devolve a data em UTC, e isso erra o dia inteiro das 21h à
 * meia-noite: uma cobrança criada às 22h de terça vira vencimento de
 * quarta-feira. O Asaas recusa com "a data não pode ser posterior à data
 * atual" nas chamadas que comparam com hoje, e, pior, dá à cobrança um dia a
 * mais de vida do que o produto prometeu.
 *
 * Apareceu no primeiro teste contra o sandbox, às 23h — não nos testes com
 * dublê, onde a data vem congelada.
 *
 * `en-CA` porque é o locale cujo formato numérico já é `YYYY-MM-DD`.
 */
const emDataSimples = (quando: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(quando);

export function provedorAsaas(configuracao: ConfiguracaoDoAsaas): ProvedorDePagamento {
  const buscar = configuracao.buscar ?? fetch;

  async function chamar(
    caminho: string,
    init?: { method?: string; corpo?: unknown },
  ): Promise<unknown> {
    const resposta = await buscar(`${configuracao.base}${caminho}`, {
      method: init?.method ?? 'GET',
      headers: {
        access_token: configuracao.chave,
        'Content-Type': 'application/json',
      },
      ...(init?.corpo === undefined ? {} : { body: JSON.stringify(init.corpo) }),
    });

    const corpo = await resposta.text();
    if (!resposta.ok) throw new FalhaDoProvedor(resposta.status, corpo);

    return JSON.parse(corpo);
  }

  return {
    async criarCliente(novo: NovoCliente) {
      const json = await chamar('/customers', {
        method: 'POST',
        corpo: {
          name: novo.nome,
          cpfCnpj: novo.cpfCnpj,
          email: novo.email,
          ...(novo.telefone === undefined ? {} : { mobilePhone: celularDoAsaas(novo.telefone) }),
          externalReference: novo.referenciaExterna,
          /*
            Sem os avisos do Asaas. O PIX chega pela conversa, em três
            mensagens (RF-62); um e-mail e um SMS do gateway com a mesma
            cobrança soam como cobrança em dobro para quem recebe.
          */
          notificationDisabled: true,
        },
      });

      const id = (json as { id?: string }).id;
      if (id === undefined) throw new FalhaDoProvedor(200, JSON.stringify(json));

      return { idNoProvedor: id };
    },

    async criarCobranca(nova: NovaCobranca) {
      const json = await chamar('/payments', {
        method: 'POST',
        corpo: {
          customer: nova.cliente,
          billingType: 'PIX',
          value: emReais(nova.valor),
          dueDate: emDataSimples(nova.vence),
          description: nova.descricao,
          externalReference: nova.referenciaExterna,
        },
      });

      const id = (json as { id?: string }).id;
      if (id === undefined) throw new FalhaDoProvedor(200, JSON.stringify(json));

      return { idNoProvedor: id };
    },

    async pixDaCobranca(idNoProvedor: string): Promise<Pix> {
      const json = (await chamar(`/payments/${idNoProvedor}/pixQrCode`)) as {
        payload?: string;
        encodedImage?: string;
        expirationDate?: string;
      };

      if (json.payload === undefined || json.encodedImage === undefined) {
        throw new FalhaDoProvedor(200, JSON.stringify(json));
      }

      return {
        payload: json.payload,
        imagemBase64: json.encodedImage,
        /*
          Sem `expirationDate` o QR não fica sem prazo: ele herda os 30
          minutos que a nossa cobrança já carrega. Um PIX sem vencimento é um
          QR que vale para sempre, e o ADR-0018 fixou 30 minutos com lembrete
          no minuto 20 — deixar nulo aqui silenciaria a regra inteira.
        */
        expiraEm:
          json.expirationDate === undefined
            ? new Date(Date.now() + 30 * 60 * 1000)
            : new Date(json.expirationDate),
      };
    },

    async cancelar(idNoProvedor: string): Promise<void> {
      // `DELETE` no Asaas é "remover a cobrança", e é o que invalida o QR.
      // Cobrança já paga ele recusa — e recusar é o certo: cancelar o que já
      // foi pago seria apagar o rastro de dinheiro que entrou.
      await chamar(`/payments/${idNoProvedor}`, { method: 'DELETE' });
    },

    async estadoDaCobranca(idNoProvedor: string): Promise<EstadoNoProvedor> {
      const json = (await chamar(`/payments/${idNoProvedor}`)) as { status?: string };
      return estadoDe(json.status);
    },

    async reembolsar(idNoProvedor: string) {
      await chamar(`/payments/${idNoProvedor}/refund`, { method: 'POST' });
    },
  };
}

/**
 * O celular como o Asaas quer: DDD e número, sem o 55.
 *
 * O nosso é E.164 (`+5531999990000`). O Asaas valida `mobilePhone` como
 * telefone brasileiro e recusa o código do país na frente.
 */
function celularDoAsaas(telefone: string): string {
  const digitos = telefone.replace(/\D/g, '');
  return digitos.startsWith('55') && digitos.length > 11 ? digitos.slice(2) : digitos;
}

/**
 * Traduz o `status` do Asaas para o nosso.
 *
 * **O desconhecido cai em `aberta`, não em `paga`.** Um status novo que o
 * Asaas introduza, ou um que eu não tenha mapeado, não pode virar confirmação
 * de dinheiro recebido — o erro para o lado de não ter pago é recuperável
 * (a pessoa paga de novo, ou o lembrete dispara); o erro para o outro lado
 * sobe campanha sem receber.
 */
export function estadoDe(status: string | undefined): EstadoNoProvedor {
  switch (status) {
    case 'RECEIVED':
    case 'CONFIRMED':
    case 'RECEIVED_IN_CASH':
      return 'paga';
    case 'OVERDUE':
      return 'vencida';
    case 'REFUNDED':
    case 'REFUND_REQUESTED':
    case 'CHARGEBACK_REQUESTED':
    case 'CHARGEBACK_DISPUTE':
    case 'AWAITING_CHARGEBACK_REVERSAL':
      return 'cancelada';
    default:
      return 'aberta';
  }
}
