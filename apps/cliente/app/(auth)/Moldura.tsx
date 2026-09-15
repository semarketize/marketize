import type { ReactNode } from 'react';
import { Logotipo, cn } from '@marketize/ui';

/**
 * A moldura das telas de entrada — docs/design-system.md §6 e §1.11.
 *
 * Sem navegação: quem não entrou não tem para onde ir. É a única tela em que
 * a marca aparece com espaço, então ela abre a página e é a linha mais alta
 * da hierarquia antes do título.
 *
 * O formulário fica **sempre na mesma largura e na mesma posição**, com ou sem
 * painel. Ir de entrar para criar conta não pode mover os campos de lugar: a
 * pessoa que erra a senha e troca de tela reencontra o mesmo alvo.
 *
 * Tudo alinhado à esquerda, inclusive dentro do cartão: formulário
 * centralizado obriga o olho a reencontrar o início de cada campo.
 */
export function MolduraDeAutenticacao({
  painel,
  children,
}: {
  /**
   * Conteúdo da coluna da direita. Ausente em quem já tem conta — ali a tela
   * é uma coluna só, e mais rápida por isso.
   */
  painel?: ReactNode;
  children: ReactNode;
}) {
  const temPainel = painel !== undefined;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-12">
      <div
        className={cn('w-full', temPainel ? 'max-w-[920px]' : 'max-w-(--medida-largura-de-cartao)')}
      >
        {/*
          Maior do que na sidebar (30px): aqui a marca tem a coluna inteira, e
          é o único momento em que ela é apresentada em vez de apenas estar
          presente.
        */}
        <Logotipo altura={34} className="mb-10" />

        {temPainel ? (
          <div className="grid gap-10 amplo:grid-cols-[minmax(0,var(--medida-largura-de-cartao))_minmax(0,1fr)] amplo:gap-16">
            <div className="min-w-0">{children}</div>

            {/*
              Filete em vez de superfície tingida. `signal-50` é a superfície
              de conteúdo de IA (§1.2 e §4) — usá-la como fundo decorativo
              gastaria o sinal que existe para dizer "isto veio da máquina".
              A divisão é estrutura, e estrutura se desenha com linha.

              No celular a ordem é formulário primeiro: o painel explica, mas
              quem chegou aqui veio agir.
            */}
            <div className="min-w-0 border-t border-line pt-10 amplo:border-t-0 amplo:border-l amplo:border-line amplo:pt-0 amplo:pl-16">
              {painel}
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
