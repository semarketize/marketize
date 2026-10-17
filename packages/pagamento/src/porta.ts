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
  /**
   * O cliente desta conta no provedor — o `customer` do Asaas, criado com
   * `criarCliente` no primeiro pagamento. Um por conta: com um só para o
   * sistema, a segunda conta pagava no nome da primeira.
   */
  cliente: string;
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

/** Quem paga, como o provedor precisa para emitir cobrança no nome dele. */
export type NovoCliente = {
  nome: string;
  /** Só dígitos: CPF (11) ou CNPJ (14). O Asaas não cria cliente sem documento. */
  cpfCnpj: string;
  email: string;
  /** E.164, quando houver. */
  telefone?: string | undefined;
  /** O nosso `account_id`, para reconciliar do lado de lá. */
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
 * Cinco métodos porque são cinco coisas que o produto precisa fazer, e não
 * porque o Asaas oferece cinco — um método a mais aqui é superfície que
 * alguém vai usar antes de haver decisão sobre ela.
 */
export type ProvedorDePagamento = {
  criarCliente(novo: NovoCliente): Promise<{ idNoProvedor: string }>;
  criarCobranca(nova: NovaCobranca): Promise<{ idNoProvedor: string }>;
  pixDaCobranca(idNoProvedor: string): Promise<Pix>;
  estadoDaCobranca(idNoProvedor: string): Promise<EstadoNoProvedor>;
  /**
   * Mata a cobrança no provedor, e com ela o QR.
   *
   * **O sexto método, e ele tem uma decisão atrás.** O comentário acima diz
   * que método a mais é superfície sem decisão; esta chegou no primeiro teste
   * contra o sandbox: o QR que o Asaas emite para uma cobrança do dia vale
   * **mais de um ano** (voltou `expirationDate` de 2027 numa cobrança de
   * hoje), enquanto o produto promete trinta minutos. Sem cancelar lá, o
   * prazo de trinta minutos é só nosso: o código continua pagável no banco
   * depois de a cobrança ter virado `vencida` aqui, e o dinheiro entra para
   * uma cobrança que não existe mais.
   */
  cancelar(idNoProvedor: string): Promise<void>;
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
