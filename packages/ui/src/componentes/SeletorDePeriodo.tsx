'use client';

import { useId } from 'react';
import { cn } from '../cn';
import { Campo } from './Campo';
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

/** O valor reservado para a faixa escolhida à mão. */
export const PERIODO_PERSONALIZADO = 'personalizado';

export type FaixaDeDatas = { de: string; ate: string };

export function SeletorDePeriodo({
  rotulo = 'Período dos números',
  opcoes,
  ativo,
  aoEscolher,
  faixa,
  aoMudarFaixa,
  className,
}: {
  rotulo?: string;
  opcoes: OpcaoDePeriodo[];
  ativo: string;
  aoEscolher: (valor: string) => void;
  /**
   * Liga a opção "Personalizado". Ausente, o seletor só oferece os atalhos.
   *
   * Os atalhos existem porque a pergunta real de quem tem loja é "como foi
   * esta semana?", e um calendário pede duas decisões onde uma bastaria. Mas
   * "de quando até quando" é pergunta legítima — comparar com a semana do Dia
   * das Mães, por exemplo — e negá-la obrigaria a pessoa a sair da tela.
   */
  faixa?: FaixaDeDatas;
  aoMudarFaixa?: (faixa: FaixaDeDatas) => void;
  className?: string;
}) {
  const id = useId();
  const temPersonalizado = faixa !== undefined && aoMudarFaixa !== undefined;

  const lista = temPersonalizado
    ? [...opcoes, { valor: PERIODO_PERSONALIZADO, rotulo: 'Personalizado' }]
    : opcoes;

  return (
    <div className={cn('flex flex-col items-end gap-2', className)}>
      <div className="flex items-center gap-2">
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
          {lista.map((opcao) => {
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

      {/*
        Os campos aparecem **abaixo** do seletor, não num popover: são dois
        controles que a pessoa preenche em sequência e confere junto, e um
        painel flutuante aqui só acrescentaria uma camada para fechar. Eles só
        existem quando a opção está escolhida — mostrá-los desabilitados
        ocuparia a linha o tempo todo para não fazer nada.
      */}
      {temPersonalizado && ativo === PERIODO_PERSONALIZADO ? (
        <div className="flex flex-wrap items-end gap-3">
          <Campo
            rotulo="De"
            type="date"
            value={faixa.de}
            max={faixa.ate === '' ? undefined : faixa.ate}
            onChange={(e) => aoMudarFaixa({ ...faixa, de: e.target.value })}
          />
          <Campo
            rotulo="Até"
            type="date"
            value={faixa.ate}
            // O mínimo do fim é o começo: sem isto, "de 20/09 até 10/09"
            // compila numa faixa negativa e a tela mostra zero em tudo, sem
            // dizer por quê.
            min={faixa.de === '' ? undefined : faixa.de}
            onChange={(e) => aoMudarFaixa({ ...faixa, ate: e.target.value })}
          />
        </div>
      ) : null}
    </div>
  );
}
