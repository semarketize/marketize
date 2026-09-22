'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Botao, Icone, aparenciaDeBotao, elo, useAvisos } from '@marketize/ui';
import { Aprovado, Avancar, Confirmar, Voltar } from '@marketize/ui/icones';
import { useProgresso } from '../../ProgressoDoAluno';

type Vizinha = { slug: string; titulo: string };

/**
 * Concluir a aula e ir para a próxima.
 *
 * **O "Próxima" agora é um link de verdade.** Antes ele apontava para
 * `/aprender` — prometia a aula seguinte e devolvia a lista. No fim do curso
 * não há próxima, e a tela diz isso em vez de inventar um destino.
 *
 * **Marcar como concluída não pede confirmação.** Marcar errado custa um
 * número torto na trilha, e perguntar "tem certeza?" para isso é como se
 * ensina alguém a clicar em sim sem ler — o que estraga a confirmação nas
 * telas onde ela importa. A saída certa é agir na hora e deixar a volta à mão,
 * no toast.
 */
export function RodapeDaAula({
  idDaAula,
  titulo,
  cursoSlug,
  cursoTitulo,
  anterior,
  proxima,
}: {
  idDaAula: string;
  titulo: string;
  cursoSlug: string;
  cursoTitulo: string;
  anterior?: Vizinha;
  proxima?: Vizinha;
}) {
  const { concluida, alternar, registrarVisita } = useProgresso();
  const avisar = useAvisos();

  const jaConcluida = concluida(idDaAula);

  // Registra a aula aberta — é o ponteiro que o herói de `/aprender` segue. O
  // provedor ignora a escrita quando o valor não muda, então isto não
  // dispara renderização em cadeia.
  useEffect(() => {
    registrarVisita(idDaAula);
  }, [idDaAula, registrarVisita]);

  const marcar = () => {
    alternar(idDaAula);

    if (!jaConcluida) {
      avisar({
        tom: 'sucesso',
        mensagem: 'Aula concluída',
        detalhe: `“${titulo}” entrou no seu progresso.`,
        acao: { rotulo: 'Desfazer', aoAcionar: () => alternar(idDaAula) },
      });
    }
  };

  return (
    <div className="flex flex-col gap-5 border-t border-line pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {jaConcluida ? (
          <Botao variante="secundaria" onClick={marcar}>
            {/* Ícone mais texto: o certo verde sozinho não diria que clicar de
                novo desmarca, e cor não transmite estado sozinha (§2). */}
            <Icone de={Aprovado} tamanho="acao" className="text-aprovado" />
            Concluída — desmarcar
          </Botao>
        ) : (
          <Botao variante="primaria" onClick={marcar}>
            <Icone de={Confirmar} tamanho="acao" />
            Marcar como concluída
          </Botao>
        )}

        {proxima !== undefined ? (
          <Link
            href={`/aprender/${cursoSlug}/${proxima.slug}`}
            className={aparenciaDeBotao({ variante: 'fantasma' })}
          >
            <span className="inline-flex items-center gap-2">
              Próxima: {proxima.titulo}
              <Icone de={Avancar} tamanho="acao" />
            </span>
          </Link>
        ) : (
          <p className="text-apoio text-muted">
            Esta é a última aula de {cursoTitulo}.{' '}
            <Link href={`/aprender/${cursoSlug}`} className={elo}>
              Voltar ao curso
            </Link>
          </p>
        )}
      </div>

      {anterior !== undefined ? (
        <Link
          href={`/aprender/${cursoSlug}/${anterior.slug}`}
          className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
        >
          <Icone de={Voltar} tamanho="acao" />
          Anterior: {anterior.titulo}
        </Link>
      ) : null}
    </div>
  );
}
