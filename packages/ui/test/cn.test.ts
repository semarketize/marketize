import { describe, expect, it } from 'vitest';
import { cn } from '../src/cn';

/**
 * O `cn` deixou de ser um `join(' ')` para resolver conflitos do Tailwind.
 * A troca tem um modo de falha específico e silencioso, e é ele que estes
 * testes existem para prender.
 */
describe('cn', () => {
  it('descarta o que for falso', () => {
    expect(cn('a', false, null, undefined, 'b')).toBe('a b');
  });

  /**
   * O caso que motivou a configuração.
   *
   * O `tailwind-merge` sem configuração resolve isto para `text-muted`: ele
   * não reconhece nenhum dos dois nomes, assume que disputam o mesmo eixo e
   * descarta o primeiro. Como quase todo componente aqui escreve tamanho e
   * cor de texto na mesma string, o padrão apagaria a tipografia da interface
   * inteira sem erro nenhum — só telas erradas.
   */
  it('mantém tamanho e cor de texto juntos, que são eixos diferentes', () => {
    expect(cn('text-corpo text-muted')).toBe('text-corpo text-muted');
    expect(cn('text-titulo-de-pagina text-ink')).toBe('text-titulo-de-pagina text-ink');
  });

  it('resolve dois tamanhos de texto pelo último', () => {
    expect(cn('text-corpo', 'text-apoio')).toBe('text-apoio');
  });

  it('resolve duas cores de texto pelo último', () => {
    expect(cn('text-ink', 'text-muted')).toBe('text-muted');
  });

  it('resolve raio, fundo e sombra pelo último', () => {
    expect(cn('rounded-campo', 'rounded-controle')).toBe('rounded-controle');
    expect(cn('bg-mist', 'bg-signal-600')).toBe('bg-signal-600');
    expect(cn('shadow-dropdown', 'shadow-modal')).toBe('shadow-modal');
  });

  /**
   * A razão de existir da mudança: com `join`, o `className` de fora empilhava
   * em vez de sobrescrever, e quem decidia era a ordem no CSS gerado — não
   * quem chamou o componente.
   */
  it('deixa o className de fora vencer o padrão do componente', () => {
    const padraoDoBotaoPrimario = 'rounded-controle bg-signal-600 text-paper';
    expect(cn(padraoDoBotaoPrimario, 'bg-mist')).toBe('rounded-controle text-paper bg-mist');
  });

  /**
   * Os padrões do Tailwind continuam apagados no `@theme` (`--breakpoint-*:
   * initial`), então `md:` não existe como variante. Mas o `cn` é só uma
   * função de string: ele não sabe disso e não deve fingir que sabe. Quem
   * impede `md:` é o CSS gerado, não este arquivo.
   */
  it('não tenta validar variantes — isso é trabalho do @theme', () => {
    expect(cn('amplo:flex', 'amplo:grid')).toBe('amplo:grid');
  });
});
