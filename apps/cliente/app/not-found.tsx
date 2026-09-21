import Link from 'next/link';
import { Elo, Icone, Logotipo, aparenciaDeBotao } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';

/**
 * fluxo-e-navegacao.md §10 — a 404 volta para a home da superfície, nomeando
 * o que não foi encontrado. Não pede desculpa e não é vaga: diz o que
 * aconteceu e o que fazer.
 *
 * Duas saídas, com pesos diferentes: o início resolve o caso comum (link
 * antigo, digitação), e a solicitação resolve o caso em que a pessoa esperava
 * encontrar algo que de fato não existe — que é uma informação que a equipe
 * quer receber, não um beco.
 */
export default function NaoEncontrado() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-mist px-6 py-12">
      <div className="w-full max-w-(--medida-largura-de-cartao)">
        <Logotipo altura={34} className="mb-10" />

        <h1 className="text-titulo-de-pagina font-semibold text-ink">Essa página não existe</h1>
        <p className="mt-3 max-w-[58ch] text-corpo text-muted">
          O endereço que você abriu não corresponde a nenhuma tela da Marketize. Pode ser um link
          antigo ou um erro de digitação.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-5">
          <Link href="/" className={aparenciaDeBotao({ variante: 'primaria', tamanho: 'lg' })}>
            <Icone de={Seguir} tamanho="acao" />
            Ir para o início
          </Link>

          <Elo href="/solicitacoes/nova">Pedir ajuda à equipe</Elo>
        </div>
      </div>
    </div>
  );
}
