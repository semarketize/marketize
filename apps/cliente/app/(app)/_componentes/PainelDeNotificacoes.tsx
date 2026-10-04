'use client';

import { useId, useRef, useState } from 'react';
import { Icone, Popover, cn } from '@marketize/ui';
import { Confirmar, Notificacoes as IconeDeSino } from '@marketize/ui/icones';
import type { Notificacao } from '@marketize/core/dominio';

/**
 * O sino do rodapé — fluxo-e-navegacao.md §11 e RF-43.
 *
 * Abre um painel encostado no próprio gatilho, não uma página. A diferença
 * não é só de gosto: notificação é algo que se **consulta de passagem** — a
 * pessoa quer ver o que aconteceu e voltar para o que estava fazendo, não
 * abandonar a tela para chegar numa central. É por isso que usa `Popover`
 * (não-modal, sem fundo escurecido) e não `Modal`.
 *
 * **A lista vem de fora, não é estado local aqui.** `Moldura` renderiza o
 * `rodape` duas vezes — sidebar do desktop e gaveta do celular — e React trata
 * cada ocorrência como uma instância própria, com seu próprio `useState`. Com
 * a lista guardada aqui dentro, marcar uma notificação como lida na sidebar
 * não mudava nada na cópia dormindo dentro da gaveta: reabrir no celular
 * mostrava a mesma notificação de novo como não lida, e o `id` fixo do painel
 * se duplicava no DOM — as duas descobertas vieram da mesma verificação em
 * navegador. A leitura sobe para `Menu`, que só existe uma vez, e as duas
 * cópias deste componente passam a mostrar sempre o mesmo estado porque
 * recebem os mesmos dados por prop.
 *
 * `aberto` continua local: cada instância é a que aparece na sua própria
 * largura de tela, e abrir uma não precisa abrir a outra.
 *
 * Sem backend, "lida" é estado local desta sessão — como o resto do produto
 * enquanto roda sobre fixtures. Marcar como lida aqui não sobrevive a um
 * F5; o dia em que a origem for real, só a leitura inicial muda.
 */
