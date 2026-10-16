import Link from 'next/link';
import { Avatar, Card, Icone, Selo, elo, type TomDeSelo } from '@marketize/ui';
import {
  Atencao,
  Automatico,
  Informacao,
  Pendente,
  Prazo,
  Rejeitado,
  type LucideIcon,
} from '@marketize/ui/icones';
import { type Conta, type EntradaDeAtividade } from '@marketize/core/dominio';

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
/*
  **Seis desfechos, e `sem_efeito` é o que não pode ser dobrado em `falhou`.**

  Os dois "não aconteceram", e aí termina a semelhança: "o cliente rejeitou o
  plano" é o produto funcionando, "a campanha não subiu" é alguém ter de
  olhar. Juntá-los faria a tela parecer cheia de erro num dia em que só houve
  cliente pensando — e o operador aprenderia a ignorar o vermelho, que é como
  um painel de supervisão morre.
*/
const DESFECHO = {
  executada: { icone: Automatico, tom: 'automatico' as const, texto: 'Executada automaticamente' },
  em_curso: { icone: Prazo, tom: 'pendente' as const, texto: 'Acontecendo agora' },
  aguardando: { icone: Pendente, tom: 'pendente' as const, texto: 'Aguardando o cliente' },
  sem_efeito: { icone: Informacao, tom: 'neutro' as const, texto: 'Não virou nada' },
  falhou: { icone: Atencao, tom: 'rejeitado' as const, texto: 'Não deu certo' },
  bloqueada: { icone: Rejeitado, tom: 'rejeitado' as const, texto: 'Não executa sozinha' },
} satisfies Record<
  EntradaDeAtividade['desfecho'],
  { icone: LucideIcon; tom: TomDeSelo; texto: string }
>;

/**
 * A cor do ícone, pareada com o tom do selo.
 *
 * Mapa e não `if` encadeado: com seis desfechos a cadeia passou de três
 * braços, e é aí que um deles começa a ficar sem cor no dia em que alguém
 * acrescenta o sétimo.
 */
const COR_DO_ICONE: Record<TomDeSelo, string> = {
  automatico: 'text-signal-600',
  pendente: 'text-pendente',
  aprovado: 'text-aprovado',
  rejeitado: 'text-rejeitado',
  neutro: 'text-muted',
};

export function LinhaDeAtividade({
  entrada,
  contas,
}: {
  entrada: EntradaDeAtividade;
  /**
   * A carteira indexada, para a linha nomear a própria conta.
   *
   * **Índice e não a conta já resolvida** porque o `exactOptionalPropertyTypes`
   * transforma `conta={mapa.get(id)}` em erro, e a volta era um IIFE dentro do
   * JSX em cada uma das três telas. Passar o índice tira isso de três lugares
   * e põe o `get` onde ele é barato.
   *
   * **Índice e não busca aqui** porque esta linha renderiza em lista, e uma
   * consulta por linha é o N+1 clássico — a tela global desenha dezenas delas.
   *
   * Omitir é o que antes se dizia com `mostrarConta={false}`: dentro do
   * contexto de conta o nome já está na barra e na sidebar, repeti-lo em cada
   * linha gasta espaço para não dizer nada novo, e o link "Abrir" levaria para
   * onde a pessoa já está.
   */
  contas?: ReadonlyMap<string, Conta>;
}) {
  const conta = contas?.get(entrada.contaId);
  const { icone, tom, texto } = DESFECHO[entrada.desfecho];

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Icone de={icone} tamanho="destaque" className={COR_DO_ICONE[tom]} />

        <div className="min-w-0">
          <p className="text-titulo-de-card font-medium text-ink">{entrada.acao}</p>
          <p className="text-micro text-muted">
            {entrada.agente}
            {conta !== undefined ? ` · ${conta.nome}` : ''}
          </p>
        </div>

        <span className="ml-auto text-micro text-muted">{entrada.quando}</span>
      </div>

      <Selo tom={tom}>{texto}</Selo>

      <p className="max-w-[68ch] text-corpo text-muted">{entrada.detalhe}</p>

      {conta !== undefined ? (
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
