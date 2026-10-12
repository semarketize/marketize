'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Botao } from './Botao';
import { Icone } from './Icone';
import { Avancar, Voltar } from '../icones';
import { cn } from '../cn';

export type PassoDoQuiz = {
  id: string;
  /** A pergunta, do jeito que alguém falaria. Vira o `<h1>` da tela. */
  titulo: string;
  /** Por que estamos perguntando. Uma linha — ninguém responde no escuro. */
  apoio?: string;
  /** O controle do passo. Quem chama decide: campo, opções, área de texto. */
  conteudo: ReactNode;
  /** Se este passo pode avançar. Quem chama calcula, porque é quem tem o valor. */
  pronto: boolean;
  /**
   * Roda antes de avançar, e só avança se devolver `true` — para o passo que
   * depende de uma resposta do servidor, como enviar ou conferir um código.
   * Enquanto roda, o botão mostra que está trabalhando.
   */
  antesDeAvancar?: () => Promise<boolean>;
  /** O texto do botão neste passo, quando "Continuar" não diz o que acontece. */
  rotuloDoBotao?: string;
  /**
   * Avança sozinho quando o passo fica pronto — o código de seis números segue
   * ao digitar o sexto, sem a pessoa procurar o botão. Só na passagem de "não
   * pronto" para "pronto": um código recusado não fica tentando em laço.
   */
  avancarAutomatico?: boolean;
  /** Uma observação abaixo do controle — "pode deixar em branco", por exemplo. */
  nota?: ReactNode;
};

/**
 * Uma pergunta por tela, no formato de aplicativo nativo.
 *
 * **Por que não o `Assistente`.** Aquele conduz um fluxo *dentro* de um modal,
 * por cima de uma tela que continua sendo o contexto. Aqui não há contexto
 * atrás: é a primeira coisa que a pessoa vê, ocupa a janela inteira e não tem
 * para onde voltar. Reaproveitá-lo obrigaria a desfazer o que ele faz de
 * melhor — o passo compacto dentro de uma caixa.
 *
 * **Por que não uma rota por passo.** Oito rotas produzem oito entradas no
 * histórico: sair do fluxo exigiria apertar "voltar" oito vezes. O progresso é
 * linear e curto; o índice aqui dentro é a forma honesta.
 *
 * **Só a casca mora aqui.** O conteúdo de cada passo vem de quem chama, e é o
 * que permite o mesmo desenho servir ao briefing do negócio e ao cadastro, que
 * perguntam coisas sem nenhuma relação.
 */
/** A saída é mais curta que a entrada: quem apertou "Continuar" quer ver o próximo passo. */
const DURACAO_DA_SAIDA_EM_MS = 140;

