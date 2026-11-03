/**
 * Contrato de auditoria — SPEC.md §5.4.
 *
 * Obrigatório em: acesso de operador a dado de cliente, transição de estado
 * de campanha, ação de agente, evento de cobrança e bloqueio de usuário.
 */

/** Quem agiu. Union discriminada porque um agente não tem e-mail e um operador não tem conta. */
export type Ator =
  | { tipo: 'usuario'; id: string; accountId: string }
  | { tipo: 'operador'; id: string; papel: 'operador' | 'admin' }
  | { tipo: 'agente'; nome: 'estrategista' | 'gestor-de-midia' }
  | { tipo: 'sistema'; origem: string };

/**
 * Vocabulário fechado de ações.
 *
 * Fechado de propósito: string livre aceita `'operador.leu-conta'` e
 * `'operador.leu_conta'` como se fossem coisas diferentes, e a auditoria
 * vira um monte de eventos que ninguém consegue agregar depois. Cada fase
 * acrescenta as suas aqui — é uma linha de diff, e é onde se enxerga o que
 * o produto passou a registrar.
 */
export type Acao =
  // Fase 0 — identity
  | 'operador.leu_conta'
  | 'operador.listou_contas'
  | 'operador.leu_usuarios_da_conta'
  | 'operador.provisionado'
  | 'operador.senha_trocada'
  | 'usuario.bloqueado'
  | 'usuario.desbloqueado'
  | 'sessao.iniciada'
  | 'sessao.recusada'
  // Fase 3 — campanha na conversa (0007). Já era gravada antes de estar aqui:
  // `definirControlesDaConta` inseria a string à mão, e o vocabulário fechado
  // mentia sobre ser fechado.
  | 'controles_da_conta.alterados'
  // Operação (0010) — o painel do gestor ganha escrita.
  //
  // Toda ação de operador aparece aqui, e é isso que torna a trilha
  // responsável pela pergunta "quem mexeu nesta conta?". As de `sistema` são
  // as que acontecem sem ninguém: a exceção que o worker abre e a conversa
  // que volta ao agente pelo prazo.
  | 'excecao.aberta'
  | 'operador.resolveu_excecao'
  | 'operador.dispensou_excecao'
  | 'operador.assumiu_conversa'
  | 'operador.devolveu_conversa'
  | 'atendimento.devolvido_por_prazo'
  | 'operador.mandou_mensagem'
  // O número que o agente passa a ignorar (migration 0014). Alvo é o contato
  // de onde o bloqueio saiu; o número vai no metadata, porque o bloqueio é dele.
  | 'operador.bloqueou_numero'
  | 'operador.desbloqueou_numero'
  // Tirou o silêncio de suspeita de robô de um contato: "é gente".
  | 'operador.liberou_contato'
  // A lista da aba Suporte nomeia cada pessoa que falou com o agente e mostra
  // o começo da última mensagem dela — é leitura de dado de cliente.
  | 'operador.listou_conversas'
  | 'operador.listou_fila'
  | 'operador.pausou_escrita_global'
  | 'operador.retomou_escrita_global'
  | 'operador.reenviou_codigo'
  | 'operador.destravou_entrada'
  | 'operador.leu_conversa'
  | 'operador.corrigiu_cadastro'
  | 'operador.pausou_campanha'
  | 'operador.retomou_campanha'
  | 'operador.cancelou_proposta'
  | 'operador.estornou_taxa'
  | 'operador.lancou_credito'
  | 'operador.confirmou_pagamento'
  | 'operador.anonimizou_conta'
  // A trilha lida é evento da trilha.
  //
  // Ler o `audit_log` é o acesso mais amplo que existe no painel: uma tela só
  // que nomeia toda conta que alguém da equipe tocou. Deixá-la de fora faria
  // da auditoria a única leitura de dado de cliente sem rastro — e
  // justamente a que um operador consultaria antes de decidir o que
  // esconder.
  | 'operador.leu_trilha'
  // O histórico de exceções de uma conta. Linha própria pelo mesmo motivo de
  // `operador.leu_conversa`: o `detalhe` de uma exceção carrega o que o
  // cliente escreveu, e ler isso é um acesso, não a moldura da tela.
  | 'operador.leu_excecoes_da_conta'
  // A atividade dos agentes. Compõe o resumo do plano, o da proposta e o erro
  // da campanha — tudo dado de cliente, e tudo de contas que não são uma só.
  | 'operador.leu_atividade_dos_agentes'
  // A lista de quem tem acesso ao painel. "Quem viu a lista de quem pode ver
  // tudo" é precisamente o que uma trilha existe para responder.
  | 'operador.leu_equipe'
  // O briefing e o plano de uma conta. É o que o cliente respondeu sobre o
  // próprio negócio, no texto dele — mesmo peso de `operador.leu_conversa`.
  | 'operador.leu_contexto_do_negocio'
  /**
   * A captação. Ator nulo porque não houve pessoa da casa: quem agiu foi a
   * própria página pública, e o `metadata` diz de qual campanha.
   */
  | 'lead.capturado'
  | 'operador.leu_leads'
  | 'operador.etiquetou_lead'
  | 'operador.anotou_lead'
  /**
   * Lista de pessoas saindo do prédio. É o evento mais sensível do módulo de
   * marketing, e por isso tem ação própria em vez de entrar como mais uma
   * leitura: "quem tirou essa lista" é uma pergunta que se responde um ano
   * depois.
   */
  | 'operador.exportou_leads';

/** O que sofreu a ação. Serializa como `account:uuid`, formato estável para busca. */
export type Alvo =
  | { tipo: 'account'; id: string }
  | { tipo: 'user'; id: string }
  | { tipo: 'sessao'; id: string }
  | { tipo: 'excecao'; id: string }
  | { tipo: 'contato'; id: string }
  | { tipo: 'campanha'; id: string }
  | { tipo: 'cobranca'; id: string }
  | { tipo: 'credito'; id: string }
  | { tipo: 'lead'; id: string }
  | { tipo: 'etiqueta'; id: string }
  /** O que não pertence a conta nenhuma: o interruptor geral. */
  | { tipo: 'plataforma'; id: 'global' };

export type EventoDeAuditoria = {
  ator: Ator;
  acao: Acao;
  alvo: Alvo;
  /**
   * A conta a que o evento pertence, quando pertence a alguma. Nulo em
   * evento que não é de conta nenhuma — o login de um operador, por exemplo.
   */
  accountId?: string | undefined;
  /** Contexto adicional. Nunca token, senha ou dado pessoal além do necessário. */
  metadata?: Record<string, unknown> | undefined;
};

export function referenciaDoAlvo(alvo: Alvo): string {
  return `${alvo.tipo}:${alvo.id}`;
}

export function idDoAtor(ator: Ator): string | null {
  switch (ator.tipo) {
    case 'usuario':
    case 'operador':
      return ator.id;
    case 'agente':
    case 'sistema':
      return null;
  }
}

/** O papel do ator na coluna `actor_papel`, quando é uma pessoa. */
export function papelDoAtor(ator: Ator): 'cliente' | 'operador' | 'admin' | null {
  switch (ator.tipo) {
    case 'usuario':
      return 'cliente';
    case 'operador':
      return ator.papel;
    case 'agente':
    case 'sistema':
      return null;
  }
}
