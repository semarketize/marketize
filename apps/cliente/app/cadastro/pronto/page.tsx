import { Alerta, Logotipo } from '@marketize/ui';
import { abrirSessao } from '../../_dados/sessao';
import { nomeDaSessao } from '../../_dados/cadastro';

export const metadata = { title: 'Cadastro concluído · Marketize' };

/**
 * O fim do caminho é a conversa, não o portal.
 *
 * Rota própria, e não um estado da tela anterior: gravar o cookie da sessão
 * re-renderiza a rota, e a tela de cadastro conferiria de novo um código que
 * ela mesma acabou de queimar. Redirecionar depois de escrever é o que o
 * App Router pede, e aqui ele também resolve isso.
 *
 * A sessão **existe** — quem provou ser dono do número está autenticado. Mas
 * mandar a pessoa "explorar o painel" agora seria levá-la para onde ela não
 * ia: o produto mora no WhatsApp, e o painel é destino de link (ADR-0013).
 */
export default async function Pronto() {
  const sessao = await abrirSessao();
  const nome = sessao === undefined ? undefined : await nomeDaSessao(sessao.userId);
  const primeiro = nome?.trim().split(/\s+/)[0];

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-6 py-12">
      <div className="flex w-full max-w-(--medida-largura-de-cartao) flex-col gap-6">
        <Logotipo altura={30} />

        <div className="flex flex-col gap-2">
          <h1 className="text-titulo-de-pagina font-semibold text-ink">
            {primeiro === undefined ? 'Pronto!' : `Pronto, ${primeiro}!`}
          </h1>
          <p className="text-corpo text-muted">
            Seu cadastro está feito. Volte para a conversa no WhatsApp — já respondi por lá, e a
            gente continua de onde parou.
          </p>
        </div>

        <Alerta tom="informacao">
          Você não precisa guardar senha nenhuma. Quando eu precisar te mostrar alguma coisa, mando
          o link.
        </Alerta>
      </div>
    </div>
  );
}
