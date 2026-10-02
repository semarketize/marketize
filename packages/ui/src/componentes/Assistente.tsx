'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../cn';
import { Botao } from './Botao';
import { Icone } from './Icone';
import { Avancar, Voltar } from '../icones';

/**
 * Um fluxo em passos — docs/design-system.md §8, arquétipo "formulário em
 * passos".
 *
 * **Por que não `Jornada`.** Aquele componente *exibe* uma jornada: mostra
 * onde a pessoa está num processo que acontece fora da tela, ao longo de dias.
 * Este **conduz** um, aqui e agora, com um passo visível por vez e a validação
 * governando o avanço. São verbos diferentes.
 *
 * **Por que não `Acordeao`.** O acordeão deixa a pessoa abrir qualquer painel
 * e serve a um formulário que se preenche fora de ordem — `/comecar` é
 * exatamente isso. Um assistente tem ordem: o passo 4 pergunta a arte e o 3
 * decide a verba, e oferecer os dois juntos convida a responder o que não dá
 * para responder ainda.
 *
 * **O passo não vira rota.** O ADR-0007 pede rota para o que é longo e
 * linkável; um passo de assistente é nenhum dos dois, e uma URL por passo
 * entulharia o histórico do navegador — voltar oito vezes para sair de um
 * fluxo de cinco passos é pior que não poder voltar.
 *
 * **O que este componente não faz:** guardar as respostas. O estado é de quem
 * chama, porque só ele sabe o que fazer com elas no fim.
 *
 * **Nem renderizar a própria navegação.** `Assistente` é o corpo — progresso,
 * título, conteúdo do passo — e `NavegacaoDoAssistente` são os botões. A
 * separação existe por uma medição: dentro de um `Modal`, um rodapé próprio
 * rola junto com o conteúdo, e a 390px o "Continuar" saía da janela. O
 * `Modal` já tem um slot de ações **fixo** (`acoes`), fora da área rolável, e
 * é ali que a navegação pertence. Os dois recebem os mesmos `passos` e
 * `atual`, então não têm como divergir.
 */
export type PassoDoAssistente = {
  id: string;
  /** A pergunta do passo, em uma linha. Vira o cabeçalho visível. */
  titulo: string;
  descricao?: string;
  conteudo: ReactNode;
  /**
   * Barra o avanço enquanto for falso. Sem isto, o assistente deixaria passar
   * um passo em branco e a validação só apareceria no fim — que é onde ela
   * custa mais caro para corrigir.
   */
  pronto: boolean;
};

export function Assistente({
  passos,
  atual,
  className,
}: {
  passos: PassoDoAssistente[];
  /** Índice do passo visível. Controlado por quem chama. */
  atual: number;
  className?: string;
}) {
  const passo = passos[atual];
  const cabecalho = useRef<HTMLHeadingElement>(null);

  // Ao trocar de passo, o foco vai para o título novo.
  //
  // Sem isto, quem navega por teclado clica em "Continuar" e o foco fica no
  // botão, no rodapé — de onde a pessoa precisaria tabular para trás para
  // descobrir o que mudou. E quem usa leitor de tela não recebe notícia
  // nenhuma: a tela inteira trocou em silêncio.
  useEffect(() => {
    cabecalho.current?.focus();
  }, [atual]);

  if (passo === undefined) return null;

  return (
    <div className={cn('flex flex-col gap-6', className)}>
      {/*
        O progresso em texto **e** em barra. "Passo 3 de 5" é o que sobra para
        quem não distingue o preenchimento da barra do trilho, e é também o
        que um leitor de tela anuncia sem precisar interpretar largura.

        **Grudado no topo**, e isso foi medido: num passo alto — a revisão com
        a memória de cálculo — o indicador rolava para fora da vista, e "onde
        estou" é justamente a pergunta que um assistente existe para
        responder.

        O `-mx-6 px-6` assume o respiro lateral de 24px do contêiner, que é o
        do `Modal` e o padrão do sistema. Sem ele, o fundo não cobriria a
        largura inteira e o conteúdo apareceria passando por baixo nas bordas.
      */}
      <div className="sticky top-0 z-10 -mx-6 -mt-1 flex flex-col gap-2 bg-paper px-6 pt-1 pb-3">
        <p className="text-apoio text-muted tabular-nums">
          Passo {atual + 1} de {passos.length}
        </p>

        <div className="flex gap-1.5" aria-hidden>
          {passos.map((outro, indice) => (
            <span
              key={outro.id}
              className={cn(
                'h-1 flex-1 rounded-controle transition-colors duration-(--movimento-padrao) ease-out',
                indice <= atual ? 'bg-signal-600' : 'bg-line',
              )}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {/* `tabIndex={-1}` para poder receber foco por código sem entrar na
            ordem de tabulação. */}
        <h3
          ref={cabecalho}
          tabIndex={-1}
          className="text-secao font-semibold text-ink foco-visivel"
        >
          {passo.titulo}
        </h3>

        {passo.descricao !== undefined ? (
          <p className="max-w-[62ch] text-corpo text-muted">{passo.descricao}</p>
        ) : null}
      </div>

      <div>{passo.conteudo}</div>
    </div>
  );
}

/**
 * Os botões de um `Assistente` — feitos para o slot `acoes` de um `Modal`.
 *
 * Fora do modal, quem chama põe onde quiser; dentro dele, este é o único lugar
 * que fica fixo enquanto o corpo rola. Sem isso, o botão de avançar some
 * abaixo da dobra em tela de celular, que é onde o passo mais alto do fluxo
 * costuma estourar.
 */
export function NavegacaoDoAssistente({
  passos,
  atual,
  aoIr,
  aoConcluir,
  rotuloDeConcluir = 'Concluir',
  concluindo = false,
  aoCancelar,
}: {
  passos: PassoDoAssistente[];
  atual: number;
  aoIr: (indice: number) => void;
  aoConcluir: () => void;
  rotuloDeConcluir?: string;
  concluindo?: boolean;
  aoCancelar?: () => void;
}) {
  const passo = passos[atual];
  if (passo === undefined) return null;

  const primeiro = atual === 0;
  const ultimo = atual === passos.length - 1;

  return (
    <>
      {ultimo ? (
        <Botao
          variante="primaria"
          carregando={concluindo}
          disabled={!passo.pronto}
          onClick={aoConcluir}
        >
          {rotuloDeConcluir}
        </Botao>
      ) : (
        <Botao variante="primaria" disabled={!passo.pronto} onClick={() => aoIr(atual + 1)}>
          Continuar
          <Icone de={Avancar} tamanho="acao" />
        </Botao>
      )}

      {/*
        "Voltar" some no primeiro passo em vez de ficar desabilitado, e é a
        exceção à regra do `ControleDeOrdem`. A diferença: lá os dois botões
        formam um par que a pessoa usa repetidamente, e um sumindo faria o
        outro pular de lugar. Aqui "Voltar" é a saída de um caminho linear —
        no primeiro passo ela não existe, e mostrá-la cinza sugeriria que há
        algo antes.
      */}
      {!primeiro ? (
        <Botao variante="fantasma" onClick={() => aoIr(atual - 1)}>
          <Icone de={Voltar} tamanho="acao" />
          Voltar
        </Botao>
      ) : null}

      {aoCancelar !== undefined ? (
        <Botao variante="fantasma" onClick={aoCancelar} className="ml-auto">
          Cancelar
        </Botao>
      ) : null}
    </>
  );
}
