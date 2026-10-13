import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * O andaime `?estado=` e `?geracao=` do app cliente **não pode responder em
 * produção**.
 *
 * Esconder a barra de desenvolvimento nunca foi suficiente: quem decide o que
 * a página renderiza é a leitura do parâmetro, e um `?estado=erro` colado na
 * URL mostraria a tela de erro a um cliente de verdade — com a barra
 * invisível e ninguém entendendo por quê. Gatear a barra e não a leitura é
 * esconder o interruptor deixando o fio ligado.
 *
 * O teste mora aqui, e não no app, porque `apps/cliente` não tem suíte — e o
 * módulo testado é TypeScript puro, sem React nem Next, então atravessa a
 * fronteira sem arrastar nada junto. Mesmo arranjo de
 * `contraste-global-error.test.ts`.
 *
 * **Por que import dinâmico.** `ANDAIME_LIGADO` é constante de módulo, lida
 * uma vez no carregamento. Trocar `NODE_ENV` depois do import não mudaria
 * nada: é preciso resetar o registro de módulos e importar de novo, dentro de
 * cada cenário.
 */
async function carregarCom(ambiente: string) {
  vi.stubEnv('NODE_ENV', ambiente);
  vi.resetModules();
  return (await import('../../../apps/cliente/app/_dev/estado')) as typeof import('../../../apps/cliente/app/_dev/estado');
}

/**
 * O gestor tem o próprio andaime, e **não tinha a trava** — a divergência
 * apareceu ao mapear os dois apps. Um `?estado=erro` na URL do painel de
 * operação continuaria sendo lido em produção.
 */
async function carregarGestorCom(ambiente: string) {
  vi.stubEnv('NODE_ENV', ambiente);
  vi.resetModules();
  return (await import('../../../apps/gestor/app/_dev/estado')) as typeof import('../../../apps/gestor/app/_dev/estado');
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('andaime de estado do app cliente', () => {
  describe('em produção, o parâmetro é ignorado', () => {
    // O padrão em produção é o vazio desde 12/10/2026: o cheio é o dado de
    // exemplo, e um cliente de verdade não pode ver números que não são dele.
    it('`?estado=erro` não renderiza a tela de erro', async () => {
      const { lerEstado } = await carregarCom('production');

      expect(lerEstado({ estado: 'erro' })).toBe('vazio');
      expect(lerEstado({ estado: 'cheio' })).toBe('vazio');
      expect(lerEstado({ estado: 'carregando' })).toBe('vazio');
    });

    it('o conteúdo do produto pede o cheio, e o parâmetro também não o muda', async () => {
      const { lerEstado } = await carregarCom('production');

      expect(lerEstado({ estado: 'erro' }, 'cheio')).toBe('cheio');
      expect(lerEstado({ estado: 'vazio' }, 'cheio')).toBe('cheio');
    });

    it('`?geracao=falhou` não simula queda de streaming', async () => {
      const { lerGeracao } = await carregarCom('production');

      expect(lerGeracao({ geracao: 'falhou' })).toBe('pronto');
      expect(lerGeracao({ geracao: 'indisponivel' })).toBe('pronto');
      expect(lerGeracao({ geracao: 'gerando' })).toBe('pronto');
    });
  });

  describe('fora de produção, o andaime funciona', () => {
    it('lê o estado da URL', async () => {
      const { lerEstado } = await carregarCom('development');

      expect(lerEstado({ estado: 'erro' })).toBe('erro');
      expect(lerEstado({ estado: 'vazio' })).toBe('vazio');
    });

    it('lê a geração da URL', async () => {
      const { lerGeracao } = await carregarCom('development');

      expect(lerGeracao({ geracao: 'falhou' })).toBe('falhou');
    });

    it('valor inventado cai no padrão, em vez de quebrar a página', async () => {
      const { lerEstado, lerGeracao } = await carregarCom('development');

      expect(lerEstado({ estado: 'explodido' })).toBe('cheio');
      expect(lerGeracao({ geracao: 'sei-la' })).toBe('pronto');
      expect(lerEstado({})).toBe('cheio');
    });

    /** Query param repetido chega como array; o primeiro vale. */
    it('aceita o parâmetro repetido sem engasgar', async () => {
      const { lerEstado } = await carregarCom('development');

      expect(lerEstado({ estado: ['vazio', 'erro'] })).toBe('vazio');
    });
  });

  describe('o gestor tem a mesma trava', () => {
    it('em produção, `?estado=erro` é ignorado', async () => {
      const { lerEstado } = await carregarGestorCom('production');

      expect(lerEstado({ estado: 'erro' })).toBe('cheio');
      expect(lerEstado({ estado: 'vazio' })).toBe('cheio');
    });

    it('fora de produção, o andaime funciona', async () => {
      const { lerEstado } = await carregarGestorCom('development');

      expect(lerEstado({ estado: 'erro' })).toBe('erro');
    });
  });
});
