import 'server-only';

import {
  anotarIdDoProvedor,
  clienteNoProvedorDa,
  cobrancaPorReferencia,
  competenciaDe,
  criarPedidoComCobranca,
  estadoDoCiclo,
  gravarClienteNoProvedor,
  pagadorDaConta,
  type CobrancaLida,
} from '@marketize/db';
import {
  clienteDaConta,
  provedorDoAmbiente,
  type Andaime,
  type ProvedorDePagamento,
} from '@marketize/pagamento';
import { calcularCobranca, type ResultadoDaCobranca } from '@marketize/core/taxa';
import { podeSerLida, venceEm } from '@marketize/core/cobranca';
import { banco } from './banco';

/**
 * Pedido de campanha e cobrança da taxa — ADR-0009, ADR-0018.
 *
 * **Esta é a única porta do app para o dinheiro.** O invariante diz que a taxa
 * nunca é calculada a partir de valor informado pelo cliente: o formulário
 * manda a verba declarada, e quem aplica a faixa é `calcularCobranca`, aqui,
 * no servidor. Se o valor pudesse viajar no corpo da requisição, o modelo
 * inteiro seria contornável por quem abre o DevTools.
 *
 * O `import 'server-only'` no topo é a trava que quebra o build se algum
 * componente de cliente alcançar este módulo. A regra de lint é a segunda
 * camada.
 */

/* ───────────────────────────── O provedor ──────────────────────────────── */

/**
 * Andaime por padrão; Asaas quando a chave existir.
 *
 * **O padrão é não cobrar.** Um ambiente mal configurado que caísse no Asaas
 * por engano cobraria de alguém de verdade; caindo no andaime, ele grita no
 * log e não move dinheiro. O erro tem de pender para o lado recuperável.
 */
const chaveDoProvedor = Symbol.for('marketize.provedor-de-pagamento');

type ComCache = typeof globalThis & {
  [chaveDoProvedor]?: { provedor: ProvedorDePagamento; andaime?: Andaime };
};

function montarProvedor(): { provedor: ProvedorDePagamento; andaime?: Andaime } {
  // O andaime guarda estado num `Map`, então precisa sobreviver ao recarregamento
  // de módulo do Next — mesma razão do cache de conexão em `banco.ts`.
  return provedorDoAmbiente();
}

function provedorDePagamento(): { provedor: ProvedorDePagamento; andaime?: Andaime } {
  const global = globalThis as ComCache;
  global[chaveDoProvedor] ??= montarProvedor();
  return global[chaveDoProvedor];
}

/** Se nada está sendo cobrado de verdade. A tela diz isso em voz alta. */
export function provedorEhAndaime(): boolean {
  return provedorDePagamento().andaime !== undefined;
}

/* ─────────────────────────── O cálculo da taxa ─────────────────────────── */

/**
 * A taxa deste pedido, calculada a partir do estado do ciclo **lido do banco**.
 *
 * Até 13/10/2026 o ciclo vinha de `CICLO_DEMO` — R$ 1.700 investidos e R$ 510
 * pagos que nenhum cliente de verdade tinha —, e a primeira cobrança real
 * sairia na faixa errada. Agora vem de `estadoDoCiclo`: as cobranças pagas do
 * mês, em Brasília, e a verba sem taxa dentro da validade.
 *
 * Exportada porque a **estimativa que a tela mostra e a cobrança que vai ao
 * provedor chamam esta mesma função**. Dois caminhos calculando a taxa é como
 * as duas pontas passam a discordar sobre quanto alguém deve.
 */
export async function calcularCobrancaDoPedido(
  accountId: string,
  declarado: number,
): Promise<ResultadoDaCobranca> {
  const ciclo = await estadoDoCiclo(banco(), accountId);
  return calcularCobranca({
    declarado,
    acumuladoTaxavel: ciclo.acumuladoTaxavel,
    saldoConsumido: ciclo.saldoConsumido,
    jaPago: ciclo.jaPago,
    saldoDisponivel: ciclo.saldoDisponivel,
    verbaGeradaNoCiclo: ciclo.verbaGeradaNoCiclo,
  });
}

/* ───────────────────────────── A criação ───────────────────────────────── */

export type PedidoDoWizard = {
  accountId: string;
  plano?: string | undefined;
  /** Em centavos inteiros. */
  verbaDeclarada: number;
  briefing: Record<string, unknown>;
};

export type PagamentoCriado =
  | {
      situacao: 'cobrar';
      referencia: string;
      /** Em centavos inteiros. */
      valor: number;
      pix: { payload: string; imagemBase64: string; expiraEm: string };
      venceEm: string;
    }
  /** Acima de R$ 1 milhão no ciclo a taxa é negociada caso a caso (ADR-0009). */
  | { situacao: 'negociado' }
  /** O crédito e a faixa retroativa cobriram tudo. Nada a cobrar. */
  | { situacao: 'nada_a_cobrar'; referencia: string };

/**
 * Cria o pedido, a cobrança e o PIX.
 *
 * A ordem importa: grava do nosso lado **antes** de falar com o provedor. Se
 * invertesse, uma falha nossa depois de a cobrança existir lá deixaria dinheiro
 * cobrável sem nada do nosso lado para reconciliar quando o webhook chegasse.
 */
