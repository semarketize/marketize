import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icone, Logotipo, elo } from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';

/**
 * A moldura dos documentos legais — termos e privacidade.
 *
 * **Grupo próprio, fora de `(app)` e de `(auth)`.** Estas páginas precisam
 * abrir para quem **não** está logado: o rodapé de `/entrar` linka para as
 * duas, e é lá que a pessoa clica antes de criar a conta. Dentro de `(app)`
 * elas herdariam o menu lateral e o botão de ajuda, que pressupõem sessão.
 *
 * Largura de leitura e nada mais. Documento jurídico é texto corrido longo, e
 * o §3 fixa a medida de linha porque linha larga faz o olho perder o começo da
 * seguinte — num texto que a pessoa já não quer ler, isso é o que a faz
 * desistir na primeira tela.
 */
export default function LayoutLegal({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-(--medida-largura-de-leitura) flex-wrap items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="rounded-campo foco-visivel">
            <Logotipo altura={28} />
          </Link>

          <Link
            href="/entrar"
            className="inline-flex items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
          >
            <Icone de={Voltar} tamanho="acao" />
            Voltar para a entrada
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-(--medida-largura-de-leitura) px-6 py-12">{children}</main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-(--medida-largura-de-leitura) flex-wrap items-center gap-x-6 gap-y-2 px-6 py-6 text-apoio text-muted">
          <Link href="/termos" className={elo}>
            Termos de uso
          </Link>
          <Link href="/privacidade" className={elo}>
            Política de privacidade
          </Link>
        </div>
      </footer>
    </div>
  );
}
