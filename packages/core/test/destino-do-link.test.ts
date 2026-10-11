import { describe, expect, it } from 'vitest';
import { destinoDoLink } from '../src/conversa';

describe('destinoDoLink', () => {
  it('leva à tela pedida, quando ela está na lista', () => {
    expect(destinoDoLink('/plano/estrategico')).toBe('/plano/estrategico');
  });

  it.each([
    ['//outro-site.com', 'redirecionamento para outro domínio'],
    ['https://outro-site.com', 'URL absoluta'],
    ['/plano/estrategico/../../configuracoes/conta', 'caminho que escapa da lista'],
    ['/\\outro-site.com', 'barra invertida que o navegador trata como barra'],
    ['', 'vazio'],
  ])('%j cai na raiz (%s)', (pedido) => {
    expect(destinoDoLink(pedido)).toBe('/');
  });

  it('sem destino, a raiz', () => {
    expect(destinoDoLink(null)).toBe('/');
    expect(destinoDoLink(undefined)).toBe('/');
  });
});