export async function criarPagamentoDoPedido(pedido: PedidoDoWizard): Promise<PagamentoCriado> {
  const cobranca = await calcularCobrancaDoPedido(pedido.accountId, pedido.verbaDeclarada);

  if (cobranca.tipo === 'negociado') return { situacao: 'negociado' };

  const agora = new Date();
  const vence = venceEm(agora);

  const criado = await criarPedidoComCobranca(banco(), {
    accountId: pedido.accountId,
    ...(pedido.plano === undefined ? {} : { plano: pedido.plano }),
    verbaDeclarada: pedido.verbaDeclarada,
    briefing: pedido.briefing,
    valor: cobranca.aCobrar,
    pontosBase: cobranca.pontosBase,
    saldoConsumido: cobranca.saldoUsado,
    verbaGeradaNoCiclo: cobranca.verbaGerada,
    competencia: competenciaDe(agora),
    venceEm: vence,
  });

  /*
    Cobrança de zero não vai ao provedor.

    Acontece de verdade: o crédito de verba cobre o pedido, ou a faixa melhorou
    retroativamente e o ciclo já estava pago. Mandar R$ 0,00 ao Asaas produz
    recusa, e mostrar um QR de zero reais é pedir que a pessoa pague nada.
  */
  if (cobranca.aCobrar === 0) {
    return { situacao: 'nada_a_cobrar', referencia: criado.referenciaPublica };
  }

  const { provedor } = provedorDePagamento();

  const cliente = await clienteDaConta(provedor, {
    lerSalvo: () => clienteNoProvedorDa(banco(), pedido.accountId),
    salvar: (idNoProvedor) =>
      gravarClienteNoProvedor(banco(), { accountId: pedido.accountId, idNoProvedor }),
    pagador: async () => {
      const pagador = await pagadorDaConta(banco(), pedido.accountId);
      return pagador === undefined
        ? undefined
        : { ...pagador, referenciaExterna: pedido.accountId };
    },
  });
  if (cliente === undefined) throw new Error('a conta não tem quem pague: falta o cadastro');

  const { idNoProvedor } = await provedor.criarCobranca({
    cliente,
    valor: cobranca.aCobrar,
    vence,
    // O invariante manda nomear o negócio em toda ação com dinheiro, e o app
    // do banco é exatamente onde a pessoa confere antes de confirmar.
    descricao: `Marketize — taxa de gestão`,
    referenciaExterna: criado.referenciaPublica,
  });

  await anotarIdDoProvedor(banco(), { cobrancaId: criado.cobrancaId, idNoProvedor });

  const pix = await provedor.pixDaCobranca(idNoProvedor);

  return {
    situacao: 'cobrar',
    referencia: criado.referenciaPublica,
    valor: cobranca.aCobrar,
    pix: {
      payload: pix.payload,
      imagemBase64: pix.imagemBase64,
      expiraEm: pix.expiraEm.toISOString(),
    },
    venceEm: vence.toISOString(),
  };
}

/* ─────────────────────────────── A leitura ─────────────────────────────── */

export type EstadoDoPagamento =
  | { situacao: 'aberta'; venceEm: string }
  | { situacao: 'paga'; negocio: string; valor: number }
  | { situacao: 'vencida' }
  | { situacao: 'cancelada' }
  /** Fora do prazo de leitura. Não revela valor nem negócio. */
  | { situacao: 'indisponivel' };

/**
 * O que o modal pergunta enquanto a pessoa paga.
 *
 * **Só lê.** O invariante diz que campanha só transiciona por webhook
 * server-side e que nenhum caminho vem do cliente — então esta função não
 * marca nada, não consulta o provedor e não avança estado. Ela devolve o que o
 * banco já sabe, e quem escreve ali é o webhook.
 *
 * Fechar o modal não perde o pagamento: o webhook confirma de qualquer jeito e
 * o agente avisa na conversa. A consulta aqui é conforto, não o caminho.
 */
export async function estadoDoPagamento(
  { accountId, userId }: { accountId: string; userId: string },
  referencia: string,
): Promise<EstadoDoPagamento> {
  const cobranca = await cobrancaPorReferencia(
    banco(),
    { papel: 'cliente', accountId, userId },
    referencia,
  );

  if (cobranca === undefined) return { situacao: 'indisponivel' };

  return traduzir(cobranca, new Date());
}

function traduzir(cobranca: CobrancaLida, agora: Date): EstadoDoPagamento {
  const prazos = {
    estado: cobranca.estado as 'aberta' | 'paga' | 'vencida' | 'cancelada' | 'reembolsada',
    criadaEm: cobranca.criadoEm,
    pagaEm: cobranca.pagoEm ?? undefined,
    lembradaEm: cobranca.lembradaEm ?? undefined,
  };

  // Fora do prazo não revela valor nem negócio — a mesma postura dos quatro
  // desfechos do link mágico.
  if (!podeSerLida(prazos, agora)) return { situacao: 'indisponivel' };

  switch (cobranca.estado) {
    case 'paga':
      return { situacao: 'paga', negocio: cobranca.negocio, valor: cobranca.valor };
    case 'vencida':
      return { situacao: 'vencida' };
    case 'cancelada':
    case 'reembolsada':
      return { situacao: 'cancelada' };
    default:
      return { situacao: 'aberta', venceEm: cobranca.venceEm.toISOString() };
  }
}
