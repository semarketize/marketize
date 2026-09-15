import type { LinhaDoCalculo } from './tipos';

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
        'Nada de delivery nem de datas comemorativas neste primeiro mês. Testar quatro coisas com R$ 2.000 é não testar nenhuma — cada uma receberia verba pequena demais para gerar resultado interpretável.',
    },
  ],
};

/** O plano de mídia: onde a verba vai, campanha por campanha. */
export const PLANO_DE_MIDIA = {
  agente: 'Gestor de Mídia' as const,
  quando: 'há 2 dias',
  resumo:
    'R$ 2.000 divididos em duas campanhas, com 60% no que já funciona e 40% no que precisa ser descoberto.',
  campanhas: [
    {
      nome: 'Pão na chapa — bairro Savassi',
      verba: 'R$ 1.200,00',
      porcentagem: 60,
      objetivo: 'Levar gente à loja no período da manhã',
      justificativa:
        'Recebe a maior fatia porque é o produto com prova: você já vende bem, então o anúncio não precisa convencer de que é bom, só lembrar que existe.',
    },
    {
      nome: 'Encomenda de bolo — datas comemorativas',
      verba: 'R$ 800,00',
      porcentagem: 40,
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
      rotulo: 'Verba de mídia',
      valor: 'R$ 2.000,00',
      detalhe: 'Vai direto para a Meta. A Marketize não toca nesse dinheiro.',
    },
    {
      rotulo: 'Faixa aplicada',
      valor: '20%',
      detalhe: 'Faixa de R$ 1.000 a R$ 3.000. Quanto maior a verba, menor a faixa.',
    },
  ],
  total: {
    rotulo: 'Fee da Marketize',
    valor: 'R$ 400,00',
    detalhe: '20% sobre R$ 2.000,00',
  },
  rodape:
    'O fee é cobrado uma vez, antes de as campanhas subirem. Não há assinatura: no mês em que você não investir, não há fee.',
};

/** Histórico de cobranças de fee. */
export const COBRANCAS = [
  {
    id: 'f3',
    competencia: 'Setembro de 2026',
    verba: 'R$ 2.000,00',
    faixa: '20%',
    fee: 'R$ 400,00',
    estado: 'pago' as const,
    pagoEm: '02/09/2026',
  },
  {
    id: 'f2',
    competencia: 'Agosto de 2026',
    verba: 'R$ 1.800,00',
    faixa: '20%',
    fee: 'R$ 360,00',
    estado: 'pago' as const,
    pagoEm: '03/08/2026',
  },
  {
    id: 'f1',
    competencia: 'Julho de 2026',
    verba: 'R$ 1.200,00',
    faixa: '23%',
    fee: 'R$ 276,00',
    estado: 'pago' as const,
    pagoEm: '04/07/2026',
  },
];

/** Uma aula aberta, com o conteúdo que a tela de aula mostra. */
export const AULA_ABERTA = {
  modulo: 'Fundamentos',
  titulo: 'O que é verba e o que é fee',
  duracao: '6 min',
  posicao: 1,
  total: 4,
  resumo:
    'A confusão mais cara do começo é achar que tudo que você paga vai para o anúncio. São dois pagamentos diferentes, para dois lugares diferentes.',
  pontos: [
    'A verba vai para a Meta ou o Google e vira alcance. Esse dinheiro nunca passa pela Marketize.',
    'O fee é o que você paga para a Marketize operar. Ele é uma porcentagem da verba, e cai quanto maior ela for.',
    'Se num mês você não investir nada, não há fee. Não existe assinatura.',
  ],
  proxima: 'Como o agente decide onde colocar sua verba',
};
