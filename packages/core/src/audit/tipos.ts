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
  | 'sessao.recusada';

/** O que sofreu a ação. Serializa como `account:uuid`, formato estável para busca. */
export type Alvo =
  { tipo: 'account'; id: string } | { tipo: 'user'; id: string } | { tipo: 'sessao'; id: string };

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
