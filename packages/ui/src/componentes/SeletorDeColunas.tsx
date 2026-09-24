'use client';

import { useId, useRef, useState } from 'react';
import { cn } from '../cn';
import { Botao } from './Botao';
import { Caixa } from './Caixa';
import { Icone } from './Icone';
import { Popover } from './Popover';
import { Colunas as IconeDeColunas } from '../icones';
import type { ColunaDeTabela } from './Tabela';

/**
 * Escolher quais colunas a tabela mostra — docs/design-system.md §4.
 *
 * **Por que existe.** A tabela de campanhas tem quatro colunas porque quatro
 * é o que responde "está valendo a pena?" sem estourar a largura de um
 * celular. Mas quem já entendeu os quatro quer o quinto: alcance para saber
 * se o público é grande o bastante, cliques para separar "ninguém viu" de
 * "viram e ignoraram". Mostrar tudo para todo mundo resolve o segundo caso
 * quebrando o primeiro. Um controle resolve os dois, e é o que todo
 * gerenciador de anúncios faz — a Lei de Jakob de novo.
 *
 * **Por que `Popover` e não `Modal`.** Escolher coluna é ajuste de passagem,
 * feito olhando a tabela atrás. Um modal escureceria justamente aquilo que a
 * pessoa está tentando decidir se quer ver.
 *
 * **A coluna travada aparece marcada e desabilitada, não some.** Sumir faz
 * procurar o que não existe; aparecer travada responde "esta não sai" sem
 * exigir que a pessoa tente.
 *
 * **O componente não guarda a escolha.** Quem chama decide se ela sobrevive à
 * navegação — hoje o navegador, amanhã a preferência da conta. Guardar aqui
 * fixaria a resposta errada nos dois momentos.
 */
export function SeletorDeColunas<T>({
  colunas,
  visiveis,
  aoMudar,
  padrao,
  className,
}: {
  /** Todas as colunas possíveis, na ordem em que aparecem na tabela. */
  colunas: Array<ColunaDeTabela<T>>;
  /** As chaves visíveis agora. */
  visiveis: string[];
  aoMudar: (chaves: string[]) => void;
  /**
   * As chaves do estado inicial, para o "restaurar". Sem isto, quem
   * desmarcou seis colunas precisa remarcar seis vezes para voltar ao que
   * tinha antes de mexer — e a saída de um experimento tem de custar um
   * gesto, não seis.
   */
  padrao?: string[];
  className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const gatilho = useRef<HTMLButtonElement>(null);
  const idDoPainel = useId();

  const opcionais = colunas.filter((coluna) => coluna.fixa !== true);
  const ocultas = opcionais.filter((coluna) => !visiveis.includes(coluna.chave)).length;

  const alternar = (chave: string, marcar: boolean) => {
    // Reconstruída a partir da ordem das colunas, não do histórico de
    // cliques: sem isto, remarcar "Alcance" depois de "Cliques" jogaria
    // Alcance para o fim, e a tabela mudaria de ordem sem ninguém pedir.
    const proximas = colunas
      .map((coluna) => coluna.chave)
      .filter((outra) =>
        outra === chave ? marcar : visiveis.includes(outra),
      );

    aoMudar(proximas);
  };

  // `ml-auto` e não só o `justify-between` de quem chama: numa barra que
  // embrulha, o botão cai sozinho numa linha nova, e ali o `justify-between`
  // não tem contra quem alinhar — ele encosta à esquerda. O painel se ancora
  // pela direita do gatilho, então o gatilho encostado à esquerda joga o
  // painel para fora da tela. Medido a 390px.
  return (
    <div className={cn('relative ml-auto', className)}>
      <Botao
        ref={gatilho}
        variante="secundaria"
        tamanho="sm"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={idDoPainel}
        onClick={() => setAberto((atual) => !atual)}
      >
        <Icone de={IconeDeColunas} tamanho="acao" />
        Colunas
        {/*
          O contador só aparece quando há algo escondido, e diz o quê em
          palavras para quem ouve. Um "2" solo ao lado de "Colunas" é lido
          como "duas colunas", que é o oposto do que significa.
        */}
        {ocultas > 0 ? (
          <>
            <span aria-hidden className="text-micro text-muted tabular-nums">
              {ocultas} oculta{ocultas > 1 ? 's' : ''}
            </span>
            <span className="sr-only">
              {ocultas} coluna{ocultas > 1 ? 's ocultas' : ' oculta'}
            </span>
          </>
        ) : null}
      </Botao>

      <Popover
        aberto={aberto}
        aoFechar={() => setAberto(false)}
        titulo="Colunas da tabela"
        gatilho={gatilho}
        abrirPara="baixo"
        alinhar="fim"
        id={idDoPainel}
      >
        <div className="flex flex-col gap-1 p-2">
          <p className="px-2 pt-1 pb-2 text-apoio font-medium text-ink">Mostrar na tabela</p>

          {colunas.map((coluna) => (
            <Caixa
              key={coluna.chave}
              rotulo={coluna.rotulo}
              marcado={coluna.fixa === true || visiveis.includes(coluna.chave)}
              desabilitado={coluna.fixa === true}
              aoMarcar={(marcar) => alternar(coluna.chave, marcar)}
            />
          ))}

          {padrao !== undefined ? (
            <div className="mt-1 border-t border-line pt-2">
              <Botao
                variante="fantasma"
                tamanho="sm"
                onClick={() => aoMudar(padrao)}
                className="w-full justify-center"
              >
                Restaurar o padrão
              </Botao>
            </div>
          ) : null}
        </div>
      </Popover>
    </div>
  );
}
