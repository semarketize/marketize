import type { Centavos } from '@marketize/core/taxa';

/**
 * A porta do provedor de pagamento — ADR-0018.
 *
 * **Nenhum app importa SDK de fornecedor.** Vale aqui a mesma razão que
 * sustenta `packages/whatsapp`: a fronteira existe para que o fluxo de
 * cobrança possa ser testado sem o Asaas, e para que trocar de provedor um
 * dia seja trocar este pacote.
 *
 * **Só PIX.** O ADR-0018 mediu que nem o Asaas nem o Pagar.me oferecem iframe
 * de captura de cartão: a fatura hospedada é redirecionamento, e o
 * `tokenizecard.js` do Pagar.me lê os `<input>` da nossa própria página, o que
 * nos põe em SAQ A-EP e traz o teste de intrusão anual. Enquanto o cartão
 * espera esse enquadramento, esta porta não tem método de cartão — e é
 * justamente ela que torna a decisão respondível depois sem tocar nos apps.
 *
 * PIX não é cartão: não há dado de portador em nenhum ponto deste arquivo, e
 * por isso nada aqui entra no escopo do PCI DSS.
 */

/** O que o provedor entende por estado de uma cobrança. */
export type EstadoNoProvedor = 'aberta' | 'paga' | 'vencida' | 'cancelada';

export type NovaCobranca = {
  /** Em centavos inteiros, como todo dinheiro do projeto. */
  valor: Centavos;
  /** Quando o PIX deixa de ser pagável. */
  vence: Date;
  /** O que a pessoa lê no app do banco. Nomeia o negócio. */
  descricao: string;
  /**
   * A nossa chave para reencontrar esta cobrança quando o webhook chegar.
   *
   * No Asaas é o `externalReference`, e o ROADMAP §Fase 1 já fixa que ele
   * aponta para o nosso lado — não o contrário. Depender só do `id` do
   * provedor faria a reconciliação passar por uma consulta extra a eles
   * justamente no caminho onde dinheiro já mudou de mão.
   */
  referenciaExterna: string;
};

export type Pix = {
  /** O código copia-e-cola. Vai **sozinho** na mensagem dele (RF-62). */
  payload: string;
  /** O QR em base64, para renderizar sem segunda chamada de rede. */
  imagemBase64: string;
  expiraEm: Date;
};

/**
 * O contrato, e nada além dele.
 *
 * Quatro métodos porque são quatro coisas que o produto precisa fazer, e não
 * porque o Asaas oferece quatro — um método a mais aqui é superfície que
 * alguém vai usar antes de haver decisão sobre ela.
 */
export type ProvedorDePagamento = {
  criarCobranca(nova: NovaCobranca): Promise<{ idNoProvedor: string }>;
  pixDaCobranca(idNoProvedor: string): Promise<Pix>;
  estadoDaCobranca(idNoProvedor: string): Promise<EstadoNoProvedor>;
  /**
   * Devolve a taxa integralmente.
   *
   * **Entra na primeira versão, e não quando precisar.** O ADR-0009 §6 dá um
   * caso obrigatório: campanha que a plataforma recusa devolve a taxa inteira.
   * Como a cobrança acontece *antes* de a campanha existir, o primeiro
   * "recusada" sem este caminho é trabalho manual sobre dinheiro de cliente —
   * o pior lugar para descobrir que falta código.
   */
  reembolsar(idNoProvedor: string): Promise<void>;
};

export class FalhaDoProvedor extends Error {
  constructor(
    readonly status: number,
    readonly corpo: string,
  ) {
    // O corpo entra na mensagem pela mesma razão que em `FalhaDeEnvio`: a
    // recusa do provedor é específica e acionável, e perdê-la transforma
    // diagnóstico em adivinhação.
    super(`O provedor de pagamento recusou (${String(status)}): ${corpo}`);
    this.name = 'FalhaDoProvedor';
  }
}
