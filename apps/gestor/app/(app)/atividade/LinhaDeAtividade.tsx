import Link from 'next/link';
import { Avatar, Card, Icone, Selo, elo } from '@marketize/ui';
import { Automatico, Pendente, Rejeitado } from '@marketize/ui/icones';
import { CONTAS } from '@marketize/fixtures';
import { type EntradaDeAtividade } from '@marketize/core/dominio';

/**
 * Uma intenção de agente, como ela aparece nas duas telas que a mostram — a
 * global e a de dentro de uma conta.
 *
 * **Extraída para não divergir.** As duas respondem à mesma pergunta em
 * recortes diferentes, e a versão da conta nasceu copiando esta. Duas cópias
 * de uma linha que audita decisão de máquina sobre verba de cliente é como
 * uma delas para de mostrar o desfecho bloqueado no dia em que alguém mexer
 * só na outra.
 *
 * O desfecho decide ícone, selo e texto ao mesmo tempo — três sinais para a
 * mesma informação (§4). Aqui redundância não é excesso.
 */
/*
  O desfecho diz **quem** está esperando, não só que alguém está.

  Com os três níveis do ADR-0010, "aguardando aprovação" virou ambíguo: pode
  ser o cliente confirmando a verba de uma campanha que o agente criou, ou o
  operador decidindo uma exceção. São filas diferentes, com donos diferentes, e
  o operador que lê "aguardando" sem saber de quem vai procurar na dele.

  Aqui é sempre o cliente: o que espera operador não aparece nesta lista, vai
  para "Precisa de você".
*/
const DESFECHO = {
  executada: { icone: Automatico, tom: 'automatico' as const, texto: 'Executada automaticamente' },
  aguardando: { icone: Pendente, tom: 'pendente' as const, texto: 'Aguardando o cliente' },
  bloqueada: { icone: Rejeitado, tom: 'rejeitado' as const, texto: 'Não executa sozinha' },
};

export function LinhaDeAtividade({
  entrada,
  mostrarConta = true,
}: {
  entrada: EntradaDeAtividade;
  /**
   * Dentro do contexto de conta o nome já está na barra e na sidebar; repeti-lo
   * em cada uma das linhas gasta espaço para não dizer nada novo. E o link
   * "Abrir" levaria para onde a pessoa já está.
   */
  mostrarConta?: boolean;
}) {
  const conta = CONTAS.find((c) => c.id === entrada.contaId);
  const { icone, tom, texto } = DESFECHO[entrada.desfecho];

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Icone
          de={icone}
          tamanho="destaque"
          className={
            tom === 'automatico'
              ? 'text-signal-600'
              : tom === 'pendente'
                ? 'text-pendente'
                : 'text-rejeitado'
          }
        />

        <div className="min-w-0">
          <p className="text-titulo-de-card font-medium text-ink">{entrada.acao}</p>
          <p className="text-micro text-muted">
            {entrada.agente}
            {mostrarConta && conta !== undefined ? ` · ${conta.nome}` : ''}
          </p>
        </div>

        <span className="ml-auto text-micro text-muted">{entrada.quando}</span>
      </div>

      <Selo tom={tom}>{texto}</Selo>

      <p className="max-w-[68ch] text-corpo text-muted">{entrada.detalhe}</p>

      {mostrarConta && conta !== undefined ? (
        <div className="flex items-center gap-3">
          <Avatar nome={conta.nome} tamanho="sm" />
          <Link href={`/contas/${conta.id}`} className={elo}>
            Abrir {conta.nome}
          </Link>
        </div>
      ) : null}
    </Card>
  );
}
