/**
 * O motor de autonomia (ADR-0010, com a terceira origem).
 *
 * Cada teste tenta atravessar uma fronteira: o agente mexendo em público, o
 * cliente estornando a própria taxa, o operador agindo sem dizer por quê, o
 * operador comum movendo dinheiro, e o interruptor sendo contornado.
 *
 * O teste que mais importa é o da política adulterada: o ADR-0010 §2 exige que
 * o motor recuse `alterar_publico` por iniciativa do agente **mesmo com a
 * configuração tentando liberar**, e isso só se prova passando uma
 * configuração que libera.
 */
import { describe, expect, it } from 'vitest';
import {
  avaliar,
  pode,
  REGRAS,
  type Acao,
  type EstadoDosControles,
  type Regra,
} from '../src/autonomia/index';

const SOLTO: EstadoDosControles = {
  escritaPausadaNaConta: false,
  escritaPausadaNaPlataforma: false,
};

describe('o invariante do ADR-0006: o agente não mexe em público nem em criativo', () => {
  it.each(['alterar_publico', 'trocar_criativo'] as const)(
    '%s por iniciativa do agente é recusada',
    (acao) => {
      const decisao = avaliar({ acao, origem: 'agente', controles: SOLTO });
      expect(decisao).toEqual({
        pode: false,
        porque: 'bloqueado_para_o_agente',
        explicacao: expect.stringContaining('ADR-0006'),
      });
    },
  );

  /**
   * **A prova das duas trancas.**
   *
   * Uma política adulterada que diga que o agente pode. Se a recusa viesse só
   * da tabela de regras, este teste passaria a liberar — e o §2 do ADR seria
   * uma promessa que a primeira configuração errada desfaz.
   *
   * O código do motivo é o que distingue qual tranca pegou:
   * `bloqueado_para_o_agente` vem da guarda, `origem_nao_pede_esta_acao` viria
   * da tabela. Esperar o primeiro é esperar a guarda.
   */
  it('continua recusando com a política adulterada para liberar', () => {
    const liberada: Record<Acao, Regra> = {
      ...REGRAS,
      alterar_publico: {
        origens: ['agente', 'cliente', 'operador'],
        seguraNoInterruptor: false,
        exigeAdmin: false,
      },
      trocar_criativo: {
        origens: ['agente', 'cliente', 'operador'],
        seguraNoInterruptor: false,
        exigeAdmin: false,
      },
    };

    for (const acao of ['alterar_publico', 'trocar_criativo'] as const) {
      const decisao = avaliar({ acao, origem: 'agente', controles: SOLTO }, liberada);
      expect(decisao.pode).toBe(false);
      expect(decisao.pode === false && decisao.porque).toBe('bloqueado_para_o_agente');
    }
  });

  it('mas o pedido do cliente executa — é o nível 2 do ADR-0010', () => {
    expect(pode({ acao: 'alterar_publico', origem: 'cliente', controles: SOLTO })).toBe(true);
    expect(pode({ acao: 'trocar_criativo', origem: 'cliente', controles: SOLTO })).toBe(true);
  });
});

describe('a origem não é decoração: cada ação tem quem a pede', () => {
  it('o cliente não estorna a própria taxa', () => {
    const decisao = avaliar({ acao: 'estornar_taxa', origem: 'cliente', controles: SOLTO });
    expect(decisao.pode === false && decisao.porque).toBe('origem_nao_pede_esta_acao');
  });

  /**
   * Subir campanha no nome de quem não pediu é a ação que nenhuma devolutiva
   * conserta — e é por isso que o operador não a tem, mesmo tendo todas as
   * outras. Ele pede ao cliente; o SIM continua sendo do cliente.
   */
  it('o operador não cria campanha', () => {
    const decisao = avaliar({
      acao: 'criar_campanha',
      origem: 'operador',
      papel: 'admin',
      motivo: 'o cliente pediu por telefone',
      controles: SOLTO,
    });
    expect(decisao.pode === false && decisao.porque).toBe('origem_nao_pede_esta_acao');
  });

  it('o agente não resolve exceção nem manda mensagem de gente', () => {
    for (const acao of ['resolver_excecao', 'mandar_mensagem'] as const) {
      expect(pode({ acao, origem: 'agente', controles: SOLTO })).toBe(false);
    }
  });
});

