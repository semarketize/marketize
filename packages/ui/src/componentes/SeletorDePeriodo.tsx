'use client';

import { useId } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Prazo } from '../icones';

/**
 * A janela de tempo que governa os números de uma tela — §7 e fluxo §4.
 *
 * **Presets, não calendário.** A pergunta real de quem tem loja é "como foi
 * esta semana?", não "de 3 a 17 de setembro". Um calendário completo pede duas
 * decisões (data inicial e final) onde uma bastaria, e o §3 é sobre
 * exatamente isso. Intervalo livre entra quando alguém precisar comparar com
 * um período específico — e aí é outro controle, não este maior.
 *
 * **Toda tela que mostra número precisa declarar o período dele.** "148
 * resultados" sem janela é um número sem significado: desde ontem? desde
 * sempre? É por isso que este controle fica junto do título e não escondido
 * num filtro.
 *
 * `radiogroup` à mão, e não `<input type="radio">` como o `GrupoDeOpcoes`: ali
 * a escolha é conteúdo de formulário, que se envia; aqui é um controle de
 * visualização, que muda a tela na hora. A diferença aparece no anúncio do
 * leitor de tela — "selecionado" contra "marcado" — e é a mesma distinção que
 * faz `Interruptor` usar `role="switch"`.
 */
export type OpcaoDePeriodo = { valor: string; rotulo: string };

export function SeletorDePeriodo({
  rotulo = 'Período dos números',
  opcoes,
  ativo,
  aoEscolher,
  className,
}: {
  rotulo?: string;
  opcoes: OpcaoDePeriodo[];
  ativo: string;
  aoEscolher: (valor: string) => void;
  className?: string;
}) {
  const id = useId();

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {/* O ícone acompanha o grupo e não carrega significado sozinho — o
          rótulo acessível abaixo é quem nomeia o controle (§1.9). */}
      <Icone de={Prazo} tamanho="acao" className="shrink-0 text-muted" aria-hidden />

      <span id={id} className="sr-only">
        {rotulo}
      </span>

      <div
        role="radiogroup"
        aria-labelledby={id}
        className="flex flex-wrap gap-1 rounded-controle border border-line bg-paper p-1"
      >
        {opcoes.map((opcao) => {
          const selecionado = opcao.valor === ativo;

          return (
            <button
              key={opcao.valor}
              type="button"
              role="radio"
              aria-checked={selecionado}
              onClick={() => aoEscolher(opcao.valor)}
              className={cn(
                'alvo-de-toque rounded-controle px-3 py-1.5 text-apoio whitespace-nowrap',
                'transition-colors duration-(--movimento-rapido) ease-out',
                'foco-visivel',
                selecionado
                  ? 'bg-signal-600 font-medium text-paper'
                  : 'text-muted hover:bg-mist hover:text-ink',
              )}
            >
              {opcao.rotulo}
            </button>
          );
        })}
      </div>
    </div>
  );
}
