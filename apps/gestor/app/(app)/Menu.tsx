'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { KillSwitch, Moldura, type GrupoDeMenu } from '@marketize/ui';
import {
  AtividadeDeAgente,
  Auditoria,
  Autonomia,
  Cursos,
  Contas,
  Fila,
  Usuarios,
} from '@marketize/ui/icones';
import { SOLICITACOES } from '@marketize/fixtures';

/**
 * fluxo-e-navegacao.md §5.2 — seis itens em dois grupos.
 *
 * A ordem é argumentada:
 *
 *   Fila abre porque é o único item com promessa de tempo atrelada
 *   (mediana < 4h úteis). Primazia para o que tem prazo.
 *
 *   Auditoria fecha porque é o item que se procura deliberadamente e quase
 *   sempre sob pressão — sob estresse a última posição é a mais rápida de
 *   varrer.
 *
 *   Autonomia fica enterrada no meio de propósito: é a configuração mais
 *   perigosa e a menos frequente, e a posição de menor recall significa
 *   menos toque acidental.
 *
 * Dois grupos, não seis itens soltos, porque a fronteira Operação /
 * Administração é real: o operador vive no primeiro, o administrador entra
 * no segundo.
 *
 * Só a Fila leva contador. É o único item onde algo espera por alguém, e
 * contador em item sem trabalho acumulado treina o olho a ignorá-los.
 */
const ABERTAS = SOLICITACOES.filter((s) => s.estado === 'pendente').length;

const GRUPOS: GrupoDeMenu[] = [
  {
    titulo: 'Operação',
    itens: [
      { rotulo: 'Fila', href: '/', icone: Fila, contador: ABERTAS },
      { rotulo: 'Contas', href: '/contas', icone: Contas },
      { rotulo: 'Atividade dos agentes', href: '/atividade', icone: AtividadeDeAgente },
    ],
  },
  {
    titulo: 'Administração',
    itens: [
      { rotulo: 'Usuários', href: '/usuarios', icone: Usuarios },
      // Cursos entra na posição 2 — frequente, mas não urgente. As duas
      // âncoras do grupo não se mexem: Usuários abre, Auditoria fecha porque
      // é procurada sob pressão, e Autonomia continua enterrada no meio por
      // ser a configuração mais perigosa e menos frequente.
      { rotulo: 'Cursos', href: '/cursos', icone: Cursos },
      { rotulo: 'Autonomia', href: '/autonomia', icone: Autonomia },
      { rotulo: 'Auditoria', href: '/auditoria', icone: Auditoria },
    ],
  },
];

export function Menu({ children }: { children: ReactNode }) {
  const caminho = usePathname();
  const [interrompido, setInterrompido] = useState(false);

  return (
    <Moldura
      superficie="gestor"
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
      rodape={
        // O KillSwitch não é item de navegação: é parte da moldura, com o
        // estado sempre legível (design-system.md §7).
        <KillSwitch
          interrompido={interrompido}
          alvo="em todas as contas"
          onAlternar={setInterrompido}
        />
      }
    >
      {children}
    </Moldura>
  );
}
