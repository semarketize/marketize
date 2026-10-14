'use client';

import { useState, type ReactNode } from 'react';
import { Botao } from './Botao';
import { Confirmacao } from './Confirmacao';
import { cn } from '../cn';

/**
 * O controle mais perigoso do produto — docs/design-system.md §7 e
 * fluxo-e-navegacao.md §4.
 *
 * Três regras que ele não pode violar:
 *
 *   1. O estado atual é sempre legível, nunca escondido atrás de menu. Por
 *      isso ele mora na moldura, fixo no rodapé da sidebar, e não é item de
 *      navegação.
 *   2. Estado por texto, não por cor. Quem não distingue as cores precisa
 *      saber se a escrita dos agentes está ligada ou interrompida.
 *   3. Confirmação nomeando o objeto: "Interromper a escrita dos agentes em
 *      todas as contas?" — nunca "Tem certeza?" (§4, consentimento).
 *
 * No celular ele fica **fora da gaveta** (§12): quem abre o painel gestor no
 * telefone está numa emergência, e enterrar o controle de emergência atrás
 * de um toque a mais é o erro exato a não cometer.
 *
 * A confirmação era um bloco inline que nascia dentro da própria sidebar, sem
 * papel declarado e sem mover o foco: para quem usa leitor de tela, o botão
 * trocava de significado em silêncio. Agora é a `Confirmacao` — mesma regra do
 * §4 que o resto do produto usa, e o controle mais perigoso deixa de ter uma
 * implementação só dele.
 */
export function KillSwitch({
  interrompido,
  alvo,
  onAlternar,
  children,
}: {
  interrompido: boolean;
  /**
   * Onde a interrupção vale, **com a preposição já contraída**: "em todas as
   * contas", "na conta da Padaria Souza". Entra direto na pergunta, e o
   * componente não tem como adivinhar a contração — montar "em" + alvo aqui
   * dentro produzia "em a conta da Padaria Souza".
   */
  alvo: string;
  onAlternar: (proximo: boolean) => void;
  /**
   * O que entra **dentro** da confirmação, antes do sim.
   *
   * Existe para o motivo: toda ação de operador pede um, e o lugar dele é o
   * instante da decisão — depois, ninguém lembra o que viu na tela. Fica
   * opcional porque o componente não pode exigir o que nem toda superfície
   * tem onde guardar; quem passa, passa o campo já ligado ao próprio estado.
   */
  children?: ReactNode;
}) {
  const [confirmando, setConfirmando] = useState(false);

  return (
    <div className="flex flex-col gap-3 rounded-container border border-paper/20 p-3">
      <div className="flex flex-col gap-1">
        <p className="text-micro text-paper/60">Escrita dos agentes</p>
        <p className="flex items-center gap-2 text-apoio font-medium text-paper">
          <span
            aria-hidden
            className={cn('size-1.5 rounded-full', interrompido ? 'bg-rejeitado' : 'bg-aprovado')}
          />
          {interrompido ? 'Interrompida' : 'Ativa'}
        </p>
      </div>

      <Botao
        tamanho="sm"
        variante={interrompido ? 'secundaria' : 'perigo'}
        onClick={() => setConfirmando(true)}
      >
        {interrompido ? 'Retomar escrita' : 'Interromper escrita'}
      </Botao>

      <Confirmacao
        aberto={confirmando}
        acao={interrompido ? 'Retomar' : 'Interromper'}
        objeto={`a escrita dos agentes ${alvo}`}
        descricao={
          interrompido
            ? 'Os agentes voltam a alterar campanhas dentro da política de autonomia.'
            : 'Nenhum agente altera campanha até alguém retomar. As campanhas no ar continuam rodando.'
        }
        confirmar={interrompido ? 'Retomar escrita' : 'Interromper escrita'}
        // Retomar não destrói nada: devolve o produto ao estado normal.
        destrutiva={!interrompido}
        aoConfirmar={() => {
          onAlternar(!interrompido);
          setConfirmando(false);
        }}
        aoFechar={() => setConfirmando(false)}
      >
        {children}
      </Confirmacao>
    </div>
  );
}
