'use client';

import { useState } from 'react';
import { Botao } from './Botao';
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
 */
export function KillSwitch({
  interrompido,
  alvo,
  onAlternar,
}: {
  interrompido: boolean;
  /** O que exatamente será interrompido. Vai no texto da confirmação. */
  alvo: string;
  onAlternar: (proximo: boolean) => void;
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

      {confirmando ? (
        <div className="flex flex-col gap-2">
          <p className="text-apoio text-paper/80">
            {interrompido
              ? `Retomar a escrita dos agentes em ${alvo}?`
              : `Interromper a escrita dos agentes em ${alvo}?`}
          </p>
          <div className="flex flex-col gap-2">
            <Botao
              tamanho="sm"
              variante={interrompido ? 'secundaria' : 'perigo'}
              onClick={() => {
                onAlternar(!interrompido);
                setConfirmando(false);
              }}
            >
              {interrompido ? 'Retomar escrita' : 'Interromper escrita'}
            </Botao>
            {/* Espaçador entre destrutiva e a saída: ação destrutiva nunca
                adjacente à alternativa (§Von Restorff / fluxo §8). */}
            <Botao
              tamanho="sm"
              variante="fantasma"
              className="text-paper hover:bg-paper/10"
              onClick={() => setConfirmando(false)}
            >
              Cancelar
            </Botao>
          </div>
        </div>
      ) : (
        <Botao
          tamanho="sm"
          variante={interrompido ? 'secundaria' : 'perigo'}
          onClick={() => setConfirmando(true)}
        >
          {interrompido ? 'Retomar escrita' : 'Interromper escrita'}
        </Botao>
      )}
    </div>
  );
}
