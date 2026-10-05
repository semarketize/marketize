'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AreaDeTexto, Botao, Icone, cn } from '@marketize/ui';
import { Enviar, Insight, Ocultar, Suporte } from '@marketize/ui/icones';
import type { ContextoDoAssistente } from '../../_dados/assistente';
import { responderSobre, type Troca } from './respostas-do-assistente';

/**
 * A janela do agente no portal — ADR-0017.
 *
 * **Painel, não modal.** O ADR §3 diz que a pergunta nasce olhando um número;
 * um modal escurece a tela e tira da vista exatamente o que motivou perguntar.
 * O painel desliza ao lado e o conteúdo continua legível — em telas estreitas
 * ele ocupa a largura toda, porque ali não há "ao lado".
 *
 * **O botão é redondo e pequeno de propósito.** Houve um flutuante antes, e
 * ele foi removido por cobrir ação a ponto de deixá-la inclicável: era um
 * retângulo com rótulo, e a largura foi o que atrapalhou. 56px circulares
 * cabem na quina que as telas já deixam livre.
 */
export function Assistente({ contexto }: { contexto: ContextoDoAssistente }) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <BotaoDoAssistente aberto={aberto} aoAlternar={() => setAberto((a) => !a)} />
      {aberto ? <Painel contexto={contexto} aoFechar={() => setAberto(false)} /> : null}
    </>
  );
}

function BotaoDoAssistente({ aberto, aoAlternar }: { aberto: boolean; aoAlternar: () => void }) {
  return (
    <button
      type="button"
      onClick={aoAlternar}
      aria-expanded={aberto}
      aria-label={aberto ? 'Fechar o assistente' : 'Perguntar ao agente'}
      className={cn(
        'fixed right-6 bottom-6 z-40 flex size-14 items-center justify-center rounded-full',
        'bg-signal-600 text-paper shadow-dropdown transition-colors duration-(--movimento-rapido) ease-out',
        'hover:bg-signal-700 active:bg-signal-800 foco-visivel',
        // Recolhe onde o canto é da ação principal (ADR-0017 §4). O seletor
        // mora no CSS global porque depende de um irmão distante: a barra de
        // aprovação vive dentro do `<main>`, e este botão é filho do layout.
        'assistente-flutuante',
      )}
    >
      <Icone de={aberto ? Ocultar : Insight} tamanho="destaque" />
    </button>
  );
}

function Painel({ contexto, aoFechar }: { contexto: ContextoDoAssistente; aoFechar: () => void }) {
  const [trocas, setTrocas] = useState<Troca[]>([]);
  const [pergunta, setPergunta] = useState('');
  const fim = useRef<HTMLDivElement>(null);
  const idDoTitulo = useId();

  // Fechar com Esc: o painel não captura o foco como um modal, então a tecla
  // é o que dá a saída de teclado sem obrigar a tabular até o botão.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [aoFechar]);

  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [trocas]);

  function perguntar(texto: string) {
    const limpo = texto.trim();
    if (limpo === '') return;
    setTrocas((atuais) => [...atuais, responderSobre(limpo, contexto)]);
    setPergunta('');
  }

  return (
    <aside
      aria-labelledby={idDoTitulo}
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 flex max-h-[min(640px,85dvh)] flex-col',
        'rounded-t-container border-t border-line bg-paper shadow-modal',
        'amplo:inset-x-auto amplo:right-6 amplo:bottom-24 amplo:w-[min(420px,calc(100vw-3rem))]',
        'amplo:rounded-container amplo:border',
      )}
    >
      <header className="flex items-center gap-3 border-b border-line px-5 py-4">
        <Icone de={Insight} tamanho="destaque" className="shrink-0 text-signal-600" />
        <div className="min-w-0 flex-1">
          <p id={idDoTitulo} className="text-corpo font-medium text-ink">
            Pergunte ao agente
          </p>
          <p className="truncate text-micro text-muted">
            Ele está olhando os dados de {contexto.negocio}
          </p>
        </div>
        <Botao variante="fantasma" tamanho="sm" onClick={aoFechar}>
          Fechar
        </Botao>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        {trocas.length === 0 ? <Abertura aoEscolher={perguntar} /> : null}

        <ul className="flex flex-col gap-5">
          {trocas.map((t, i) => (
            <li key={i} className="flex flex-col gap-3">
              <p className="ml-auto max-w-[85%] rounded-container bg-signal-50 px-4 py-2.5 text-corpo text-ink">
                {t.pergunta}
              </p>
              <div className="max-w-[92%]">
                <p className="whitespace-pre-line text-corpo text-ink">{t.resposta}</p>
                {t.saida === undefined ? null : (
                  <p className="mt-3">
                    <a
                      href={t.saida.href}
                      className="text-apoio font-medium text-signal-600 foco-visivel"
                    >
                      {t.saida.rotulo}
                    </a>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>

        <div ref={fim} />
      </div>

      <form
        className="flex flex-col gap-3 border-t border-line px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          perguntar(pergunta);
        }}
      >
        <AreaDeTexto
          rotulo="Sua pergunta"
          rotuloOculto
          rows={2}
          placeholder="Escreva sua pergunta"
          value={pergunta}
          onChange={(e) => setPergunta(e.target.value)}
          onKeyDown={(e) => {
            // Enter envia, Shift+Enter quebra linha: é o que o público já
            // aprendeu no WhatsApp, que é o outro lugar onde ele fala com o
            // mesmo agente.
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              perguntar(pergunta);
            }
          }}
        />

        <div className="flex items-center justify-between gap-3">
          {/*
            O limite é dito antes, não depois de alguém pedir. O agente desta
            janela lê e recomenda; executar passa pelo motor de autonomia
            (ADR-0017 §2), e prometer o contrário aqui seria a interface
            mentindo sobre o que acontece a seguir.
          */}
          <p className="text-micro text-muted">Ele responde e recomenda. Quem executa é você.</p>
          <Botao type="submit" variante="primaria" tamanho="sm" disabled={pergunta.trim() === ''}>
            Perguntar
            <Icone de={Enviar} tamanho="acao" />
          </Botao>
        </div>
      </form>
    </aside>
  );
}

/**
 * O vazio é convite, não espera (§4).
 *
 * Perguntas prontas, e não uma caixa em branco: quem abre pela primeira vez
 * não sabe o que dá para perguntar, e "em que posso ajudar?" devolve a dúvida
 * para quem a tinha. As três são as que o dono de negócio de fato faz.
 */
function Abertura({ aoEscolher }: { aoEscolher: (pergunta: string) => void }) {
  return (
    <div className="mb-5 flex flex-col gap-3">
      <p className="text-apoio text-muted">
        Ele conhece suas campanhas, seus números e seu plano. Alguma destas?
      </p>

      <div className="flex flex-col gap-2">
        {SUGESTOES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => aoEscolher(s)}
            className="rounded-campo border border-line px-4 py-2.5 text-left text-apoio text-ink transition-colors duration-(--movimento-rapido) ease-out hover:border-line-strong hover:bg-mist foco-visivel"
          >
            {s}
          </button>
        ))}
      </div>

      <p className="flex items-center gap-2 text-micro text-muted">
        <Icone de={Suporte} tamanho="inline" />
        Para falar com uma pessoa, use o rodapé do Início.
      </p>
    </div>
  );
}

const SUGESTOES = [
  'O que eu posso fazer para melhorar meus resultados?',
  'Qual campanha está indo melhor?',
  'Vale a pena aumentar minha verba?',
];
