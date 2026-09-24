/**
 * A moldura carrega três regras de navegação que quebram em silêncio: o item
 * ativo, a gaveta do gestor e a posição do KillSwitch.
 */
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Moldura } from '../src/componentes/Superficie';
import {
  hrefAtivo,
  itemAtivo,
  type ComponenteDeLink,
  type GrupoDeMenu,
} from '../src/componentes/menu-tipos';

/**
 * Espelha o que um adapter real precisa fazer: repassar tudo que a Moldura
 * entrega. Esquecer uma prop aqui é o mesmo erro que um app cometeria — e foi
 * exatamente o que aconteceu quando o `aria-current` foi adicionado.
 */
const LinkSimples = ({ href, children, ...resto }: Parameters<ComponenteDeLink>[0]) => (
  <a href={href} {...resto}>
    {children}
  </a>
);

const MENU_DO_CLIENTE: GrupoDeMenu[] = [
  {
    itens: [
      { rotulo: 'Início', href: '/' },
      { rotulo: 'Campanhas', href: '/campanhas' },
    ],
  },
];

const MENU_DO_GESTOR: GrupoDeMenu[] = [
  { titulo: 'Operação', itens: [{ rotulo: 'Fila', href: '/' }] },
  { titulo: 'Administração', itens: [{ rotulo: 'Auditoria', href: '/auditoria' }] },
];

/** O cliente depois de ganhar a categoria "Marketize Tools" — dois grupos. */
const MENU_DO_CLIENTE_COM_CATEGORIA: GrupoDeMenu[] = [
  { itens: [{ rotulo: 'Início', href: '/' }] },
  {
    titulo: 'Marketize Tools',
    itens: [{ rotulo: 'Gerador de imagens', href: '/ferramentas/imagens' }],
  },
];

describe('itemAtivo', () => {
  it('a home só é ativa em igualdade — por prefixo, `/` casaria com tudo', () => {
    expect(itemAtivo('/', '/')).toBe(true);
    expect(itemAtivo('/', '/campanhas')).toBe(false);
  });

  it('as demais são ativas também nas rotas filhas', () => {
    expect(itemAtivo('/campanhas', '/campanhas')).toBe(true);
    expect(itemAtivo('/campanhas', '/campanhas/abc-123')).toBe(true);
  });

  it('não confunde prefixo de palavra com rota filha', () => {
    // `/contas` não pode ativar quando a rota é `/contas-antigas`.
    expect(itemAtivo('/contas', '/contas-antigas')).toBe(false);
  });
});

/**
 * O menu de dentro de uma conta contém o pai e os filhos ao mesmo tempo —
 * "Visão geral" é `/contas/{id}` e "Autonomia" é `/contas/{id}/autonomia`. Por
 * prefixo os dois casam, e a sidebar acendia os dois de uma vez.
 *
 * Dois itens com `aria-current="page"` é pior que nenhum: o leitor de tela
 * anuncia duas páginas atuais e o olho não sabe qual é verdade.
 */
describe('hrefAtivo — o mais específico vence', () => {
  const menuDaConta: GrupoDeMenu[] = [
    {
      titulo: 'Padaria Souza',
      itens: [
        { rotulo: 'Visão geral', href: '/contas/padaria-souza' },
        { rotulo: 'Campanhas', href: '/contas/padaria-souza/campanhas' },
        { rotulo: 'Autonomia', href: '/contas/padaria-souza/autonomia' },
      ],
    },
  ];

  it('numa rota filha, só a filha fica ativa', () => {
    expect(hrefAtivo(menuDaConta, '/contas/padaria-souza/autonomia')).toBe(
      '/contas/padaria-souza/autonomia',
    );
  });

  it('na raiz, a raiz fica ativa', () => {
    expect(hrefAtivo(menuDaConta, '/contas/padaria-souza')).toBe('/contas/padaria-souza');
  });

  it('fora do menu, nenhum item fica ativo', () => {
    expect(hrefAtivo(menuDaConta, '/usuarios')).toBeUndefined();
  });

  it('a home continua exigindo igualdade dentro da lista', () => {
    const global: GrupoDeMenu[] = [
      { titulo: 'Operação', itens: [{ rotulo: 'Fila', href: '/' }] },
    ];
    expect(hrefAtivo(global, '/')).toBe('/');
    expect(hrefAtivo(global, '/contas')).toBeUndefined();
  });
});

