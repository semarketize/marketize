'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Botao, CartaoDeMidia, GradeDeCartoes, Modal, Selo, aparenciaDeBotao } from '@marketize/ui';
import type { Criativo } from '@marketize/core/dominio';

/**
 * Grade de criativos que abre um visor — o padrão de **imagem**, oposto ao de
 * documento.
 *
 * A distinção vem do ADR-0007: rota própria para o que é documento longo,
 * linkável por WhatsApp e precisa sobreviver a um refresh; camada sobre a
 * página para a consulta rápida. Uma imagem é a segunda coisa — abre, se olha,
 * e devolve quem olhou para a mesma posição da grade. Fosse rota, ver três
 * peças seguidas custaria três navegações e três voltas, cada uma perdendo o
 * lugar.
 */
export function GaleriaDePecas({ criativos }: { criativos: Criativo[] }) {
  const [aberto, setAberto] = useState<Criativo | null>(null);

  return (
    <>
      <GradeDeCartoes>
        {criativos.map((criativo) => (
          <CartaoDeMidia
            key={criativo.id}
            titulo={criativo.nome}
            // Quadrada na grade, proporção real no visor: aqui o assunto é a
            // coleção, e alinhar os rótulos vale mais; lá o assunto é a peça.
            proporcao="quadrado"
            imagem={criativo.imagem}
            alt={criativo.nome}
            aoAbrir={() => setAberto(criativo)}
            selo={
              criativo.aprovado ? (
                <Selo tom="aprovado">Aprovado</Selo>
              ) : (
                <Selo tom="pendente">Em revisão</Selo>
              )
            }
          />
        ))}
      </GradeDeCartoes>

      <Visor criativo={aberto} aoFechar={() => setAberto(null)} />
    </>
  );
}

/**
 * Montado sob condição para a imagem trocar de verdade entre uma peça e outra
 * — o `Modal` mantém `children` no DOM enquanto fechado, e reaproveitar a
 * mesma árvore deixaria a imagem anterior aparecendo por um quadro antes da
 * nova decodificar.
 */
function Visor({ criativo, aoFechar }: { criativo: Criativo | null; aoFechar: () => void }) {
  if (criativo === null) return null;

  return (
    <Modal
      aberto
      tamanho="lg"
      titulo={criativo.nome}
      descricao={`Formato ${criativo.formato}`}
      aoFechar={aoFechar}
      acoes={
        <>
          {/*
            A ação de uma peça pronta é virar anúncio, e é só isso que o MVP
            faz com ela. O botão leva ao assistente, que é onde a escolha
            acontece de verdade — repeti-la aqui criaria dois lugares para a
            mesma decisão.
          */}
          <Link href="/anuncios" className={aparenciaDeBotao({ variante: 'primaria' })}>
            Usar numa campanha
          </Link>

          <Botao variante="fantasma" onClick={aoFechar}>
            Fechar
          </Botao>
        </>
      }
    >
      {/*
        `<img>` com `object-contain`, e não `Miniatura`: a Miniatura recorta
        para caber numa proporção nomeada (§1.10), que é o certo numa grade e
        o errado aqui — quem abriu a peça quer ver a peça inteira, inclusive
        as bordas que o recorte comeria.
      */}
      <img
        src={criativo.imagem}
        alt={criativo.nome}
        // 55vh e não mais: acima disso a imagem empurra a situação da peça
        // para fora da dobra do modal, e "em revisão" é justamente o que muda
        // o que a pessoa pode fazer com ela. Medido na janela mais baixa que o
        // produto suporta.
        className="mx-auto max-h-[55vh] w-auto rounded-midia bg-(--midia-superficie-de-espera) object-contain"
      />

      <div className="mt-4 flex flex-wrap items-center gap-3 text-apoio text-muted">
        {criativo.aprovado ? (
          <Selo tom="aprovado">Aprovado</Selo>
        ) : (
          <Selo tom="pendente">Em revisão</Selo>
        )}
      </div>
    </Modal>
  );
}
