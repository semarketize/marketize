import Link from 'next/link';
import { Icone, Logotipo, aparenciaDeBotao } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';

/**
 * fluxo-e-navegacao.md §10 — a 404 volta para a home da superfície, nomeando
 * o que não foi encontrado.
 *
 * Sobre a moldura escura, e este é o ponto: a versão anterior usava o fundo
 * claro do cliente. O §6 diz que o sinal de contexto não pode começar depois
 * do login; pelo mesmo motivo ele não pode sumir numa 404 — um operador que
 * erra o endereço e cai numa tela clara perde, justamente ali, a única pista
 * de qual das duas ferramentas está aberta.
 */
export default function NaoEncontrado() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-shell-dark px-6 py-12">
      <div className="w-full max-w-(--medida-largura-de-cartao)">
        <div className="mb-10 flex items-center gap-3">
          <Logotipo tom="branco" altura={34} />
          <span className="rounded-controle bg-paper/15 px-2 py-0.5 text-micro text-paper">
            Gestor
          </span>
        </div>

        <h1 className="text-titulo-de-pagina font-semibold text-paper">Essa página não existe</h1>
        <p className="mt-3 max-w-[58ch] text-corpo text-paper/70">
          O endereço que você abriu não corresponde a nenhuma tela do painel de operação. Pode ser
          um link antigo ou um erro de digitação.
        </p>

        <div className="mt-8">
          <Link href="/" className={aparenciaDeBotao({ variante: 'primaria', tamanho: 'lg' })}>
            <Icone de={Seguir} tamanho="acao" />
            Ir para a fila
          </Link>
        </div>
      </div>
    </div>
  );
}
