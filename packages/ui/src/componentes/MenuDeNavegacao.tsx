import { cn } from '../cn';
import { Icone } from './Icone';
import { Logotipo } from './Logotipo';
import { itemAtivo, type ComponenteDeLink, type GrupoDeMenu, type ItemDeMenu } from './menu-tipos';

/**
 * A lista de itens, usada nos dois lugares onde a navegação aparece: a
 * sidebar do desktop e a gaveta do celular. Existe separada para que os dois
 * não divirjam — a versão anterior tinha o item duplicado em dois trechos, e
 * duas cópias da mesma marcação sempre acabam com estilos diferentes.
 */
export function ListaDeGrupos({
  grupos,
  caminhoAtual,
  Link,
  escura,
  aoNavegar,
}: {
  grupos: GrupoDeMenu[];
  caminhoAtual: string;
  Link: ComponenteDeLink;
  escura: boolean;
  aoNavegar?: () => void;
}) {
  return (
    // O gap entre grupos mora aqui, e não no contêiner de fora: a gaveta do
    // celular não tem o mesmo invólucro da sidebar, e os grupos saíam colados.
    //
    // 16px e não 24: o título da categoria já separa os grupos por si: ele é a
    // fronteira. Com 24 o espaço somava ao título e a lista ficava esparramada,
    // que é o oposto do que uma categoria existe para fazer.
    <div className="flex flex-col gap-4">
      {grupos.map((grupo, indice) => (
        <div key={grupo.titulo ?? indice} className="flex flex-col gap-1">
          {grupo.titulo !== undefined ? (
            <p
              className={cn(
                'px-3 pt-1 pb-0.5 text-micro font-medium',
                escura ? 'text-paper/60' : 'text-muted',
              )}
            >
              {grupo.titulo}
            </p>
          ) : null}

          {grupo.itens.map((item) => (
            <ItemLink
              key={item.href}
              item={item}
              ativo={itemAtivo(item.href, caminhoAtual)}
              escura={escura}
              Link={Link}
              {...(aoNavegar !== undefined ? { aoNavegar } : {})}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ItemLink({
  item,
  ativo,
  escura,
  Link,
  aoNavegar,
}: {
  item: ItemDeMenu;
  ativo: boolean;
  escura: boolean;
  Link: ComponenteDeLink;
  aoNavegar?: () => void;
}) {
  const conteudo = (
    <>
      {/* §1.9 — acompanha o rótulo, nunca o substitui. Decorativo por isso. */}
      {item.icone !== undefined ? <Icone de={item.icone} tamanho="menu" /> : null}

      <span className="flex-1">{item.rotulo}</span>

      {item.contador !== undefined && item.contador > 0 ? (
        <Contador valor={item.contador} rotulo={item.rotulo} ativo={ativo} escura={escura} />
      ) : null}
    </>
  );

  // Densidade do menu, deliberadamente menor que a do conteúdo.
  //
  // O §1.4 fixa o corpo em 15px porque "o público é dono de restaurante, não
  // desenvolvedor" — e isso vale para o texto que se **lê**. Item de menu não
  // se lê, se reconhece: a pessoa mira um alvo que já sabe onde fica. Com nove
  // itens em duas categorias mais o rodapé, o corpo de 15px empurrava a lista
  // para além da janela em telas de 900px de altura.
  //
  // O que não encolhe é a área de acerto: `alvo-de-toque` mantém os 44px do §4
  // onde o ponteiro é grosso, então o item fica menor para o olho e continua do
  // mesmo tamanho para o dedo.
  const base = cn(
    'alvo-de-toque flex items-center gap-2.5 rounded-controle px-3 py-1.5 text-apoio',
    'transition-colors duration-(--movimento-rapido) ease-out',
  );

  if (item.emBreve === true) {
    // Não é link, e isso é o ponto: o §5.1 avisa que item de menu morto ensina
    // a pessoa a ignorar o menu. Um `<span>` não recebe clique nem Tab, então
    // ninguém é levado a um destino que não existe — e `aria-disabled` diz a
    // mesma coisa a quem navega por leitor de tela, que sem isso encontraria
    // um texto solto sem entender por que não reage.
    //
    // O aviso vai **embaixo** do rótulo, não ao lado, e isso foi medido e não
    // estimado: na sidebar de 248px, "Gerenciador de anúncios" com o marcador
    // ao lado pedia 334px e quebrava o nome da ferramenta em duas linhas. O
    // rótulo sozinho cabe em 226px, então descer o aviso devolve cada nome a
    // uma linha só e ainda tira cinco repetições da mesma etiqueta do campo de
    // visão.
    return (
      <span
        aria-disabled="true"
        className={cn(base, 'whitespace-nowrap', escura ? 'text-paper/50' : 'text-muted')}
      >
        {item.icone !== undefined ? <Icone de={item.icone} tamanho="menu" /> : null}

        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{item.rotulo}</span>
          <span className={cn('text-micro', escura ? 'text-paper/40' : 'text-muted')}>
            Em breve
          </span>
        </span>
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      // "Cor nunca transmite estado sozinha" (§4, WCAG 1.4.1). A pílula azul
      // é a pista para quem enxerga; `aria-current` é a mesma informação para
      // quem navega por leitor de tela, que anuncia "página atual".
      {...(ativo ? { 'aria-current': 'page' as const } : {})}
      {...(aoNavegar !== undefined ? { onClick: aoNavegar } : {})}
      className={cn(
        base,
        'whitespace-nowrap',
        'foco-visivel',
        ativo
          ? // Ativo em pílula, azul: azul é o que a pessoa pode acionar, e o
            // item ativo é um deles (§1.2).
            'bg-signal-600 font-medium text-paper'
          : escura
            ? 'text-paper/80 hover:bg-paper/10'
            : 'text-ink hover:bg-mist',
      )}
    >
      {conteudo}
    </Link>
  );
}
/**
 * O número precisa dizer de quê.
 *
 * Um "3" sozinho ao lado de "Fila" é claro para quem enxerga a posição e
 * ambíguo para quem ouve — o leitor de tela anunciaria "Fila 3", que tanto
 * pode ser três pendências quanto o terceiro item do menu. O rótulo acessível
 * resolve, e o número visível continua curto.
 */
function Contador({
  valor,
  rotulo,
  ativo,
  escura,
}: {
  valor: number;
  rotulo: string;
  ativo: boolean;
  escura: boolean;
}) {
  const excedeu = valor > 99;

  return (
    <span
      className={cn(
        'min-w-5 rounded-controle px-1.5 py-0.5 text-center text-micro font-medium tabular-nums',
        ativo
          ? 'bg-paper/20 text-paper'
          : escura
            ? 'bg-paper/15 text-paper'
            : 'bg-signal-100 text-signal-800',
      )}
    >
      <span aria-hidden>{excedeu ? '99+' : valor}</span>
      <span className="sr-only">
        {valor} {valor === 1 ? 'item pendente' : 'itens pendentes'} em {rotulo}
      </span>
    </span>
  );
}

/**
 * §6 — sinal permanente de contexto, em qualquer largura.
 *
 * O logotipo por extenso, não o símbolo: a moldura é o único lugar onde a
 * marca aparece durante o uso, e num print ou numa tela compartilhada o nome
 * escrito é o que remove a dúvida. O símbolo sozinho exigiria reconhecimento
 * prévio, que um cliente na primeira semana não tem.
 */
export function MarcaDaMoldura({
  superficie,
  altura = 20,
  className,
}: {
  superficie: 'cliente' | 'gestor';
  /**
   * Altura do logotipo em px. A largura acompanha pela proporção do arquivo.
   *
   * Existe porque os dois lugares que exibem a marca têm espaço muito
   * diferente: a sidebar do desktop tem 248px de largura e uma coluna inteira
   * para respirar, enquanto a barra do celular divide a linha com o botão de
   * menu a partir de 360px. Um valor só serviria mal aos dois — grande demais
   * espreme a barra, pequeno demais desperdiça a sidebar.
   */
  altura?: number;
  /** Espaçamento é decisão de quem compõe — a sidebar e a barra do celular
   * precisam de respiros diferentes abaixo da marca. */
  className?: string;
}) {
  const escura = superficie === 'gestor';

  return (
    // `flex-wrap` para o gestor: a 248px o logotipo maior e a pílula não cabiam
    // na mesma linha e a pílula descia. Com a sidebar em 264 os dois passaram a
    // caber, mas a quebra continua aqui como rede — se a fonte do sistema vier
    // maior ou o rótulo da superfície crescer, quebrar é melhor que encolher
    // qualquer um dos dois: o rótulo não pode ficar ilegível, e a marca é
    // justamente o que se quis destacar.
    <div className={cn('flex flex-wrap items-center gap-x-2 gap-y-1.5 amplo:px-3', className)}>
      <Logotipo tom={escura ? 'branco' : 'azul'} altura={altura} />
      {escura ? (
        // O rótulo da superfície é texto, não cor: quem abre as duas abas
        // lado a lado precisa distinguir sem depender do fundo escuro.
        <span className="rounded-controle bg-paper/15 px-2 py-0.5 text-micro text-paper">
          Gestor
        </span>
      ) : null}
    </div>
  );
}
