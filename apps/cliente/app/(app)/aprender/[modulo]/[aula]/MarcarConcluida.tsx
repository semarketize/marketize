'use client';

import { useState } from 'react';
import { Botao, Icone, useAvisos } from '@marketize/ui';
import { Aprovado, Confirmar } from '@marketize/ui/icones';

/**
 * Concluir uma aula — o caso que mais precisa de "desfazer" e menos de
 * confirmação.
 *
 * Marcar errado não custa nada além de um número torto na trilha, e perguntar
 * "tem certeza?" para isso é como se ensina alguém a clicar em sim sem ler —
 * o que estraga a confirmação nas telas onde ela importa de verdade. A saída
 * certa é o contrário: agir na hora e deixar a volta à mão, no toast.
 *
 * O botão troca de estado em vez de sumir. Um controle que desaparece depois
 * do clique não deixa a pessoa corrigir, e tira a única pista visível de que a
 * aula foi marcada.
 */
export function MarcarConcluida({ titulo }: { titulo: string }) {
  const [concluida, setConcluida] = useState(false);
  const avisar = useAvisos();

  const marcar = () => {
    setConcluida(true);
    avisar({
      tom: 'sucesso',
      mensagem: 'Aula concluída',
      detalhe: `“${titulo}” entrou no seu progresso.`,
      acao: {
        rotulo: 'Desfazer',
        aoAcionar: () => setConcluida(false),
      },
    });
  };

  if (concluida) {
    return (
      <Botao variante="secundaria" onClick={() => setConcluida(false)}>
        {/*
          Ícone mais texto: o certo verde sozinho não diria que clicar de novo
          desmarca, e cor nunca transmite estado sozinha (§2).
        */}
        <Icone de={Aprovado} tamanho="acao" className="text-aprovado" />
        Concluída — desmarcar
      </Botao>
    );
  }

  return (
    <Botao variante="primaria" onClick={marcar}>
      <Icone de={Confirmar} tamanho="acao" />
      Marcar como concluída
    </Botao>
  );
}
