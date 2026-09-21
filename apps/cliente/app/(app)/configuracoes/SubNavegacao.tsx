'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icone, cn } from '@marketize/ui';
import { Avancar, Conexao, Fee, Negocio, Pessoa, Solicitacoes } from '@marketize/ui/icones';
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
 * Solicitações logo depois: é a seção com coisa esperando resposta, e o que
 * espera tem prioridade sobre o que só informa. Conta de anúncios e Cobranças
 * fecham — são consulta, não tarefa.
 */
type ItemDeConfiguracao = { rotulo: string; href: string; icone: LucideIcon; apoio: string };

const SECOES: ItemDeConfiguracao[] = [
  {
    rotulo: 'Perfil e conta',
    href: '/configuracoes',
    icone: Pessoa,
    apoio: 'Seus dados, senha e avisos',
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
    apoio: 'O fee de cada mês',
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

      {/*
        A ponte para Meu negócio, e ela é deliberadamente diferente das outras.

        Meu negócio **não** é uma seção de configurações: é onde a pessoa
        cadastra produtos, serviços, site e logo — conteúdo que muda quando o
        negócio muda, e que os agentes leem antes de escrever qualquer anúncio.
        Isso tem frequência de uso semanal, e por isso continua no menu
        principal em vez de ficar dois níveis abaixo de um item de rodapé.

        Mas quem chega aqui procurando "onde eu edito os dados do meu negócio"
        precisa achar o caminho sem ter que adivinhar. Daí o item — separado
        por um filete e com a seta que anuncia que ele sai daqui, para a
        pessoa não estranhar quando esta barra desaparecer.
      */}
      <div className="mt-4 hidden border-t border-line pt-4 amplo:block">
        <Link
          href="/negocio"
          className={cn(
            'group flex items-center gap-2.5 rounded-controle px-3 py-2.5 text-apoio text-muted',
            'transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist hover:text-ink',
            'foco-visivel',
          )}
        >
          <Icone de={Negocio} tamanho="menu" className="shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span>Meu negócio</span>
            <span className="text-micro text-muted">Produtos, serviços, site e logo</span>
          </span>
          <Icone
            de={Avancar}
            tamanho="acao"
            className="shrink-0 transition-transform duration-(--movimento-rapido) ease-out group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </nav>
  );
}
