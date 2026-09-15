import Link from 'next/link';
import { CabecalhoDePagina, Icone } from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { Galeria } from './Galeria';

export const metadata = { title: 'Criativos · Marketize' };

/**
 * Rota própria, não mais uma seção dentro de `/negocio` — fluxo-e-navegacao.md
 * §3 já previa `/negocio/criativos` separada.
 *
 * A razão é de uso, não de organização: `/ativar` aponta para cá como um dos
 * três requisitos, e um requisito que leva ao meio de uma página longa faz a
 * pessoa procurar onde parou. Endereço próprio é o que permite mandar alguém
 * direto para o lugar certo.
 */
export default function Criativos() {
  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/negocio"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600"
      >
        <Icone de={Voltar} tamanho="acao" />
        Meu negócio
      </Link>

      <CabecalhoDePagina
        titulo="Criativos"
        descricao="Suas fotos e vídeos. Os anúncios usam o que já é seu, e o agente só propõe o que você aprovou."
      />

      <Galeria />
    </div>
  );
}
