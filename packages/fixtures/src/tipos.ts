/**
 * Formas de dado usadas pelas telas enquanto não há banco.
 *
 * **Não são o schema.** O schema mora em `packages/db` e responde ao Drizzle,
 * à RLS e à Q6 ainda em aberto. Estes tipos existem para as telas terem o que
 * renderizar; quando os dados reais chegarem, os componentes já estarão certos
 * e só a origem muda.
 *
 * Dinheiro em `string` de propósito, e já formatado em pt-BR: o invariante do
 * projeto é `numeric(14,2)`, nunca float, e deixar o número solto aqui
 * convidaria alguém a somar em JavaScript — que é onde o centavo se perde.
 */

/** fluxo-e-navegacao.md §1 — a espinha dorsal do produto. */
export type EstadoDaConta =
  | 'cadastrada'
  | 'verificada'
  | 'contexto_parcial'
  | 'contexto_completo'
  | 'plano_estrategico_pronto'
  | 'plano_midia_pronto'
  | 'ativando'
  | 'aguardando_pagamento_fee'
  | 'ativa';

export type EstadoDaCampanha = 'rascunho' | 'em_revisao' | 'ativa' | 'pausada' | 'encerrada';

export type Conta = {
  id: string;
  nome: string;
  segmento: string;
  cidade: string;
  estado: EstadoDaConta;
  verbaMensal: string;
  feeAplicado: string;
  faixaDeFee: string;
  desde: string;
};

export type Campanha = {
  id: string;
  contaId: string;
  nome: string;
  plataforma: 'Meta' | 'Google';
  estado: EstadoDaCampanha;
  criadaPorAgente: boolean;
  verba: string;
  gasto: string;
  resultados: number;
  custoPorResultado: string;
  variacao?: { valor: string; sentido: 'subiu' | 'desceu'; leitura: 'boa' | 'ruim' };
  criativo: string;
};

/**
 * Quem mandou. Decide como a mensagem é atribuída na leitura e se cabe
 * responder: `equipe` é gente do outro lado (mandou pelo painel gestor) e
 * abre conversa; `agente` e `sistema` informam, e não há a quem responder.
 */
export type OrigemDaNotificacao = 'equipe' | 'agente' | 'sistema';

export type Notificacao = {
  id: string;
  titulo: string;
  /** Uma linha, para a lista do painel. */
  resumo: string;
  /**
   * O texto inteiro, para a leitura.
   *
   * Existe separado do `resumo` porque mensagem de gente não cabe numa linha
   * de lista — e cortar com reticências o que um operador escreveu é perder
   * justamente o conteúdo que fez valer a pena notificar.
   */
  mensagem: string;
  /** Relativo, já formatado — "há 2h", "ontem". Data absoluta é do backend. */
  quando: string;
  lida: boolean;
  origem: OrigemDaNotificacao;
  /** Quem assina, quando a origem é `agente` (§4 — atribuição de IA). */
  agente?: 'Estrategista' | 'Gestor de Mídia';
  /** O objeto de que a notificação fala, quando ela fala de um. */
  destino?: { href: string; rotulo: string };
};

export type Solicitacao = {
  id: string;
  contaId: string;
  tipo: string;
  descricao: string;
  estado: 'pendente' | 'aprovado' | 'rejeitado';
  abertaEm: string;
  idadeEmHoras: number;
  devolutiva?: string;
  automatica: boolean;
};

export type Criativo = {
  id: string;
  contaId: string;
  nome: string;
  formato: 'quadrado' | 'retrato' | 'paisagem';
  aprovado: boolean;
  imagem: string;
};

export type EntradaDeAtividade = {
  id: string;
  contaId: string;
  agente: 'Estrategista' | 'Gestor de Mídia';
  acao: string;
  detalhe: string;
  quando: string;
  desfecho: 'executada' | 'aguardando' | 'bloqueada';
};

export type EntradaDeAuditoria = {
  id: string;
  operador: string;
  acao: string;
  alvo: string;
  quando: string;
};

export type Operador = {
  id: string;
  nome: string;
  email: string;
  papel: 'Operador' | 'Administrador';
  ultimoAcesso: string;
};

export type Aula = {
  id: string;
  modulo: string;
  titulo: string;
  duracao: string;
  concluidas: number;
  total: number;
  capa: string;
};

/** Espelha `LinhaDoCalculo` do design system, para o pacote não depender da UI. */
export type LinhaDoCalculo = { rotulo: string; valor: string; detalhe?: string };
