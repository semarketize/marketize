/**
 * As funções puras do contrato de auditoria. Elas decidem o que vai parar
 * em cada coluna de `audit_log`, e um erro aqui só apareceria meses depois,
 * quando alguém tentasse buscar na trilha e não achasse.
 */
import { describe, expect, it } from 'vitest';
import { idDoAtor, papelDoAtor, referenciaDoAlvo, type Ator } from '../src/audit/index.js';

const usuario: Ator = { tipo: 'usuario', id: 'u-1', accountId: 'c-1' };
const operador: Ator = { tipo: 'operador', id: 'o-1', papel: 'operador' };
const admin: Ator = { tipo: 'operador', id: 'a-1', papel: 'admin' };
const agente: Ator = { tipo: 'agente', nome: 'estrategista' };
const sistema: Ator = { tipo: 'sistema', origem: 'webhook-pagamento' };

describe('referenciaDoAlvo', () => {
  it('serializa como tipo:id, formato estável para busca', () => {
    expect(referenciaDoAlvo({ tipo: 'account', id: 'c-1' })).toBe('account:c-1');
    expect(referenciaDoAlvo({ tipo: 'user', id: 'u-1' })).toBe('user:u-1');
    expect(referenciaDoAlvo({ tipo: 'sessao', id: 's-1' })).toBe('sessao:s-1');
  });
});

describe('idDoAtor', () => {
  it('devolve o id quando o ator é uma pessoa', () => {
    expect(idDoAtor(usuario)).toBe('u-1');
    expect(idDoAtor(operador)).toBe('o-1');
  });

  it('devolve nulo para agente e sistema — não são usuários da tabela users', () => {
    // A coluna actor_id não tem chave estrangeira, mas gravar ali um id que
    // não existe em users faria a trilha parecer ter um ator humano que
    // nunca houve.
    expect(idDoAtor(agente)).toBeNull();
    expect(idDoAtor(sistema)).toBeNull();
  });
});

describe('papelDoAtor', () => {
  it('mapeia usuário para cliente, que é como o banco nomeia o papel', () => {
    expect(papelDoAtor(usuario)).toBe('cliente');
  });

  it('preserva a distinção entre operador e admin', () => {
    expect(papelDoAtor(operador)).toBe('operador');
    expect(papelDoAtor(admin)).toBe('admin');
  });

  it('devolve nulo quando não há pessoa por trás', () => {
    expect(papelDoAtor(agente)).toBeNull();
    expect(papelDoAtor(sistema)).toBeNull();
  });
});
