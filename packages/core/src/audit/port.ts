import type { EventoDeAuditoria } from './tipos.js';

/**
 * O port. A implementação em Postgres vive em @marketize/db, porque o
 * registro precisa acontecer na mesma transação do acesso que ele audita —
 * ver `acessoDeOperador`. O domínio conhece o contrato, não o armazenamento.
 */
export interface Auditoria {
  registrar(evento: EventoDeAuditoria): Promise<void>;
}
