import type { ReactNode } from 'react';
import type { LucideIcon } from '../icones';

export type ItemDeMenu = {
  rotulo: string;
  href: string;
  /**
   * §1.9 — acompanha o rótulo, nunca o substitui.
   *
   * Opcional no tipo porque o menu tem de continuar funcionando sem ele: um
   * item sem ícone fica desalinhado, o que é feio, enquanto um ícone sem
   * rótulo ficaria ambíguo, o que é inacessível. A falha barata é a preferível.
   */
  icone?: LucideIcon;
  /**
   * Contador de pendências. Só onde a espera custa — a fila do gestor,
   * solicitações do cliente. Em item sem trabalho acumulado, vira enfeite e
   * treina o olho a ignorar contadores justamente onde eles importam.
   */
  contador?: number;
  /**
   * Anuncia uma funcionalidade que ainda não existe.
   *
   * O §5.1 avisa que "item de menu morto ensina a pessoa a ignorar o menu", e
   * um link que leva a lugar nenhum é exatamente isso. Marcado assim, o item
   * deixa de ser link: não recebe clique, não recebe Tab e diz **em texto** que
   * ainda não chegou. Ele continua ocupando lugar na lista de propósito — é um
   * anúncio deliberado do que vem, não um destino.
   *
   * O `href` continua obrigatório mesmo aqui: documenta para onde o item vai
   * quando existir, e serve de chave estável na lista. No dia em que a tela
   * existir, some esta linha e o item vira link — a mudança é uma palavra.
   */
  emBreve?: boolean;
};

export type GrupoDeMenu = {
  /**
   * Ausente no primeiro grupo, de propósito.
   *
   * O que a pessoa usa todo dia não precisa de rótulo de categoria — quatro
   * itens no topo se leem de uma vez (§Hick e Miller). O título passa a valer
   * a partir do segundo grupo, quando a lista cresce o bastante para que a
   * pessoa precise de um mapa em vez de uma lista.
   */
  titulo?: string;
  itens: ItemDeMenu[];
};

export type Superficie = 'cliente' | 'gestor';

/** O Link do framework entra por injeção — o design system não conhece o Next. */
export type ComponenteDeLink = (props: {
  href: string;
  className?: string;
  onClick?: () => void;
  'aria-current'?: 'page';
  children: ReactNode;
}) => ReactNode;

/** Ativo por prefixo, com a home exigindo igualdade — senão `/` casaria com tudo. */
export function itemAtivo(href: string, caminho: string): boolean {
  return href === '/' ? caminho === '/' : caminho === href || caminho.startsWith(`${href}/`);
}
