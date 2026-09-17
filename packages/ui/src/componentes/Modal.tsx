'use client';

import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Fechar } from '../icones';

/**
 * Modal — docs/design-system.md §1.7 e §4.
 *
 * `<dialog>` nativo com `showModal()`, e isso resolve de graça o que costuma
 * ser feito à mão e mal: foco preso dentro, Esc fecha, o resto da página vira
 * inerte para o leitor de tela, e a camada superior dispensa gerência de
 * `z-index`.
 *
 * Sombra de modal (§1.7) — é uma das três camadas que têm altura real.
 *
 * O título é obrigatório e vira o nome acessível. O §4 exige que confirmação
 * **nomeie o objeto**: "Bloquear a conta da Padaria Souza?", nunca "Tem
 * certeza?". Um modal sem título não conseguiria cumprir isso.
 *
 * **O conteúdo permanece montado enquanto o modal está fechado.** É o preço de
 * ter animação de saída: desmontar no fechamento esvaziaria a caixa antes de
 * ela sair de cena. A consequência é que estado de formulário sobrevive entre
 * aberturas e efeitos dentro do conteúdo rodam com o modal fechado — quem
 * precisar de conteúdo novo a cada abertura monta o próprio `Modal` sob
 * condição, que é onde essa decisão pertence.
 */