describe('o operador escreve, e deixa dito por quê', () => {
  it.each([undefined, '', '   ', '\n\t'])('motivo %j é recusado', (motivo) => {
    const decisao = avaliar({
      acao: 'pausar_campanha',
      origem: 'operador',
      papel: 'operador',
      motivo,
      controles: SOLTO,
    });
    expect(decisao.pode === false && decisao.porque).toBe('motivo_obrigatorio');
  });

  it('com motivo escrito, executa', () => {
    expect(
      pode({
        acao: 'pausar_campanha',
        origem: 'operador',
        papel: 'operador',
        motivo: 'cliente ligou pedindo para parar',
        controles: SOLTO,
      }),
    ).toBe(true);
  });

  /**
   * Cliente e agente **não** precisam de motivo: o pedido do cliente é a
   * própria razão, e a do agente é o envelope. Exigir motivo deles seria
   * exigir texto de quem não tem onde escrever.
   */
  it('cliente e agente não precisam de motivo', () => {
    expect(pode({ acao: 'pausar_campanha', origem: 'cliente', controles: SOLTO })).toBe(true);
    expect(pode({ acao: 'pausar_campanha', origem: 'agente', controles: SOLTO })).toBe(true);
  });
});

describe('dinheiro e o que não tem volta pedem admin', () => {
  const COM_DINHEIRO = [
    'estornar_taxa',
    'lancar_credito',
    'confirmar_pagamento',
    'anonimizar_conta',
    'retomar_escrita_global',
  ] as const;

  it.each(COM_DINHEIRO)('%s é recusada para operador comum', (acao) => {
    const decisao = avaliar({
      acao,
      origem: 'operador',
      papel: 'operador',
      motivo: 'o cliente pediu',
      controles: SOLTO,
    });
    expect(decisao.pode === false && decisao.porque).toBe('exige_admin');
  });

  it.each(COM_DINHEIRO)('%s passa para admin', (acao) => {
    expect(
      pode({
        acao,
        origem: 'operador',
        papel: 'admin',
        motivo: 'campanha recusada pela Meta, taxa devolvida (RF-47)',
        controles: SOLTO,
      }),
    ).toBe(true);
  });

  /**
   * A assimetria do interruptor geral, e ela é deliberada: quem está com o
   * celular na mão numa emergência precisa conseguir **parar**; quem religa a
   * escrita de toda a plataforma está decidindo que a emergência acabou.
   */
  it('pausar a plataforma não pede admin; retomar pede', () => {
    const comum = {
      origem: 'operador',
      papel: 'operador',
      motivo: 'algo muito errado',
      controles: SOLTO,
    } as const;
    expect(pode({ ...comum, acao: 'pausar_escrita_global' })).toBe(true);
    expect(pode({ ...comum, acao: 'retomar_escrita_global' })).toBe(false);
  });
});

