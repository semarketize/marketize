import { Alerta } from '@marketize/ui';

/**
 * A casca de um documento legal.
 *
 * **O aviso de revisão pendente não é decoração e não sai sem advogado.** O
 * texto destas páginas foi escrito a partir do que o produto de fato faz —
 * o modelo de fee do `PRD.md`, a conexão de conta de anúncios do ADR-0003, as
 * regras de retenção do RNF-07 ao RNF-09. Isso o torna honesto e específico,
 * não o torna válido: termos de uso e política de privacidade produzem efeito
 * jurídico, e quem redige é advogado.
 *
 * Publicar um rascunho sem a faixa seria pior que não ter a página, porque a
 * ausência é visível e um texto convincente não é. A faixa sai quando o texto
 * revisado entrar — e é ela que impede o deploy de acontecer por distração.
 */
export function Documento({
  titulo,
  atualizadoEm,
  resumo,
  children,
}: {
  titulo: string;
  /** Data da última revisão, por extenso. */
  atualizadoEm: string;
  /** Uma frase do que este documento resolve, em português de gente. */
  resumo: string;
  children: React.ReactNode;
}) {
  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-titulo-de-pagina font-semibold text-ink">{titulo}</h1>
        <p className="text-corpo text-muted">{resumo}</p>
        <p className="text-apoio text-muted">Última atualização: {atualizadoEm}</p>
      </header>

      <Alerta tom="atencao">
        Este texto ainda não passou por revisão jurídica. Ele descreve com precisão como a Marketize
        funciona hoje, mas não substitui o documento definitivo — que é o que vale a partir do
        lançamento.
      </Alerta>

      {/*
        `[&>h2]` e companhia em vez de uma classe por elemento: o conteúdo é
        texto corrido escrito em JSX puro, e marcar cada parágrafo à mão num
        documento de trinta parágrafos é onde um deles fica sem a marcação e
        ninguém percebe.
      */}
      <div
        className={[
          'flex flex-col gap-5 text-corpo text-ink',
          '[&>h2]:mt-6 [&>h2]:text-secao [&>h2]:font-semibold',
          '[&>h3]:mt-3 [&>h3]:text-titulo-de-card [&>h3]:font-medium',
          '[&>p]:text-muted',
          '[&>ul]:flex [&>ul]:flex-col [&>ul]:gap-2 [&>ul]:text-muted',
          '[&>ul>li]:flex [&>ul>li]:gap-2.5',
          // O marcador é feito à mão para acompanhar a cor do texto e a
          // altura da primeira linha — `list-disc` não permite nenhum dos dois.
          '[&>ul>li]:before:mt-[0.6em] [&>ul>li]:before:size-1 [&>ul>li]:before:shrink-0',
          '[&>ul>li]:before:rounded-full [&>ul>li]:before:bg-line-strong [&>ul>li]:before:content-[""]',
        ].join(' ')}
      >
        {children}
      </div>
    </article>
  );
}
