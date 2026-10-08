/**
 * T0.13 — a senha do operador.
 *
 * As asserções são provocações, não leituras de código: cada caso tenta
 * quebrar uma propriedade e espera a recusa.
 *
 * `iteracoes` baixas aqui de propósito. As 600 mil de produção levariam
 * centenas de milissegundos por caso, e suíte lenta é suíte que ninguém roda.
 * O que os casos verificam é o formato e a comparação — não o custo.
 */
import { describe, expect, it } from 'vitest';
import {
  hashDeSenha,
  senhaConfere,
  valeReforcar,
  SenhaInvalida,
  FormatoDeHashDesconhecido,
  MINIMO_DE_CARACTERES,
} from '../src/senha';

const RAPIDO = { iteracoes: 1000 };

describe('o hash não devolve a senha', () => {
  it('não contém a senha em lugar nenhum do resultado', async () => {
    const hash = await hashDeSenha('senha-bem-secreta', RAPIDO);
    expect(hash).not.toContain('senha-bem-secreta');
  });

  it('grava algoritmo e custo no próprio hash', async () => {
    const hash = await hashDeSenha('senha-bem-secreta', RAPIDO);
    const [algoritmo, iteracoes] = hash.split('$');
    expect(algoritmo).toBe('pbkdf2');
    expect(Number(iteracoes)).toBe(1000);
  });

  it('a mesma senha gera hashes diferentes — o salt é por senha', async () => {
    const a = await hashDeSenha('senha-bem-secreta', RAPIDO);
    const b = await hashDeSenha('senha-bem-secreta', RAPIDO);
    expect(a).not.toBe(b);
    // E ainda assim as duas conferem: salt diferente, mesma senha.
    expect(await senhaConfere('senha-bem-secreta', a)).toBe(true);
    expect(await senhaConfere('senha-bem-secreta', b)).toBe(true);
  });
});

describe('conferir', () => {
  it('aceita a senha certa', async () => {
    const hash = await hashDeSenha('@Senha-de-teste1', RAPIDO);
    expect(await senhaConfere('@Senha-de-teste1', hash)).toBe(true);
  });

  it('recusa a senha errada', async () => {
    const hash = await hashDeSenha('@Senha-de-teste1', RAPIDO);
    expect(await senhaConfere('@Senha-de-teste2', hash)).toBe(false);
  });

  it('recusa senha vazia contra hash válido', async () => {
    const hash = await hashDeSenha('@Senha-de-teste1', RAPIDO);
    expect(await senhaConfere('', hash)).toBe(false);
  });

  it('é sensível a maiúsculas', async () => {
    const hash = await hashDeSenha('@Senha-de-teste1', RAPIDO);
    expect(await senhaConfere('@senha-de-teste1', hash)).toBe(false);
  });

  it('confere sob o custo gravado, não sob o de hoje', async () => {
    // Prova que subir ITERACOES_PADRAO não invalida hash antigo.
    const antigo = await hashDeSenha('@Senha-de-teste1', { iteracoes: 500 });
    expect(await senhaConfere('@Senha-de-teste1', antigo)).toBe(true);
  });
});

describe('recusa de entrada malformada', () => {
  it('senha curta não vira hash', async () => {
    await expect(hashDeSenha('curta', RAPIDO)).rejects.toThrow(SenhaInvalida);
  });

  it('o mínimo é o declarado', async () => {
    const limite = 'x'.repeat(MINIMO_DE_CARACTERES);
    await expect(hashDeSenha(limite.slice(1), RAPIDO)).rejects.toThrow(SenhaInvalida);
    await expect(hashDeSenha(limite, RAPIDO)).resolves.toBeTypeOf('string');
  });

  it('hash com número errado de partes é recusado', async () => {
    await expect(senhaConfere('qualquer', 'pbkdf2$1000$salt')).rejects.toThrow(
      FormatoDeHashDesconhecido,
    );
  });

  it('algoritmo desconhecido é recusado em vez de ignorado', async () => {
    await expect(senhaConfere('qualquer', 'md5$1$a$b')).rejects.toThrow(FormatoDeHashDesconhecido);
  });

  it('iterações não numéricas são recusadas', async () => {
    await expect(senhaConfere('qualquer', 'pbkdf2$muitas$a$b')).rejects.toThrow(
      FormatoDeHashDesconhecido,
    );
  });

  it('zero iterações é recusado — seria hash sem custo', async () => {
    await expect(senhaConfere('qualquer', 'pbkdf2$0$a$b')).rejects.toThrow(
      FormatoDeHashDesconhecido,
    );
  });
});

describe('reforço de custo', () => {
  it('hash feito com custo menor pede reforço', async () => {
    const antigo = await hashDeSenha('@Senha-de-teste1', { iteracoes: 1000 });
    expect(valeReforcar(antigo)).toBe(true);
  });

  it('hash no custo de produção não pede', () => {
    expect(valeReforcar('pbkdf2$600000$a$b')).toBe(false);
  });
});

/**
 * O único caso que roda o custo de produção.
 *
 * Os outros injetam iterações baixas para a suíte ser rápida, e isso deixaria
 * o caminho real sem nenhuma cobertura — o padrão poderia estar quebrado e
 * toda a suíte continuaria verde. Um caso, com folga de tempo, fecha o vão.
 */
describe('o custo padrão de produção', () => {
  it('hasheia e confere sem argumento nenhum', async () => {
    const hash = await hashDeSenha('senha-de-prova-do-custo-real');
    expect(hash.split('$')[1]).toBe('600000');
    expect(valeReforcar(hash)).toBe(false);
    expect(await senhaConfere('senha-de-prova-do-custo-real', hash)).toBe(true);
    expect(await senhaConfere('outra-senha-qualquer', hash)).toBe(false);
  }, 30_000);
});