describe('Moldura', () => {
  it('marca o item da rota atual como página corrente', () => {
    render(
      <Moldura
        superficie="cliente"
        grupos={MENU_DO_CLIENTE}
        caminhoAtual="/campanhas"
        Link={LinkSimples}
      >
        <p>conteúdo</p>
      </Moldura>,
    );

    // A pílula azul é a pista para quem enxerga. `aria-current="page"` é a
    // mesma informação para quem não enxerga — sem ele, o estado ativo seria
    // transmitido só por cor, que o projeto proíbe.
    for (const link of screen.getAllByRole('link', { name: 'Campanhas' })) {
      expect(link).toHaveAttribute('aria-current', 'page');
    }
    for (const link of screen.getAllByRole('link', { name: 'Início' })) {
      expect(link).not.toHaveAttribute('aria-current');
    }
  });

  it('o skip link é o primeiro elemento focável da página', async () => {
    render(
      <Moldura superficie="cliente" grupos={MENU_DO_CLIENTE} caminhoAtual="/" Link={LinkSimples}>
        <p>conteúdo</p>
      </Moldura>,
    );

    await userEvent.tab();

    expect(screen.getByRole('link', { name: 'Pular para o conteúdo' })).toHaveFocus();
  });

  it('o skip link aponta para o main, e o main aceita foco', () => {
    render(
      <Moldura superficie="cliente" grupos={MENU_DO_CLIENTE} caminhoAtual="/" Link={LinkSimples}>
        <p>conteúdo</p>
      </Moldura>,
    );

    expect(screen.getByRole('link', { name: 'Pular para o conteúdo' })).toHaveAttribute(
      'href',
      '#conteudo',
    );
    // Sem tabindex, o main recebe o link mas não recebe o foco — e o skip
    // link vira decoração.
    expect(screen.getByRole('main')).toHaveAttribute('id', 'conteudo');
    expect(screen.getByRole('main')).toHaveAttribute('tabindex', '-1');
  });

  it('a gaveta do gestor nasce fechada e fora da ordem de tabulação', () => {
    render(
      <Moldura superficie="gestor" grupos={MENU_DO_GESTOR} caminhoAtual="/" Link={LinkSimples}>
        <p>conteúdo</p>
      </Moldura>,
    );

    const gatilho = screen.getByRole('button', { name: 'Menu' });
    expect(gatilho).toHaveAttribute('aria-expanded', 'false');
  });

  it('abrir e fechar a gaveta anuncia o estado', async () => {
    render(
      <Moldura superficie="gestor" grupos={MENU_DO_GESTOR} caminhoAtual="/" Link={LinkSimples}>
        <p>conteúdo</p>
      </Moldura>,
    );

    const gatilho = screen.getByRole('button', { name: 'Menu' });
    await userEvent.click(gatilho);

    const fechar = screen.getByRole('button', { name: 'Fechar menu' });
    expect(fechar).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(fechar);
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('navegar pela gaveta a fecha — senão ela cobre a tela que a pessoa foi ver', async () => {
    render(
      <Moldura superficie="gestor" grupos={MENU_DO_GESTOR} caminhoAtual="/" Link={LinkSimples}>
        <p>conteúdo</p>
      </Moldura>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));

    const gaveta = document.getElementById('gaveta-de-navegacao');
    expect(gaveta).not.toBeNull();
    await userEvent.click(within(gaveta as HTMLElement).getByRole('link', { name: 'Auditoria' }));

    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('o KillSwitch fica fora da gaveta — fluxo-e-navegacao.md §12', () => {
    render(
      <Moldura
        superficie="gestor"
        grupos={MENU_DO_GESTOR}
        caminhoAtual="/"
        Link={LinkSimples}
        rodape={<button type="button">Interromper escrita</button>}
      >
        <p>conteúdo</p>
      </Moldura>,
    );

    const gaveta = document.getElementById('gaveta-de-navegacao');
    const controles = screen.getAllByRole('button', { name: 'Interromper escrita' });

    // Quem abre o painel gestor no celular está numa emergência. Enterrar o
    // controle de emergência atrás de um toque a mais é o erro exato a não
    // cometer — e é o tipo de coisa que uma refatoração de layout desfaz sem
    // ninguém perceber.
    for (const controle of controles) {
      expect(gaveta?.contains(controle)).toBe(false);
    }
  });
});

/**
 * A sidebar não acompanha a rolagem da página.
 *
 * Isto é conformidade, não estética: o §12 do `fluxo-e-navegacao.md` exige o
 * KillSwitch **sempre visível**, e antes desta correção ele subia junto com o
 * conteúdo — numa fila longa, quem precisava interromper a escrita dos agentes
 * tinha primeiro de rolar de volta ao topo.
 *
 * O happy-dom não calcula layout, então não dá para medir a posição aqui; o
 * comportamento foi verificado em navegador (sidebar parada após 473px de
 * rolagem). O que estes testes prendem é o contrato estrutural que produz esse
 * comportamento — e ele é exatamente o que se perde numa refatoração
 * distraída.
 */
describe('a sidebar fica fixa enquanto a página rola', () => {
  function sidebarDe(superficie: 'cliente' | 'gestor') {
    const { container } = render(
      <Moldura
        superficie={superficie}
        grupos={superficie === 'gestor' ? MENU_DO_GESTOR : MENU_DO_CLIENTE}
        caminhoAtual="/"
        Link={LinkSimples}
        rodape={<button type="button">Interromper escrita</button>}
      >
        <p>conteúdo</p>
      </Moldura>,
    );

    // A primeira `nav` é a do celular; a da sidebar é a que carrega a marca.
    const navs = [...container.querySelectorAll('nav[aria-label="Navegação principal"]')];
    const sidebar = navs.find((n) => n.className.includes('amplo:w-(--medida-sidebar)'));
    if (sidebar === undefined) throw new Error('sidebar do desktop não encontrada');
    return sidebar;
  }

  it('gruda no topo da janela em vez de rolar com o documento', () => {
    const sidebar = sidebarDe('gestor');

    expect(sidebar.className).toContain('amplo:sticky');
    expect(sidebar.className).toContain('amplo:top-0');
    // Sem altura própria e sem `self-start` ela herda a altura do documento
    // inteiro, e um elemento sticky do tamanho do contêiner nunca desliza.
    expect(sidebar.className).toContain('amplo:h-dvh');
    expect(sidebar.className).toContain('amplo:self-start');
  });

  /**
   * O rodapé é irmão da faixa rolável, não filho dela. Movê-lo para dentro
   * devolveria o KillSwitch à rolagem — desta vez a interna, que é ainda pior
   * porque some sem deixar pista.
   */
  it('mantém o rodapé fora da faixa que rola por dentro', () => {
    const sidebar = sidebarDe('gestor');
    const faixa = sidebar.querySelector('.overflow-y-auto');
    const rodape = screen.getAllByRole('button', { name: 'Interromper escrita' });

    expect(faixa).not.toBeNull();
    const dentroDaFaixa = rodape.filter((b) => faixa?.contains(b) === true);
    expect(dentroDaFaixa).toHaveLength(0);
  });

  it('deixa só a lista de itens rolar por dentro, quando a janela é baixa demais', () => {
    const sidebar = sidebarDe('cliente');
    const faixa = sidebar.querySelector('.overflow-y-auto');

    expect(faixa).not.toBeNull();
    // Em coluna flex o mínimo padrão é o tamanho do conteúdo: sem `min-h-0` a
    // faixa cresce em vez de rolar e empurra o rodapé para fora da janela.
    expect(faixa?.className).toContain('min-h-0');
  });

  /**
   * Quem decide fileira ou gaveta é o número de grupos, não a superfície.
   *
   * O §12 escrevia a regra como "cliente é fileira, gestor é gaveta", porque
   * na época o cliente tinha um grupo só. O argumento que o documento dá para
   * a gaveta do gestor é sobre grupos — a fileira achata os títulos, que são
   * justamente o mapa que fez a lista ser dividida. Quando o cliente ganhou
   * "Marketize Tools", caiu no mesmo caso.
   */
  describe('fileira ou gaveta, decidido pelo número de grupos', () => {
    it('um grupo só continua em fileira, sem botão de menu', () => {
      render(
        <Moldura superficie="cliente" grupos={MENU_DO_CLIENTE} caminhoAtual="/" Link={LinkSimples}>
          <p>conteúdo</p>
        </Moldura>,
      );

      expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
    });

    it('o cliente com categoria passa a usar gaveta, como o gestor', async () => {
      render(
        <Moldura
          superficie="cliente"
          grupos={MENU_DO_CLIENTE_COM_CATEGORIA}
          caminhoAtual="/"
          Link={LinkSimples}
        >
          <p>conteúdo</p>
        </Moldura>,
      );

      const menu = screen.getByRole('button', { name: 'Menu' });
      expect(menu).toHaveAttribute('aria-expanded', 'false');

      await userEvent.click(menu);
      expect(menu).toHaveAttribute('aria-expanded', 'true');
    });

    /**
     * O título é o que a fileira perdia. Sem ele a categoria vira um amontoado
     * de itens colados nos principais, e a divisão que motivou o grupo some
     * exatamente na tela onde o espaço é mais escasso.
     */
    /**
     * Assimetria deliberada: o rodapé do gestor é o KillSwitch, que o §12 exige
     * sempre visível e por isso fica fora da gaveta; o do cliente é
     * notificações e o card de conta, que não têm urgência nenhuma. Fora da
     * gaveta eles seriam ruído permanente na barra do celular — e sem entrar
     * nela, simplesmente não existiriam abaixo do breakpoint.
     */
    it('o rodapé do cliente entra na gaveta, em vez de sumir no celular', async () => {
      render(
        <Moldura
          superficie="cliente"
          grupos={MENU_DO_CLIENTE_COM_CATEGORIA}
          caminhoAtual="/"
          Link={LinkSimples}
          rodape={<p>Padaria Souza</p>}
        >
          <p>conteúdo</p>
        </Moldura>,
      );

      await userEvent.click(screen.getByRole('button', { name: 'Menu' }));

      const gaveta = document.getElementById('gaveta-de-navegacao');
      expect(within(gaveta as HTMLElement).getByText('Padaria Souza')).toBeInTheDocument();
    });

    it('a gaveta preserva o título da categoria', async () => {
      render(
        <Moldura
          superficie="cliente"
          grupos={MENU_DO_CLIENTE_COM_CATEGORIA}
          caminhoAtual="/"
          Link={LinkSimples}
        >
          <p>conteúdo</p>
        </Moldura>,
      );

      await userEvent.click(screen.getByRole('button', { name: 'Menu' }));

      const gaveta = document.getElementById('gaveta-de-navegacao');
      expect(within(gaveta as HTMLElement).getByText('Marketize Tools')).toBeInTheDocument();
    });
  });
});
