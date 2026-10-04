import type { LinhaDoCalculo } from '@marketize/core/dominio';

/**
 * O plano estratégico, como o Estrategista entregaria.
 *
 * Texto de agente, não texto de marketing: ele cita o que leu do contexto do
 * negócio e diz por que decidiu cada coisa. É assim que uma pessoa confere se
 * a máquina entendeu o negócio dela — e conferir é o que ela faz antes de
 * aprovar.
 */
export const PLANO_ESTRATEGICO = {
  agente: 'Estrategista' as const,
  quando: 'há 3 dias',
  resumo:
    'Padaria de bairro com forte movimento de manhã e ociosidade à tarde. A oportunidade mais barata não é atrair gente nova — é fazer quem já passa na porta voltar no horário vazio.',
  secoes: [
    {
      titulo: 'Quem vamos alcançar',
      corpo:
        'Pessoas num raio de 3 km da Savassi, entre 25 e 55 anos. O raio é curto de propósito: padaria se decide a pé, e pagar para aparecer a 10 km é pagar por quem nunca vai entrar.',
    },
    {
      titulo: 'O que vamos dizer',
      corpo:
        'Duas mensagens, não cinco. De manhã, o pão na chapa — é o que você já vende bem e o que traz a pessoa pela primeira vez. À tarde, encomenda de bolo, que é o ticket alto e resolve a ociosidade.',
    },
    {
      titulo: 'O que não vamos fazer agora',
      corpo:
        'Nada de delivery nem de datas comemorativas neste primeiro mês. Testar quatro coisas com R$ 1.200 é não testar nenhuma — cada uma receberia verba pequena demais para gerar resultado interpretável.',
    },
  ],
};

/**
 * O plano de mídia: onde a verba vai, campanha por campanha.
 *
 * **As verbas daqui são as mesmas de `CAMPANHAS`, e isso não é detalhe.** Uma
 * conta demo precisa contar **uma** história: este plano foi aprovado e virou
 * as campanhas `c1` e `c2`, com os valores que elas têm. Enquanto os dois
 * divergiam, quem navegasse do plano para o gerenciador via a mesma campanha
 * com dois orçamentos diferentes.
 *
 * A linha do tempo completa da conta demo está em `CICLO_DEMO`.
 */
export const PLANO_DE_MIDIA = {
  agente: 'Gestor de Mídia' as const,
  quando: 'há 2 dias',
  resumo:
    'R$ 1.200 divididos em duas campanhas, com dois terços no que já funciona e um terço no que precisa ser descoberto.',
  campanhas: [
    {
      nome: 'Pão na chapa — bairro Savassi',
      verba: 'R$ 800,00',
      porcentagem: 67,
      objetivo: 'Levar gente à loja no período da manhã',
      justificativa:
        'Recebe a maior fatia porque é o produto com prova: você já vende bem, então o anúncio não precisa convencer de que é bom, só lembrar que existe.',
    },
    {
      nome: 'Encomenda de bolo — datas comemorativas',
      verba: 'R$ 400,00',
      porcentagem: 33,
      objetivo: 'Gerar pedidos por WhatsApp no período da tarde',
      justificativa:
        'Verba menor porque é hipótese: ticket alto e horário ocioso combinam no papel, e sete dias de dado dizem se combinam na prática.',
    },
  ],
};

/**
 * A memória de cálculo do fee.
 *
 * A faixa aparece sempre junto do valor (§3, Tesler). O valor total do fee é
 * verificado por API, nunca calculado a partir do que o cliente informou —
 * este objeto representa o resultado já verificado.
 */
export const FEE: { linhas: LinhaDoCalculo[]; total: LinhaDoCalculo; rodape: string } = {
  linhas: [
    {
      rotulo: 'Verba declarada no mês',
      valor: 'R$ 1.700,00',
      detalhe: 'Vai direto para a Meta. A Marketize não toca nesse dinheiro.',
    },
    {
      rotulo: 'Faixa aplicada',
      valor: '30%',
      detalhe: 'Abaixo de R$ 2.000. Quanto maior o investimento do mês, menor a faixa.',
    },
  ],
  total: {
    rotulo: 'Taxa de gestão',
    valor: 'R$ 510,00',
    detalhe: '30% sobre R$ 1.700,00',
  },
  rodape:
    'A taxa é cobrada antes de as campanhas subirem e incide sobre o investimento somado do mês. Não há assinatura: no mês em que você não investir, não há taxa.',
};

/**
 * Histórico de cobranças da taxa de gestão.
 *
 * **As faixas agora batem com a tabela do MND**, o que antes não acontecia:
 * agosto registrava R$ 1.800 a 20% quando a faixa é 30%, e julho trazia 23%,
 * que não existe na tabela. Dado de dinheiro inventado numa tela de dinheiro
 * é onde alguém aprende a desconfiar do produto inteiro.
 *
 * Agosto é o mês que gera a **verba sem taxa** do ciclo corrente: foram
 * declarados R$ 1.800 e rodaram R$ 1.560, então os R$ 240 que sobraram valem
 * como verba com a gestão já paga (ver `VERBA_SEM_TAXA_DEMO`).
 */
export const COBRANCAS = [
  {
    id: 'f3',
    competencia: 'Setembro de 2026',
    verba: 'R$ 1.700,00',
    faixa: '30%',
    fee: 'R$ 510,00',
    estado: 'pago' as const,
    pagoEm: '02/09/2026',
  },
  {
    id: 'f2',
    competencia: 'Agosto de 2026',
    verba: 'R$ 1.800,00',
    faixa: '30%',
    fee: 'R$ 540,00',
    estado: 'pago' as const,
    pagoEm: '03/08/2026',
  },
  {
    id: 'f1',
    competencia: 'Julho de 2026',
    verba: 'R$ 1.200,00',
    faixa: '30%',
    fee: 'R$ 360,00',
    estado: 'pago' as const,
    pagoEm: '04/07/2026',
  },
];

/** Uma aula aberta, com o conteúdo que a tela de aula mostra. */