export function Quiz({
  passos,
  marca,
  rotuloDoFim,
  aoConcluir,
  enviando = false,
  rodape,
}: {
  passos: PassoDoQuiz[];
  /** O logotipo. Numa tela sem moldura, é a única pista de onde a pessoa está. */
  marca?: ReactNode;
  rotuloDoFim: string;
  aoConcluir: () => void;
  enviando?: boolean;
  /** Mensagem abaixo do conteúdo — um erro de envio, normalmente. */
  rodape?: ReactNode;
}) {
  const [indice, setIndice] = useState(0);
  const [avancando, setAvancando] = useState(false);
  /** O sentido da última troca, que decide de que lado o passo novo entra. */
  const [direcao, setDirecao] = useState<'avancar' | 'voltar'>('avancar');
  /** O passo atual saindo de cena, antes de o próximo entrar. */
  const [saindo, setSaindo] = useState<'avancar' | 'voltar' | undefined>();
  const titulo = useRef<HTMLHeadingElement>(null);
  const conteudo = useRef<HTMLDivElement>(null);
  const prontoAntes = useRef(false);

  /**
   * Troca de passo com saída e entrada. Quem pediu menos movimento no sistema
   * troca na hora — a animação é enfeite, e nunca pode atrasar quem não a quer.
   */
  const irPara = (novo: number, sentido: 'avancar' | 'voltar') => {
    const semMovimento =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setDirecao(sentido);
    if (semMovimento) {
      setIndice(novo);
      return;
    }
    setSaindo(sentido);
    window.setTimeout(() => {
      setIndice(novo);
      setSaindo(undefined);
    }, DURACAO_DA_SAIDA_EM_MS);
  };

  /*
    O foco vai para a pergunta nova a cada troca.

    Sem isto, quem navega por teclado aperta "Continuar" e o foco fica no botão
    do rodapé — de onde seria preciso tabular para trás para descobrir o que
    mudou. E quem usa leitor de tela não recebe notícia nenhuma: a tela inteira
    trocou em silêncio.
  */
  useEffect(() => {
    // O primeiro campo do passo, quando há um: é o que abre o teclado certo no
    // celular, e o leitor de tela anuncia o rótulo dele. Sem campo, o título.
    const campo = conteudo.current?.querySelector<HTMLElement>('input, textarea, select');
    if (campo !== null && campo !== undefined) campo.focus({ preventScroll: true });
    else titulo.current?.focus({ preventScroll: true });
  }, [indice]);

  const passo = passos[indice];
  const ultimo = indice === passos.length - 1;

  const avancar = async () => {
    if (passo === undefined) return;
    if (ultimo) {
      aoConcluir();
      return;
    }
    if (passo.antesDeAvancar !== undefined) {
      setAvancando(true);
      try {
        if (!(await passo.antesDeAvancar())) return;
      } finally {
        setAvancando(false);
      }
    }
    irPara(indice + 1, 'avancar');
  };

  const pronto = passo?.pronto ?? false;
  useEffect(() => {
    const virouPronto = pronto && !prontoAntes.current;
    prontoAntes.current = pronto;
    if (virouPronto && passo?.avancarAutomatico === true && !avancando) void avancar();
    // `avancar` muda a cada render; o gatilho é só a passagem para pronto.
  }, [pronto, indice]);

  if (passo === undefined) return null;

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="sticky top-0 z-10 flex flex-col gap-4 bg-paper px-6 pt-6 pb-4">
        <div className="mx-auto flex w-full max-w-(--medida-largura-de-leitura) items-center justify-between gap-4">
          {marca}
          <p className="text-apoio text-muted tabular-nums">
            {indice + 1} de {passos.length}
          </p>
        </div>

        <div
          className="mx-auto flex w-full max-w-(--medida-largura-de-leitura) gap-1.5"
          aria-hidden
        >
          {passos.map((outro, posicao) => (
            <span
              key={outro.id}
              className={cn(
                'h-1 flex-1 rounded-controle transition-colors duration-(--movimento-padrao) ease-out',
                posicao <= indice ? 'bg-signal-600' : 'bg-line',
              )}
            />
          ))}
        </div>
      </header>

      {/*
        `flex-1` com o conteúdo no topo, não centralizado verticalmente: um
        passo de texto livre é muito mais alto que um de escolha, e centrar
        faria o título saltar de posição a cada avanço — o que o §4 proíbe.
      */}
      <main className="flex-1 overflow-x-clip px-6 pb-32">
        <div
          key={passo.id}
          ref={conteudo}
          className={cn(
            'mx-auto flex w-full max-w-(--medida-largura-de-leitura) flex-col gap-8 pt-8',
            saindo === 'avancar' && 'animacao-passo-sai-avancando',
            saindo === 'voltar' && 'animacao-passo-sai-voltando',
            saindo === undefined &&
              (direcao === 'avancar'
                ? 'animacao-passo-entra-avancando'
                : 'animacao-passo-entra-voltando'),
          )}
        >
          <div className="flex flex-col gap-3">
            {/* `tabIndex={-1}` para receber foco por código sem entrar na
                ordem de tabulação. */}
            <h1
              ref={titulo}
              tabIndex={-1}
              className="text-titulo-de-pagina font-semibold text-ink outline-none"
            >
              {passo.titulo}
            </h1>
            {passo.apoio !== undefined ? (
              <p className="max-w-[62ch] text-corpo text-muted">{passo.apoio}</p>
            ) : null}
          </div>

          {passo.conteudo}

          {passo.nota}
          {rodape}
        </div>
      </main>

      {/*
        O rodapé é fixo, e isso foi decidido pelo celular: com o teclado aberto
        numa tela de 390px, um rodapé que rola junto com o conteúdo empurra
        "Continuar" para fora da janela.
      */}
      <footer className="fixed inset-x-0 bottom-0 border-t border-line bg-paper px-6 py-4">
        <div className="mx-auto flex w-full max-w-(--medida-largura-de-leitura) items-center gap-3">
          {/* "Voltar" some no primeiro passo em vez de ficar cinza: não há nada
              antes, e um botão desabilitado ali sugeriria que há. */}
          {indice > 0 ? (
            <Botao
              variante="fantasma"
              onClick={() => irPara(indice - 1, 'voltar')}
              disabled={enviando || avancando || saindo !== undefined}
            >
              <Icone de={Voltar} tamanho="acao" />
              Voltar
            </Botao>
          ) : null}

          <Botao
            variante="primaria"
            tamanho="lg"
            className="ml-auto"
            disabled={!passo.pronto || avancando || saindo !== undefined}
            carregando={(ultimo && enviando) || avancando}
            onClick={() => void avancar()}
          >
            {ultimo ? rotuloDoFim : (passo.rotuloDoBotao ?? 'Continuar')}
            {ultimo ? null : <Icone de={Avancar} tamanho="acao" />}
          </Botao>
        </div>
      </footer>
    </div>
  );
}
