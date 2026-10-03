import Link from 'next/link';
import { Alerta, aparenciaDeBotao } from '@marketize/ui';
import { MolduraDeAutenticacao } from '../../Moldura';
import { conferirCodigoDeEntrada } from '../../../_dados/entrar';

export const metadata = { title: 'Entrar · Marketize' };

/**
 * Onde o link de entrada aterrissa.
 *
 * **O código é conferido de verdade, e a tela não finge que você entrou.** A
 * sessão depende do port de auth (T0.11); até ele existir, não há o que trocar
 * pelo código — e queimá-lo gastaria o link da pessoa sem dar nada em troca.
 *
 * Esta é a mesma honestidade de `MetodoDePagamento`: uma tela que dissesse
 * "bem-vindo de volta" sem sessão nenhuma faria quem testa concluir que a
 * entrada funciona. O caminho que de fato funciona hoje é a conversa, e é para
 * lá que ela aponta.
 *
 * Quando a T0.11 chegar, é aqui que `trocarLinkPorSessao` entra, e esta tela
 * vira um redirecionamento.
 */
const RECUSAS = {
  expirado:
    'Esse link venceu. Links valem 15 minutos, porque quem tiver o link entra no seu lugar.',
  ja_usado: 'Esse link já foi usado. Cada um funciona uma vez só.',
  inexistente: 'Não reconheci esse link. Talvez tenha sido copiado pela metade.',
  finalidade_errada:
    'Esse link é de outra coisa. Cada link serve para uma coisa só — é o que impede um link de cadastro abrir suas cobranças.',
} as const;

export default async function EntrarComCodigo({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const conferido = await conferirCodigoDeEntrada(codigo);

  return (
    <MolduraDeAutenticacao>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-titulo-de-pagina font-medium text-ink">
            {conferido.ok ? 'Seu link funciona' : 'Esse link não serve'}
          </h1>
          <p className="max-w-[52ch] text-corpo text-muted">
            {conferido.ok
              ? 'Confirmei o código. Só que a entrada pelo portal ainda está sendo ligada — por enquanto, tudo acontece na conversa.'
              : RECUSAS[conferido.motivo]}
          </p>
        </div>

        <Alerta tom="informacao">
          Volte para o WhatsApp e fale com o agente. É por lá que o produto funciona hoje — o portal
          entra como apoio, quando ele mandar o link de alguma tela.
        </Alerta>

        <div>
          <Link href="/entrar" className={aparenciaDeBotao()}>
            Pedir outro link
          </Link>
        </div>
      </div>
    </MolduraDeAutenticacao>
  );
}
