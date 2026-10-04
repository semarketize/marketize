import Link from 'next/link';
import { CabecalhoDePagina, Icone, aparenciaDeBotao } from '@marketize/ui';
import { Gerenciagram, Voltar } from '@marketize/ui/icones';
import { criativos } from '../../../../_dados/criativos';
import { Galeria } from './Galeria';

export const metadata = { title: 'Criativos · Marketize' };

/**
 * Rota própria, não mais uma seção dentro de `/configuracoes/negocio` — fluxo-e-navegacao.md
 * §3 já previa `/configuracoes/negocio/criativos` separada.
 *
 * A razão é de uso, não de organização: `/ativar` aponta para cá como um dos
 * três requisitos, e um requisito que leva ao meio de uma página longa faz a
 * pessoa procurar onde parou. Endereço próprio é o que permite mandar alguém
 * direto para o lugar certo.
 */
export default async function Criativos() {
  const PECAS = await criativos();

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/configuracoes/negocio"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Meu negócio
      </Link>

      <CabecalhoDePagina
        titulo="Criativos"
        descricao="Suas fotos e vídeos. Os anúncios usam o que já é seu, e o agente só propõe o que você aprovou."
        acao={
          /*
            A segunda das três origens do ADR-0012. Ela não entra na grade
            abaixo porque não é a mesma coisa: o que está aqui é arquivo seu,
            guardado por nós; o post continua no Instagram e nós guardamos só a
            referência. Misturar os dois na mesma grade prometeria que apagar
            daqui apaga de lá.
          */
          <Link href="/configuracoes/negocio/criativos/instagram" className={aparenciaDeBotao()}>
            <Icone de={Gerenciagram} tamanho="acao" />
            Usar um post do Instagram
          </Link>
        }
      />

      <Galeria criativos={PECAS} />
    </div>
  );
}
