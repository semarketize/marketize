'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Avatar, Icone, Moldura, type GrupoDeMenu } from '@marketize/ui';
import { Aprender, Avancar, Campanhas, Inicio, Negocio, Solicitacoes } from '@marketize/ui/icones';
import { CONTA_DEMO, SOLICITACOES } from '@marketize/fixtures';

/**
 * fluxo-e-navegacao.md §5.1 — cinco itens, um grupo só.
 *
 * A ordem é argumentada por posição serial, não por gosto: **Início** abre
 * porque é onde mora a ação pendente; **Aprender** fecha porque é retenção e
 * nunca pode competir com o caminho do dinheiro; o meio segue a ordem em que
 * a atenção do dono de negócio cai — resultado, depois pedido, depois
 * cadastro.
 *
 * Cinco itens dispensam cabeçalho de grupo: agrupar cinco coisas é ruído.
 *
 * Os ícones acompanham o rótulo e nunca o substituem (§1.9). Só Solicitações
 * leva contador: é o único item do cliente onde algo fica esperando por ele.
 */
const PENDENTES = SOLICITACOES.filter((s) => s.estado === 'pendente').length;

const GRUPOS: GrupoDeMenu[] = [
  {
    itens: [
      { rotulo: 'Início', href: '/', icone: Inicio },
      { rotulo: 'Campanhas', href: '/campanhas', icone: Campanhas },
      { rotulo: 'Solicitações', href: '/solicitacoes', icone: Solicitacoes, contador: PENDENTES },
      { rotulo: 'Meu negócio', href: '/negocio', icone: Negocio },
      { rotulo: 'Aprender', href: '/aprender', icone: Aprender },
    ],
  },
];

export function Menu({ children }: { children: ReactNode }) {
  const caminho = usePathname();

  return (
    <Moldura
      superficie="cliente"
      grupos={GRUPOS}
      caminhoAtual={caminho}
      Link={({ href, className, onClick, 'aria-current': paginaAtual, children: filhos }) => (
        // `exactOptionalPropertyTypes` recusa `onClick={undefined}`: o spread
        // condicional omite a prop em vez de passá-la vazia.
        <Link
          href={href}
          className={className}
          {...(paginaAtual ? { 'aria-current': paginaAtual } : {})}
          {...(onClick ? { onClick } : {})}
        >
          {filhos}
        </Link>
      )}
      rodape={<CardDeUsuario />}
    >
      {children}
    </Moldura>
  );
}

/**
 * §5.1 — conta, perfil e sair moram no card de usuário do rodapé, não no menu.
 *
 * É um link, não uma `<div>` com aparência de link: ele leva a algum lugar, e
 * a seta à direita promete isso. O realce no hover é borda, não sombra — card
 * não tem sombra (§1.7), então o que muda é o peso do limite.
 */
function CardDeUsuario() {
  return (
    <Link
      href="/negocio"
      className="group flex items-center gap-3 rounded-container border border-line p-3 transition-colors duration-(--movimento-rapido) ease-out hover:border-line-strong hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600"
    >
      <Avatar nome={CONTA_DEMO.nome} tamanho="md" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-apoio font-medium text-ink">{CONTA_DEMO.nome}</p>
        <p className="truncate text-micro text-muted">{CONTA_DEMO.segmento}</p>
      </div>

      <Icone
        de={Avancar}
        tamanho="acao"
        className="text-muted transition-transform duration-(--movimento-rapido) ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}
