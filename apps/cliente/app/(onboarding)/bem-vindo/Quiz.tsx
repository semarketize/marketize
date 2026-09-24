'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AreaDeTexto,
  Botao,
  Campo,
  GrupoDeOpcoes,
  Icone,
  Logotipo,
  cn,
} from '@marketize/ui';
import { Avancar, Voltar } from '@marketize/ui/icones';
import { PERGUNTAS } from './perguntas';

/**
 * O quiz de entrada — uma pergunta por tela, no formato de app nativo.
 *
 * **Por que não o `Assistente`.** Aquele componente conduz um fluxo *dentro*
 * de um modal, por cima de uma tela que continua sendo o contexto. Aqui não há
 * contexto atrás: esta é a primeira coisa que a pessoa vê, ocupa a janela
 * inteira e não tem para onde voltar. Reaproveitá-lo obrigaria a desfazer o
 * que ele faz de melhor — o passo compacto dentro de uma caixa.
 *
 * **Por que não uma rota por pergunta.** Oito rotas produzem oito entradas no
 * histórico: sair do fluxo exigiria apertar "voltar" oito vezes, e recarregar
 * no meio perderia tudo, porque não há backend para salvar. O progresso é
 * linear e curto; `useState` no topo é a forma honesta.
 *
 * **O que ele guarda:** nada além da sessão. Sem backend, prometer "salvo
 * automaticamente" seria mentira — e é por isso que o rodapé não promete.
 */
export function Quiz() {
  const [indice, setIndice] = useState(0);
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();

  const pergunta = PERGUNTAS[indice];
  const titulo = useRef<HTMLHeadingElement>(null);

  /*
    O foco vai para a pergunta nova a cada troca.

    Sem isto, quem navega por teclado aperta "Continuar" e o foco fica no botão
    do rodapé — de onde seria preciso tabular para trás para descobrir o que
    mudou. E quem usa leitor de tela não recebe notícia nenhuma: a tela inteira
    trocou em silêncio. É a mesma garantia do `Assistente`, e ela não vem de
    graça só porque o desenho é outro.
  */
  useEffect(() => {
    titulo.current?.focus();
  }, [indice]);

  if (pergunta === undefined) return null;

  const resposta = respostas[pergunta.id] ?? '';
  const respondida = pergunta.opcional === true || resposta.trim().length > 0;
  const ultima = indice === PERGUNTAS.length - 1;

  const responder = (valor: string) =>
    setRespostas((atual) => ({ ...atual, [pergunta.id]: valor }));

  const concluir = () => {
    setEnviando(true);
    // Sem backend ainda: o destino é a tela que mostra o Estrategista
    // escrevendo, que é exatamente o que acontece depois do envio de verdade.
    window.setTimeout(() => router.push('/plano/estrategico?geracao=gerando'), 700);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      {/*
        O topo é fixo e carrega duas coisas: onde a pessoa está e de onde ela
        veio. O logotipo não é enfeite — numa tela sem moldura, ele é a única
        pista de em qual produto ela está respondendo isto.
      */}
      <header className="sticky top-0 z-10 flex flex-col gap-4 bg-paper px-6 pt-6 pb-4">
        <div className="mx-auto flex w-full max-w-(--medida-largura-de-leitura) items-center justify-between gap-4">
          <Logotipo />
          <p className="text-apoio text-muted tabular-nums">
            {indice + 1} de {PERGUNTAS.length}
          </p>
        </div>

        <div
          className="mx-auto flex w-full max-w-(--medida-largura-de-leitura) gap-1.5"
          aria-hidden
        >
          {PERGUNTAS.map((outra, posicao) => (
            <span
              key={outra.id}
              className={cn(
                'h-1 flex-1 rounded-controle transition-colors duration-(--movimento-padrao) ease-out',
                posicao <= indice ? 'bg-signal-600' : 'bg-line',
              )}
            />
          ))}
        </div>
      </header>

      {/*
        `flex-1` com o conteúdo no topo, não centralizado verticalmente: a
        pergunta de texto livre é muito mais alta que a de escolha, e centrar
        faria o título saltar de posição a cada avanço — exatamente o que o §4
        proíbe.
      */}
      <main className="flex-1 px-6 pb-32">
        <div className="mx-auto flex w-full max-w-(--medida-largura-de-leitura) flex-col gap-8 pt-8">
          <div className="flex flex-col gap-3">
            {/* `tabIndex={-1}` para receber foco por código sem entrar na
                ordem de tabulação. */}
            <h1
              ref={titulo}
              tabIndex={-1}
              className="text-titulo-de-pagina font-semibold text-ink foco-visivel"
            >
              {pergunta.titulo}
            </h1>
            <p className="max-w-[62ch] text-corpo text-muted">{pergunta.apoio}</p>
          </div>

          {pergunta.tipo === 'escolha' && pergunta.opcoes !== undefined ? (
            <GrupoDeOpcoes
              /*
                O rótulo do grupo repetiria o `<h1>` na tela, então ele vai
                para o `<legend>` e o cartão fica só com as opções. O
                `GrupoDeOpcoes` exige o rótulo de propósito — é o que nomeia o
                conjunto para quem ouve —, e aqui a pergunta é esse nome.
              */
              rotulo={pergunta.titulo}
              opcoes={pergunta.opcoes}
              valor={resposta}
              aoEscolher={responder}
              rotuloOculto
            />
          ) : pergunta.tipo === 'texto-livre' ? (
            <AreaDeTexto
              rotulo={pergunta.titulo}
              rows={5}
              limite={pergunta.limite ?? 600}
              escrito={resposta.length}
              value={resposta}
              onChange={(evento) => responder(evento.target.value)}
              placeholder={pergunta.placeholder ?? ''}
              rotuloOculto
              required={pergunta.opcional !== true}
            />
          ) : (
            <Campo
              rotulo={pergunta.titulo}
              value={resposta}
              onChange={(evento) => responder(evento.target.value)}
              placeholder={pergunta.placeholder ?? ''}
              rotuloOculto
              required={pergunta.opcional !== true}
            />
          )}

          {pergunta.opcional === true ? (
            <p className="text-apoio text-muted">
              Pode deixar em branco. O plano vai propor um valor, e você decide depois.
            </p>
          ) : null}
        </div>
      </main>

      {/*
        O rodapé é fixo, e isso foi decidido pelo celular: com o teclado aberto
        numa tela de 390px, um rodapé que rola junto com o conteúdo empurra
        "Continuar" para fora da janela — foi o mesmo defeito que separou a
        navegação do `Assistente` do corpo dele.
      */}
      <footer className="fixed inset-x-0 bottom-0 border-t border-line bg-paper px-6 py-4">
        <div className="mx-auto flex w-full max-w-(--medida-largura-de-leitura) items-center gap-3">
          {/* "Voltar" some na primeira pergunta em vez de ficar cinza: não há
              nada antes, e um botão desabilitado ali sugeriria que há. */}
          {indice > 0 ? (
            <Botao variante="fantasma" onClick={() => setIndice(indice - 1)}>
              <Icone de={Voltar} tamanho="acao" />
              Voltar
            </Botao>
          ) : null}

          <Botao
            variante="primaria"
            tamanho="lg"
            className="ml-auto"
            disabled={!respondida}
            carregando={ultima && enviando}
            onClick={() => (ultima ? concluir() : setIndice(indice + 1))}
          >
            {ultima ? 'Montar meu plano' : 'Continuar'}
            {!ultima ? <Icone de={Avancar} tamanho="acao" /> : null}
          </Botao>
        </div>
      </footer>
    </div>
  );
}
