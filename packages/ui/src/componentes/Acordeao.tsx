'use client';

import { useId, useState, type ReactNode } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Aprovado, Avancar } from '../icones';

export type PassoDoAcordeao = {
  id: string;
  titulo: string;
  /** Marca o passo como cumprido. O acordeão não decide isso — quem chama decide. */
  concluido?: boolean;
  conteudo: ReactNode;
};

/**
 * Acordeão de passos — docs/design-system.md §3 (Zeigarnik) e ADR-0007 §2.
 *
 * Um passo aberto por vez, e o aberto é sempre o primeiro não concluído. Isso
 * não é preferência: o §3 (Hick e Miller) limita quantas decisões cabem numa
 * tela, e o trabalho desta é dizer **qual é o próximo passo**, não oferecer
 * cinco. Abrir vários de uma vez devolveria a pergunta à pessoa.
 *
 * Numeração porque o conteúdo **é** uma sequência — a ordem importa e o passo
 * 3 depende do 1. O §"visual structure is information" só admite marcador
 * numerado quando isso é verdade, e aqui é.
 *
 * O botão inteiro é o alvo, com `aria-expanded` e `aria-controls`: o padrão
 * de disclosure, não um `<div>` com `onClick`.
 */
export function Acordeao({
  rotulo,
  passos,
  className,
}: {
  /** Nomeia o grupo para quem chega por leitor de tela. */
  rotulo: string;
  passos: PassoDoAcordeao[];
  className?: string;
}) {
  const prefixo = useId();
  const primeiroAberto = passos.find((p) => p.concluido !== true)?.id ?? passos[0]?.id ?? null;
  const [aberto, setAberto] = useState<string | null>(primeiroAberto);

  return (
    <div
      role="group"
      aria-label={rotulo}
      className={cn('flex flex-col rounded-container border border-line bg-paper', className)}
    >
      {passos.map((passo, indice) => {
        const estaAberto = passo.id === aberto;
        const idConteudo = `${prefixo}-${passo.id}`;

        return (
          <div key={passo.id} className="border-b border-line last:border-b-0">
            <h3>
              <button
                type="button"
                aria-expanded={estaAberto}
                aria-controls={idConteudo}
                onClick={() => setAberto(estaAberto ? null : passo.id)}
                className={cn(
                  'flex w-full items-center gap-4 px-5 py-4 text-left',
                  'transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist',
                  // Para dentro: o cabeçalho ocupa a largura inteira e encosta
                  // na borda do acordeão, então um anel para fora seria
                  // cortado pelo contêiner.
                  'foco-visivel [--foco-offset-local:-2px]',
                )}
              >
                <Marcador numero={indice + 1} concluido={passo.concluido === true} />

                <span
                  className={cn(
                    'flex-1 text-titulo-de-card',
                    estaAberto ? 'font-medium text-ink' : 'text-ink',
                  )}
                >
                  {passo.titulo}
                </span>

                {/*
                  A seta gira em vez de trocar de glifo: a rotação mostra que é
                  o mesmo controle mudando de estado, e trocar o desenho faria
                  o olho procurar o que sumiu.
                */}
                <Icone
                  de={Avancar}
                  tamanho="acao"
                  className={cn(
                    'text-muted transition-transform duration-(--movimento-padrao) ease-out',
                    estaAberto ? '-rotate-90' : 'rotate-90',
                  )}
                />
              </button>
            </h3>

            {/*
              `inert` é o que de fato fecha o passo. A utilidade `revelavel`
              esconde por altura e opacidade, que são propriedades visuais: sem
              isto, os links e botões do passo fechado continuavam recebendo Tab
              e sendo anunciados pelo leitor de tela. Quem navega por teclado
              atravessava conteúdo invisível, e quem usa leitor de tela ouvia um
              passo que a tela dizia estar fechado.
            */}
            <div
              id={idConteudo}
              inert={!estaAberto}
              className="revelavel"
              data-aberto={estaAberto ? 'sim' : 'nao'}
            >
              <div>
                {/* O recuo alinha o conteúdo com o título, não com o marcador. */}
                <div className="px-5 pb-5 pl-[3.75rem]">{passo.conteudo}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * O número vira marca de confirmação quando o passo fecha.
 *
 * Os dois estados são forma **e** cor: o §1.3 não aceita a cor sozinha, e um
 * número azul-claro contra um número cinza é exatamente a distinção que some
 * para quem não distingue os dois.
 */
function Marcador({ numero, concluido }: { numero: number; concluido: boolean }) {
  return (
    <span
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-controle text-micro font-medium tabular-nums',
        'transition-colors duration-(--movimento-rapido) ease-out',
        concluido ? 'bg-signal-600 text-paper' : 'border border-line-strong text-muted',
      )}
    >
      {concluido ? (
        <Icone de={Aprovado} tamanho="acao" rotulo="Concluído" />
      ) : (
        <span aria-hidden>{numero}</span>
      )}
    </span>
  );
}
