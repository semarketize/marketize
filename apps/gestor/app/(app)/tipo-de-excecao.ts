/**
 * O tipo de exceção em linguagem de quem opera, não de quem escreveu a
 * migration.
 *
 * **Módulo próprio, sem `'use client'` e sem `server-only`**, pela mesma razão
 * de `idade.ts`: os dois lados precisam dele. O cartão da fila é componente de
 * cliente, e a linha do tempo do histórico é de servidor — e o Next recusa
 * chamar função exportada de módulo de cliente a partir do servidor, com erro
 * que só aparece em tempo de execução e nunca no `tsc`.
 *
 * **Lista aberta de propósito:** tipo novo cai no `??` e aparece com o nome
 * técnico, feio mas visível. Um mapa fechado faria a exceção **sumir** da tela
 * no dia em que alguém acrescentasse um tipo e esquecesse daqui — e sumir é o
 * único desfecho que uma caixa de entrada não pode ter.
 */
const ROTULO_DO_TIPO: Record<string, string> = {
  pediu_pessoa: 'Pediu para falar com alguém',
  conta_suspensa: 'Escreveu com a conta suspensa',
  agente_sem_modelo: 'O agente está nas frases fixas',
  agente_afirmou_execucao: 'O agente disse ter feito algo que não fez',
  mensagem_nao_chegou: 'A Meta não entregou uma mensagem nossa',
  suspeito_de_robo: 'Parece robô — o agente parou de responder',
  escrita_pausada: 'Barrado pelo interruptor',
  cobranca_desligada: 'Quer pagar e a cobrança não está ligada',
  taxa_negociada: 'Verba acima de R$ 1 milhão',
  cadastro_incompleto: 'Falta CPF ou CNPJ',
  campanha_falhou: 'A campanha não subiu',
  teto_nao_confere: 'A Meta gravou outro orçamento',
  taxa_a_devolver: 'Taxa para devolver à mão',
  plano_falhou: 'O plano estratégico não saiu',
  token_vencendo: 'O acesso à Meta está vencendo',
  token_vencido: 'O acesso à Meta venceu',
  pedido_de_ajuda: 'Pedido de ajuda pelo portal',
  conexao_travada: 'Travou na conexão com a Meta',
  anotacao: 'Anotação da equipe',
};

export function rotuloDoTipo(tipo: string): string {
  return ROTULO_DO_TIPO[tipo] ?? tipo;
}

/**
 * O detalhe da exceção, em linhas com rótulo.
 *
 * **Antes, o cartão lia três chaves e mostrava uma.** `detalheLegivel` tentava
 * `descricao`, `mensagem` e `erro`, nessa ordem, e devolvia a primeira que
 * achasse — então `resposta` (o que o agente afirmou), `porque` (por que o
 * estorno falhou), `diasQueFaltam` (quanto resta do token) e o motivo da Meta
 * numa entrega recusada **nunca apareciam na tela**. A exceção chegava na fila
 * sem a informação que ela existe para carregar, e o operador ia abrir outra
 * aba — exatamente o que o cartão existe para evitar.
 *
 * Duas regras aqui:
 *
 *  1. **Ordem fixa**, do que descreve o problema para o que identifica o
 *     objeto. Quem abre a fila lê de cima para baixo e para quando entendeu.
 *  2. **Chave desconhecida aparece crua**, com o próprio nome. Um mapa fechado
 *     faria o detalhe de uma exceção nova **sumir** no dia em que alguém
 *     esquecesse de vir aqui — e sumir é o único desfecho que uma caixa de
 *     entrada não pode ter. Feio e visível ganha de bonito e ausente.
 *
 * Cada chave tem um significado só, em todas as exceções. `mensagem` é sempre
 * o que a **pessoa** escreveu; o que a gente mandou e não chegou é
 * `oQueNaoChegou`. Reaproveitar a mesma chave para as duas coisas faria o
 * rótulo mentir em metade dos cartões.
 */
const ROTULO_DO_DETALHE: Record<string, string> = {
  descricao: 'Contexto',
  mensagem: 'O que a pessoa escreveu',
  resposta: 'O que o agente respondeu',
  oQueNaoChegou: 'A mensagem que não chegou',
  oQueAMetaDisse: 'O que a Meta respondeu',
  erro: 'O erro que a Meta devolveu',
  motivo: 'Motivo',
  porque: 'Por que falhou',
  pedido: 'O que o cliente pediu',
  classificacao: 'Classificação',
  diasQueFaltam: 'Dias que faltam',
  expiraEm: 'Expira em',
  verbaEmCentavos: 'Verba declarada',
  valorEmCentavos: 'Valor',
  campanhaId: 'Campanha',
  cobrancaId: 'Cobrança',
  telefone: 'WhatsApp',
};

/** A ordem de leitura: o problema primeiro, o identificador por último. */
const ORDEM_DO_DETALHE = Object.keys(ROTULO_DO_DETALHE);

export type LinhaDoDetalhe = { chave: string; rotulo: string; valor: string };

export function linhasDoDetalhe(detalhe: Record<string, unknown>): LinhaDoDetalhe[] {
  const conhecidas = ORDEM_DO_DETALHE.filter((chave) => chave in detalhe);
  const resto = Object.keys(detalhe).filter((chave) => !(chave in ROTULO_DO_DETALHE));

  return [...conhecidas, ...resto]
    .map((chave) => ({
      chave,
      rotulo: ROTULO_DO_DETALHE[chave] ?? chave,
      valor: valorLegivel(chave, detalhe[chave]),
    }))
    .filter((linha) => linha.valor !== '');
}

/**
 * O valor em português.
 *
 * Centavos viram reais aqui, e não em quem grava: o detalhe é `jsonb` e número
 * inteiro é o que atravessa sem perder precisão. Data ISO vira dia e hora de
 * Brasília — "2026-10-20T23:12:00.000Z" é um dado que ninguém lê em voz alta.
 */
function valorLegivel(chave: string, valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  if (typeof valor === 'number') {
    return chave.endsWith('EmCentavos')
      ? (valor / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
      : String(valor);
  }
  if (typeof valor !== 'string') return JSON.stringify(valor);
  if (/^\d{4}-\d{2}-\d{2}T/.test(valor)) {
    const quando = new Date(valor);
    return Number.isNaN(quando.getTime())
      ? valor
      : quando.toLocaleString('pt-BR', {
          timeZone: 'America/Sao_Paulo',
          dateStyle: 'short',
          timeStyle: 'short',
        });
  }
  return valor.trim();
}