describe('o interruptor segura o que gasta, e nunca o que para', () => {
  const PAUSADA_NA_CONTA: EstadoDosControles = {
    escritaPausadaNaConta: true,
    escritaPausadaNaPlataforma: false,
  };
  const PAUSADA_NA_PLATAFORMA: EstadoDosControles = {
    escritaPausadaNaConta: false,
    escritaPausadaNaPlataforma: true,
  };

  it.each(['criar_campanha', 'retomar_campanha', 'alterar_verba'] as const)(
    '%s é segurada pelo interruptor da conta',
    (acao) => {
      const decisao = avaliar({ acao, origem: 'cliente', controles: PAUSADA_NA_CONTA });
      expect(decisao.pode === false && decisao.porque).toBe('escrita_pausada_na_conta');
    },
  );

  it('o interruptor geral é verificado antes do da conta', () => {
    const decisao = avaliar({
      acao: 'criar_campanha',
      origem: 'cliente',
      controles: { escritaPausadaNaConta: true, escritaPausadaNaPlataforma: true },
    });
    expect(decisao.pode === false && decisao.porque).toBe('escrita_pausada_na_plataforma');
  });

  /**
   * **Pausar passa sempre.** Um interruptor que impedisse de pausar pioraria
   * exatamente a emergência que ele existe para conter. Mesma decisão que já
   * está em `worker/campanha.ts:858`.
   */
  it.each([PAUSADA_NA_CONTA, PAUSADA_NA_PLATAFORMA])(
    'pausar campanha passa mesmo pausado',
    (controles) => {
      expect(pode({ acao: 'pausar_campanha', origem: 'cliente', controles })).toBe(true);
      expect(
        pode({
          acao: 'pausar_campanha',
          origem: 'operador',
          papel: 'operador',
          motivo: 'gasto disparou',
          controles,
        }),
      ).toBe(true);
    },
  );

  /**
   * Conta com a escrita pausada é justamente a que mais precisa de alguém
   * conversando com ela — o cliente está lendo "a equipe já foi avisada".
   */
  it.each(['mandar_mensagem', 'assumir_conversa', 'reenviar_codigo', 'resolver_excecao'] as const)(
    '%s passa com a escrita pausada',
    (acao) => {
      expect(
        pode({
          acao,
          origem: 'operador',
          papel: 'operador',
          motivo: 'cliente travado na conexão',
          controles: PAUSADA_NA_PLATAFORMA,
        }),
      ).toBe(true);
    },
  );
});

describe('a tabela de regras não tem buraco', () => {
  /**
   * Ação nova sem regra daria `undefined` em `politica[acao]` e estouraria em
   * runtime no primeiro uso. Este teste é o que faz acrescentar uma ação ao
   * tipo obrigar a decidir quem a pede.
   */
  it('toda ação do tipo tem regra, e toda regra tem ao menos uma origem', () => {
    const acoes = Object.keys(REGRAS) as Acao[];
    expect(acoes.length).toBeGreaterThan(0);
    for (const acao of acoes) {
      const regra = REGRAS[acao];
      expect(regra, acao).toBeDefined();
      expect(regra.origens.length, acao).toBeGreaterThan(0);
    }
  });

  /** Nenhuma ação de dinheiro é pedível por cliente ou agente. */
  it('o que exige admin é só de operador', () => {
    for (const [acao, regra] of Object.entries(REGRAS) as [Acao, Regra][]) {
      if (!regra.exigeAdmin) continue;
      expect(regra.origens, acao).toEqual(['operador']);
    }
  });

  /**
   * **Quem mexe em quem entra no painel é admin, nas duas direções.**
   *
   * Dar acesso cria alguém que lê o dado de todo cliente; tirar acesso pode
   * deixar a operação sem quem desbloqueie os outros. Não vale aqui a
   * assimetria do interruptor — onde parar é de graça e religar é decisão —,
   * porque as duas direções movem o mesmo poder.
   *
   * Mapa explícito, e não uma varredura: uma lista que se escreve sozinha a
   * partir de `REGRAS` concordaria com qualquer coisa que `REGRAS` dissesse.
   */
  it.each([['dar_acesso_ao_painel' as const], ['tirar_acesso_ao_painel' as const]])(
    '%s exige admin e não é segurada pelo interruptor',
    (acao) => {
      expect(REGRAS[acao].exigeAdmin, acao).toBe(true);
      // Plataforma parada é exatamente quando alguém precisa entrar para ajudar.
      expect(REGRAS[acao].seguraNoInterruptor, acao).toBe(false);
      expect(REGRAS[acao].origens, acao).toEqual(['operador']);
    },
  );

  it('e o operador comum é recusado nas duas', () => {
    for (const acao of ['dar_acesso_ao_painel', 'tirar_acesso_ao_painel'] as const) {
      const decisao = avaliar({
        acao,
        origem: 'operador',
        papel: 'operador',
        motivo: 'quero dar acesso ao novo estagiário',
        controles: { escritaPausadaNaConta: false, escritaPausadaNaPlataforma: false },
      });
      expect(decisao.pode, acao).toBe(false);
    }
  });
});
