import Link from 'next/link';
import { CabecalhoDePagina, EstadoVazio, Icone, aparenciaDeBotao } from '@marketize/ui';
import type { LucideIcon } from '@marketize/ui/icones';
import { BotaoDeAjuda } from './PedirAjuda';

/**
 * A tela de uma funcionalidade que ainda não existe.
 *
 * O §4 diz que "vazio é convite" e que estado vazio sem saída é decoração. Uma
 * página que só escreve "em breve" é exatamente a decoração que a regra
 * rejeita: a pessoa clicou querendo fazer algo e sai sem ter feito nada.
 *
 * Por isso a tela tem três partes e a terceira é obrigatória: o que a
 * ferramenta vai fazer, o que dá para fazer **hoje** no lugar dela, e o botão
 * que leva a esse caminho. Numa agência operada por agentes, a resposta
 * honesta para "ainda não dá para gerar a imagem sozinho" é "peça e a gente
 * faz" — que é o produto funcionando, não um consolo.
 *
 * Nenhuma data é prometida. Prazo inventado em tela de "em breve" só cria uma
 * segunda decepção quando passa.
 *
 * **Sem a prévia esmaecida do `EstadoVazio`**, apesar de ela existir para isto
 * (ADR-0008 §3). A prévia mostra a *forma do que vai aparecer*, e funciona onde
 * essa forma é conhecida — a grade de criativos que ainda não foi enviada. Aqui
 * a forma é especulativa, e na revisão ela apareceu como blocos pálidos atrás
 * do texto num card baixo demais: virou ruído, que é exatamente o que o §4
 * chama de decoração.
 */
export function EmBreve({
  nome,
  promessa,
  enquantoIsso,
  icone,
}: {
  nome: string;
  promessa: string;
  enquantoIsso: string;
  icone: LucideIcon;
}) {
  return (
    <div className="flex flex-col gap-8">
      <CabecalhoDePagina titulo={nome} descricao={promessa} />

      <EstadoVazio
        titulo="Esta ferramenta ainda está sendo construída"
        descricao={enquantoIsso}
        acao={
          <div className="flex flex-wrap items-center gap-3">
            {/* O pedido já sai dizendo de qual ferramenta a pessoa veio — é
                a informação mais útil para quem vai atender, e ela não
                precisa digitá-la. */}
            <BotaoDeAjuda sobre={`Ferramenta ainda não disponível: ${nome}`}>
              Pedir para a equipe
            </BotaoDeAjuda>
            <Link href="/" className={aparenciaDeBotao({ variante: 'fantasma' })}>
              Voltar ao início
            </Link>
          </div>
        }
      />

      <p className="flex items-start gap-2.5 text-apoio text-muted">
        <Icone de={icone} tamanho="inline" className="mt-0.5 shrink-0" />
        <span className="max-w-[62ch]">
          Quando ficar pronta, ela aparece aqui mesmo — o item no menu deixa de trazer você para
          esta tela e passa a abrir a ferramenta.
        </span>
      </p>
    </div>
  );
}
