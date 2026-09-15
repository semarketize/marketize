import type { ReactNode } from 'react';
import { Logotipo } from '@marketize/ui';

/**
 * A entrada do gestor usa a moldura escura desde antes da sessão.
 *
 * docs/design-system.md §6: o sinal de contexto não pode começar depois do
 * login. Se começasse, a tela mais parecida entre as duas superfícies seria
 * justamente a de entrar — que é onde a credencial errada é digitada.
 *
 * Uma coluna, sem painel explicativo. O operador é provisionado pela equipe e
 * já sabe o que é isto; o que ele precisa da tela é reconhecer, num relance,
 * que está no painel de operação e não no app do cliente.
 */
export default function LayoutDeAutenticacao({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-shell-dark px-6 py-12">
      <div className="w-full max-w-(--medida-largura-de-cartao)">
        <div className="mb-10 flex items-center gap-3">
          <Logotipo tom="branco" altura={34} />
          <span className="rounded-controle bg-paper/15 px-2 py-0.5 text-micro text-paper">
            Gestor
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