export function Modal({
  aberto,
  titulo,
  descricao,
  aoFechar,
  acoes,
  children,
  tamanho = 'md',
  fecharNoBackdrop = true,
  focoInicial,
  papel = 'dialog',
  className,
}: {
  aberto: boolean;
  /** Nomeia o modal e o objeto da ação. Vira o nome acessível do diálogo. */
  titulo: string;
  // `| undefined` explícito por `exactOptionalPropertyTypes`: sem isto, quem
  // envolve o Modal não consegue repassar a própria descrição opcional. Mesmo
  // padrão de `erro` em `Campo`, `AreaDeTexto` e `Seletor`.
  descricao?: string | undefined;
  aoFechar: () => void;
  /** Botões do rodapé. A destrutiva nunca encosta na primária (§3, Fitts). */
  acoes?: ReactNode;
  children?: ReactNode;
  /** `sm` confirma, `md` é o padrão, `lg` acomoda tabela ou lista. */
  tamanho?: 'sm' | 'md' | 'lg';
  /**
   * Desligue quando houver trabalho a perder dentro do modal — formulário
   * preenchido, upload em curso. Fechar sem perguntar é aceitável quando o
   * modal só mostra; não quando ele guarda algo que a pessoa escreveu.
   */
  fecharNoBackdrop?: boolean;
  /**
   * Para onde o foco vai ao abrir. Sem isto, o foco pousa no próprio diálogo
   * e o leitor de tela anuncia título e descrição — que é o certo para
   * confirmação. Aponte para um campo quando o modal pedir digitação.
   */
  focoInicial?: RefObject<HTMLElement | null>;
  /**
   * `alertdialog` para o que interrompe pedindo uma decisão — confirmação
   * destrutiva. O leitor de tela anuncia a descrição junto com o nome em vez
   * de esperar o foco chegar nela, que é o comportamento certo quando a
   * pergunta é "isto apaga algo". Use `Confirmacao` em vez de passar isto
   * à mão: lá a regra vem montada.
   */
  papel?: 'dialog' | 'alertdialog';
  className?: string;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const idDescricao = useId();

  // O clique de backdrop precisa saber onde o gesto **começou**: arrastar para
  // selecionar texto de dentro do modal e soltar fora produz um `click` cujo
  // alvo é o `<dialog>`, indistinguível de um clique no vazio. Sem esta
  // memória, selecionar uma frase fecha o modal e descarta o que foi escrito.
  const gestoComecouNoBackdrop = useRef(false);

  // O `close()` nativo dispara `close` também quando somos nós que fechamos.
  // A ref diz se o fechamento veio de fora do nosso controle e ainda precisa
  // ser avisado a quem chama.
  const abertoAgora = useRef(aberto);
  abertoAgora.current = aberto;

  // Fechamento provocado pela nossa própria limpeza não é notícia para
  // ninguém — e confundir os dois quebrava o modal montado já aberto.
  //
  // Em desenvolvimento o React roda todo efeito duas vezes (efeito → limpeza →
  // efeito) para expor exatamente este tipo de acoplamento. A limpeza chamava
  // `close()`, o `close` avisava quem chama, quem chama desmontava o modal — e
  // ele piscava e sumia antes de terminar de abrir. Só aparecia no padrão que
  // o comentário acima recomenda, montar sob condição, que até agora nenhuma
  // tela usava.
  const fechandoPorLimpeza = useRef(false);

  useEffect(() => {
    const alvo = dialogo.current;
    if (alvo === null || !aberto) return;

    if (!alvo.open) alvo.showModal();
    (focoInicial?.current ?? alvo).focus();
    travarRolagemDoFundo();

    return () => {
      destravarRolagemDoFundo();
      if (alvo.open) {
        fechandoPorLimpeza.current = true;
        alvo.close();
        // A marca **não** se apaga aqui: `close()` não dispara o evento na
        // hora. A especificação enfileira uma tarefa, então o `close` chega
        // depois desta linha, e apagar a marca agora a deixaria em `false`
        // justamente quando o handler fosse lê-la — foi o que fez a primeira
        // tentativa de correção passar no teste e continuar quebrada no
        // navegador, porque o happy-dom dispara o evento na hora.
        //
        // `setTimeout` de zero entra na mesma fila, atrás do `close`: quando
        // ele roda, o evento já passou.
        window.setTimeout(() => {
          fechandoPorLimpeza.current = false;
        }, 0);
      }
    };
  }, [aberto, focoInicial]);

  return (
    <dialog
      ref={dialogo}
      // Alvo do foco inicial quando não há outro indicado. `showModal()`
      // sozinho focaria o primeiro focável — que aqui é o botão de fechar, e
      // anunciar a saída antes da pergunta é o avesso de uma confirmação.
      tabIndex={-1}
      role={papel}
      aria-labelledby={idTitulo}
      aria-describedby={descricao !== undefined ? idDescricao : undefined}
      // `cancel` cobre o Esc, que fecha o dialog sem passar pelo nosso botão —
      // sem isto o estado de quem chama ficaria dizendo "aberto" com a tela já
      // fechada, e o modal não reabriria no clique seguinte.
      onCancel={(evento) => {
        evento.preventDefault();
        aoFechar();
      }}
      // Rede de segurança para o que não passa nem pelo Esc nem pelos nossos
      // botões: um `<form method="dialog">` dentro de `acoes`, um `close()` de
      // extensão. Sem isto o dialog fecha e quem chama segue achando que está
      // aberto — estado travado, e o próximo clique não reabre nada.
      onClose={() => {
        if (fechandoPorLimpeza.current) return;
        if (abertoAgora.current) aoFechar();
      }}
      onMouseDown={(evento) => {
        gestoComecouNoBackdrop.current = evento.target === dialogo.current;
      }}
      onClick={(evento) => {
        const cliqueNoVazio = evento.target === dialogo.current && gestoComecouNoBackdrop.current;
        gestoComecouNoBackdrop.current = false;
        if (fecharNoBackdrop && cliqueNoVazio) aoFechar();
      }}
      className={cn(
        'modal-do-sistema m-auto w-[calc(100vw-2rem)] rounded-container bg-paper p-0',
        'text-ink shadow-modal',
        LARGURA[tamanho],
        className,
      )}
    >
      {/* `last:pb-6` em cada faixa: quem termina o modal fecha o respiro de
          baixo, e as três combinações (só cabeçalho, sem ações, completo)
          saem com o mesmo espaçamento sem nenhuma conta condicional. */}
      <div className="flex shrink-0 items-start justify-between gap-4 px-6 pt-6 last:pb-6">
        <div className="flex flex-col gap-2">
          <h2 id={idTitulo} className="text-secao font-semibold text-ink">
            {titulo}
          </h2>
          {descricao !== undefined ? (
            <p id={idDescricao} className="max-w-[58ch] text-corpo text-muted">
              {descricao}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={aoFechar}
          className={cn(
            'alvo-de-toque -m-1 grid size-8 shrink-0 place-items-center rounded-controle text-muted',
            'transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist hover:text-ink',
            'foco-visivel',
          )}
        >
          {/* Botão só-ícone: leva rótulo, e o rótulo nomeia o que fecha (§1.9). */}
          <Icone de={Fechar} tamanho="acao" rotulo={`Fechar ${titulo}`} />
        </button>
      </div>

      {/* Só o corpo rola. `min-h-0` é o que permite ao filho de uma coluna
          flex encolher abaixo do próprio conteúdo — sem ele o modal cresce
          além do teto e leva as ações para fora da janela. */}
      {children !== undefined ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-5 last:pb-6">{children}</div>
      ) : null}

      {acoes !== undefined ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3 px-6 pt-5 pb-6">{acoes}</div>
      ) : null}
    </dialog>
  );
}

const LARGURA = {
  /** Confirmação: a pergunta cabe em duas linhas e o olho não precisa varrer. */
  sm: 'max-w-[24rem]',
  md: 'max-w-[36rem]',
  /** Tabela, lista, comparação. Acima disto o conteúdo é documento, e documento tem rota. */
  lg: 'max-w-[48rem]',
} as const;

/**
 * Trava a rolagem do fundo enquanto houver modal aberto.
 *
 * `showModal()` deixa a página inerte para clique e para leitor de tela, mas
 * não para a roda do mouse nem para o gesto de arrastar — em Safari iOS a
 * página continua correndo por baixo do modal, o que faz a pessoa perder a
 * posição de leitura que tinha antes de abrir.
 *
 * O contador existe porque dois modais empilhados fecham em ordem: sem ele, o
 * primeiro a fechar devolveria a rolagem com o segundo ainda aberto.
 */
let modaisAbertos = 0;
let overflowAnterior = '';

function travarRolagemDoFundo(): void {
  if (modaisAbertos === 0) {
    overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  modaisAbertos += 1;
}

function destravarRolagemDoFundo(): void {
  modaisAbertos = Math.max(0, modaisAbertos - 1);
  if (modaisAbertos === 0) document.body.style.overflow = overflowAnterior;
}
