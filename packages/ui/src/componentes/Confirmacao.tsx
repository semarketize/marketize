'use client';

import type { ReactNode } from 'react';
import { Botao } from './Botao';
import { Modal } from './Modal';

/**
 * Confirmação de ação irreversível — docs/design-system.md §4 e
 * fluxo-e-navegacao.md §6 (F8).
 *
 * **Por que a pergunta não é uma prop livre.** O §4 exige que a confirmação
 * nomeie o objeto: "Bloquear a conta da Padaria Souza?", nunca "Tem certeza?".
 * Enquanto o título era texto livre, a regra dependia de cada tela lembrar dela
 * — e as duas implementações que existiam já divergiam entre si. Aqui o título
 * se monta de `acao` + `objeto`, então a pergunta genérica deixa de ser
 * escrevível.
 *
 * O rótulo do botão nasce do mesmo verbo, o que dá de graça a continuidade de
 * verbo do §4: a pergunta diz "Bloquear…?" e o botão diz "Bloquear".
 *
 * `alertdialog` e não `dialog`: o leitor de tela anuncia a consequência junto
 * com a pergunta, em vez de esperar o foco chegar nela. Quando o desfecho é
 * irreversível, ouvir a consequência depois de já ter decidido não serve.
 */
export function Confirmacao({
  aberto,
  acao,
  objeto,
  descricao,
  aoConfirmar,
  aoFechar,
  confirmar,
  cancelar = 'Cancelar',
  destrutiva = true,
  carregando = false,
  children,
}: {
  aberto: boolean;
  /** O verbo, no infinitivo: "Bloquear", "Interromper", "Pausar", "Revogar". */
  acao: string;
  /** O que sofre a ação, com artigo: "a conta da Padaria Souza". */
  objeto: string;
  /** A consequência, em uma frase. O que muda no mundo depois do sim. */
  descricao?: string | undefined;
  aoConfirmar: () => void;
  aoFechar: () => void;
  /** Rótulo do botão. Nasce do verbo — sobrescreva só para encurtar. */
  confirmar?: string;
  cancelar?: string;
  /**
   * Desligue para confirmação que não destrói nada — retomar a escrita dos
   * agentes, por exemplo. Muda o botão de perigo contornado para primária.
   */
  destrutiva?: boolean;
  carregando?: boolean;
  /** Detalhe ou erro. Um `Alerta` aqui já se anuncia sozinho. */
  children?: ReactNode;
}) {
  return (
    <Modal
      aberto={aberto}
      papel="alertdialog"
      tamanho="sm"
      titulo={`${acao} ${objeto}?`}
      descricao={descricao}
      aoFechar={aoFechar}
      acoes={
        <>
          <Botao
            variante={destrutiva ? 'perigo' : 'primaria'}
            carregando={carregando}
            onClick={aoConfirmar}
          >
            {confirmar ?? acao}
          </Botao>

          {/* §3 (Fitts) e fluxo §8 — a destrutiva nunca encosta na saída. O
              gap das ações sozinho deixa 12px entre os dois, distância que um
              dedo apressado erra. */}
          <span aria-hidden className="w-4" />

          <Botao variante="fantasma" onClick={aoFechar} disabled={carregando}>
            {cancelar}
          </Botao>
        </>
      }
    >
      {children}
    </Modal>
  );
}