export function PainelDeNotificacoes({
  notificacoes,
  aoAbrir,
  aoMarcarComoLida,
}: {
  notificacoes: Notificacao[];
  aoAbrir: (notificacao: Notificacao) => void;
  aoMarcarComoLida: (id: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const gatilho = useRef<HTMLButtonElement>(null);
  // Único por instância: com duas cópias no DOM ao mesmo tempo (desktop e
  // gaveta), um id fixo duplicaria — e `aria-controls` apontando para um id
  // que existe duas vezes é comportamento indefinido de leitor para leitor.
  const idDoPainel = useId();

  const naoLidas = notificacoes.filter((notificacao) => !notificacao.lida).length;

  return (
    <div className="relative">
      <button
        ref={gatilho}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={idDoPainel}
        onClick={() => setAberto((atual) => !atual)}
        className="alvo-de-toque flex w-full items-center gap-2.5 rounded-controle px-3 py-1.5 text-apoio text-ink transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist foco-visivel"
      >
        <Icone de={IconeDeSino} tamanho="menu" />
        <span className="flex-1 text-left">Notificações</span>

        {/* Mesma regra do contador de menu: o número por si só é ambíguo
            para quem ouve. O rótulo acessível diz de que ele é. */}
        {naoLidas > 0 ? (
          <span
            className="min-w-5 rounded-controle bg-signal-100 px-1.5 py-0.5 text-center text-micro font-medium text-signal-800 tabular-nums"
            aria-hidden
          >
            {naoLidas > 99 ? '99+' : naoLidas}
          </span>
        ) : null}
        <span className="sr-only">
          {naoLidas > 0
            ? `${naoLidas} ${naoLidas === 1 ? 'notificação não lida' : 'notificações não lidas'}`
            : 'Nenhuma notificação não lida'}
        </span>
      </button>

      <Popover
        aberto={aberto}
        aoFechar={() => setAberto(false)}
        titulo="Notificações"
        gatilho={gatilho}
        id={idDoPainel}
      >
        <h2 className="px-4 pt-4 pb-3 text-titulo-de-card font-medium text-ink">Notificações</h2>
        <div className="border-b border-line" />

        {notificacoes.length === 0 ? (
          <div className="flex min-h-[12rem] flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
            <p className="text-corpo font-medium text-ink">Nada por aqui ainda</p>
            <p className="max-w-[28ch] text-apoio text-muted">
              Quando algo acontecer na sua conta, você vê aqui.
            </p>
          </div>
        ) : (
          <ul className="flex max-h-[24rem] flex-col overflow-y-auto overscroll-contain">
            {notificacoes.map((notificacao) => (
              <ItemDeNotificacao
                key={notificacao.id}
                notificacao={notificacao}
                aoAbrir={() => {
                  // Fecha o painel antes de abrir a leitura: deixar os dois
                  // abertos empilharia um modal sobre um popover que continua
                  // ouvindo cliques fora — e o primeiro clique dentro do modal
                  // fecharia o painel por baixo, sem ninguém ver.
                  setAberto(false);
                  aoAbrir(notificacao);
                }}
                aoMarcarComoLida={() => aoMarcarComoLida(notificacao.id)}
              />
            ))}
          </ul>
        )}
      </Popover>
    </div>
  );
}

function ItemDeNotificacao({
  notificacao,
  aoAbrir,
  aoMarcarComoLida,
}: {
  notificacao: Notificacao;
  aoAbrir: () => void;
  aoMarcarComoLida: () => void;
}) {
  const { titulo, resumo, quando, lida } = notificacao;

  return (
    <li className="relative border-b border-line last:border-b-0">
      <div className="flex items-start gap-2 px-4 py-3">
        {/*
          Botão, não link: clicar abre a leitura aqui mesmo, e só de dentro
          dela se decide ir para o objeto. A notificação pode ser uma mensagem
          inteira da equipe — mandar direto para uma campanha pularia o texto
          que motivou avisar.
        */}
        <button
          type="button"
          onClick={aoAbrir}
          className={cn(
            'min-w-0 flex-1 rounded-campo text-left foco-visivel [--foco-offset-local:-2px]',
            // Estica o alvo até a linha inteira, como em CartaoDeMidia — o
            // botão de marcar como lida sai por cima via `relative z-10`.
            'before:absolute before:inset-0 before:content-[""]',
          )}
        >
          <ConteudoDaNotificacao titulo={titulo} resumo={resumo} quando={quando} lida={lida} />
        </button>

        {!lida ? (
          <button
            type="button"
            onClick={aoMarcarComoLida}
            className="alvo-de-toque relative z-10 shrink-0 rounded-controle p-1.5 text-muted transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist hover:text-ink foco-visivel"
          >
            <Icone de={Confirmar} tamanho="acao" rotulo={`Marcar "${titulo}" como lida`} />
          </button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * Não lida é forma **e** texto, nunca só o ponto azul (§4, WCAG 1.4.1): o
 * peso da fonte muda junto, e quem usa leitor de tela ouve "não lida" no
 * nome do link antes do título.
 */
function ConteudoDaNotificacao({
  titulo,
  resumo,
  quando,
  lida,
}: {
  titulo: string;
  resumo: string;
  quando: string;
  lida: boolean;
}) {
  return (
    <>
      <span className="flex items-center gap-2">
        {!lida ? (
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-signal-600" />
        ) : null}
        <span className={cn('text-corpo text-ink', !lida && 'font-medium')}>
          {!lida ? <span className="sr-only">Não lida: </span> : null}
          {titulo}
        </span>
      </span>
      <p className="mt-0.5 line-clamp-2 text-apoio text-muted">{resumo}</p>
      <p className="mt-1 text-micro text-muted">{quando}</p>
    </>
  );
}
