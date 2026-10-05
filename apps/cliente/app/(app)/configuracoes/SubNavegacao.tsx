'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icone, cn } from '@marketize/ui';
import { Conexao, Fee, Negocio, Pessoa, Solicitacoes } from '@marketize/ui/icones';
import type { LucideIcon } from '@marketize/ui/icones';

/**
 * A navegação de segundo nível de Configurações.
 *
 * **Links, não abas.** `Abas` existe no sistema e seria mais curto, mas troca
 * painel por estado — e cada seção daqui é um endereço que precisa sobreviver
 * a um refresh e caber num link mandado por e-mail ("suas cobranças estão
 * aqui"). O §5.3 fixa o padrão de segundo nível como navegação de rota, e é
 * por isso.
 *
 * **Ordem.** Perfil primeiro porque é o que a palavra "configurações" promete.
 * Negócio em segundo, e é a seção mais pesada das cinco: desde 22/09/2026 ela
 * saiu do menu lateral e passou a morar aqui, então esta barra é o único
 * caminho até ela — enterrá-la no fim da lista seria esconder o conteúdo que
 * alimenta todo o produto. Solicitações vem depois por ser a única seção com
 * coisa esperando resposta, e o que espera tem prioridade sobre o que só
 * informa. Conta de anúncios e Cobranças fecham — são consulta, não tarefa.
 */
type ItemDeConfiguracao = { rotulo: string; href: string; icone: LucideIcon; apoio: string };

const SECOES: ItemDeConfiguracao[] = [
  {
    rotulo: 'Perfil e conta',
    href: '/configuracoes',
    icone: Pessoa,
    apoio: 'Seus dados de acesso e os avisos',
  },
  {
    // "Meu negócio" e não "Negócio": é o nome que a tela usa no próprio
    // título e o que o produto vem chamando desde sempre. Encurtar aqui só
    // para casar com o tamanho dos vizinhos criaria dois nomes para a mesma
    // coisa — e é a barra que a pessoa lê antes de chegar no título.
    rotulo: 'Meu negócio',
    href: '/configuracoes/negocio',
    icone: Negocio,
    apoio: 'Produtos, serviços, site e logo',
  },
  {
    rotulo: 'Solicitações',
    href: '/configuracoes/solicitacoes',
    icone: Solicitacoes,
    apoio: 'Tudo que você já pediu',
  },
  {
    rotulo: 'Conta de anúncios',
    href: '/configuracoes/conta-de-anuncios',
    icone: Conexao,
    apoio: 'Conexões e teto de gasto',
  },
  {
    rotulo: 'Cobranças',
    href: '/configuracoes/cobrancas',
    icone: Fee,
    apoio: 'A taxa de gestão de cada mês',
  },
];

export function SubNavegacao() {
  const caminho = usePathname();

  return (
    <nav
      aria-label="Configurações"
      className="shrink-0 amplo:sticky amplo:top-8 amplo:w-60 amplo:self-start"
    >
      {/*
        Rola na horizontal abaixo do breakpoint e vira coluna acima dele. Um
        único `flex` com `amplo:flex-col` resolve os dois sem segundo
        breakpoint, que é o que o ADR-0008 pede.

        `-mx-4 px-4` no estreito para o item da ponta não encostar na borda da
        tela enquanto rola — sem isso o primeiro e o último ficam cortados no
        repouso e parecem desalinhados.
      */}
      <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 amplo:mx-0 amplo:flex-col amplo:overflow-visible amplo:px-0">
        {SECOES.map((secao) => {
          // Comparação exata, não `startsWith`: com prefixo, "Perfil e conta"
          // (`/configuracoes`) ficaria marcada como atual em todas as
          // subseções, e duas marcas de página atual ao mesmo tempo é o mesmo
          // que nenhuma.
          const atual = caminho === secao.href;

          return (
            <li key={secao.href}>
              <Link
                href={secao.href}
                {...(atual ? { 'aria-current': 'page' as const } : {})}
                className={cn(
                  'alvo-de-toque flex shrink-0 items-center gap-2.5 rounded-controle px-3 py-2.5',
                  'text-apoio whitespace-nowrap transition-colors duration-(--movimento-rapido) ease-out',
                  'foco-visivel amplo:whitespace-normal',
                  atual
                    ? 'bg-signal-100 font-medium text-signal-800'
                    : 'text-muted hover:bg-mist hover:text-ink',
                )}
              >
                {/* Ícone acompanha o rótulo, nunca o substitui (§1.9). */}
                <Icone de={secao.icone} tamanho="menu" className="shrink-0" />
                <span className="flex min-w-0 flex-col">
                  <span>{secao.rotulo}</span>
                  {/* O apoio só cabe na coluna; na fileira ele viraria uma
                      segunda linha que empurra a altura de toda a barra. */}
                  <span className="hidden text-micro font-normal text-muted amplo:block">
                    {secao.apoio}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
