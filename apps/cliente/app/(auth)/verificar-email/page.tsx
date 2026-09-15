import { Botao, Card, Icone } from '@marketize/ui';
import { Email } from '@marketize/ui/icones';
import { MolduraDeAutenticacao } from '../Moldura';
import { CaminhoAteAPrimeiraCampanha } from '../CaminhoAteAPrimeiraCampanha';

export const metadata = { title: 'Verificar e-mail · Marketize' };

/**
 * Estado `cadastrada` (fluxo-e-navegacao.md §1). Tela de verdade, não
 * spinner: a pessoa precisa saber exatamente o que fazer para destravar, e o
 * que fazer quando o e-mail não chega — que é o desfecho mais comum aqui.
 *
 * O painel ao lado é o que tira esta tela da condição de beco sem saída. Sem
 * ele, a pessoa vê uma espera; com ele, vê que já andou um passo e faltam
 * três. É o mesmo caminho de `/criar-conta`, um passo adiante — nada aqui é
 * inventado para preencher a coluna.
 */
export default function VerificarEmail() {
  return (
    <MolduraDeAutenticacao painel={<CaminhoAteAPrimeiraCampanha passo={2} />}>
      <div className="mb-6">
        <h1 className="text-titulo-de-pagina font-semibold text-ink">Confirme seu e-mail</h1>
        <p className="mt-3 max-w-[62ch] text-corpo text-muted">
          Mandamos um link de confirmação. Abra o e-mail e clique nele — sua conta destrava na hora.
        </p>
      </div>

      <Card className="flex flex-col gap-4">
        {/*
          O ícone aqui não decora: ele diz para onde a pessoa tem de ir agora,
          que é para fora deste site. Decorativo mesmo assim — o texto ao lado
          carrega a informação inteira.
        */}
        <p className="flex items-start gap-2.5 text-corpo text-ink">
          <Icone de={Email} tamanho="inline" className="mt-1 text-signal-600" />
          <span className="max-w-[52ch]">
            Procure por uma mensagem da Marketize na sua caixa de entrada.
          </span>
        </p>

        <Botao variante="primaria" tamanho="lg" className="self-start">
          Reenviar o e-mail
        </Botao>

        <p className="text-apoio text-muted">
          Não chegou em alguns minutos? Confira a caixa de spam. O reenvio libera a cada 60
          segundos.
        </p>
      </Card>
    </MolduraDeAutenticacao>
  );
}
