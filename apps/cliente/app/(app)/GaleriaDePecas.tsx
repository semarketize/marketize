'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Botao, CartaoDeMidia, GradeDeCartoes, Modal, Selo, aparenciaDeBotao } from '@marketize/ui';
import type { Criativo } from '@marketize/fixtures';

/**
 * Uma peça na galeria, já resolvida no servidor.
 *
 * O projeto vem junto em vez de o cliente procurar: quem monta a galeria já
 * sabe de onde cada peça saiu, e mandar a lista inteira de projetos para o
 * navegador só para refazer essa conta seria pagar duas vezes pela mesma
 * resposta.
 */
export type PecaNaGaleria = {
  criativo: Criativo;
  projeto?: { id: string; nome: string };
};

/**
 * Grade de peças que abre um visor — o padrão de **imagem**, oposto ao de
 * projeto.
 *
 * A distinção vem do ADR-0007, que já decidiu isso para o plano: rota própria
 * para o que é documento longo, linkável por WhatsApp e precisa sobreviver a
 * um refresh; camada sobre a página para a consulta rápida. Um projeto é a
 * primeira coisa — tem estratégia, anúncios, peças, e alguém vai querer mandar
 * o endereço dele para outra pessoa. Uma imagem é a segunda: abre, se olha, e
 * devolve quem olhou para a mesma posição da galeria.
 *
 * Fosse rota, ver três peças seguidas custaria três navegações e três voltas,
 * cada uma perdendo o lugar na grade.
 */
export function GaleriaDePecas({ pecas }: { pecas: PecaNaGaleria[] }) {
  const [aberta, setAberta] = useState<PecaNaGaleria | null>(null);

  return (
    <>
      <GradeDeCartoes>
        {pecas.map((peca) => (
          <CartaoDeMidia
            key={peca.criativo.id}
            titulo={peca.criativo.nome}
            // Quadrada na grade, proporção real no visor: aqui o assunto é a
            // coleção, e alinhar os rótulos vale mais; lá o assunto é a peça.
            proporcao="quadrado"
            imagem={peca.criativo.imagem}
            alt={peca.criativo.nome}
            aoAbrir={() => setAberta(peca)}
            {...(peca.projeto !== undefined ? { descricao: peca.projeto.nome } : {})}
            selo={
              peca.criativo.aprovado ? (
                <Selo tom="aprovado">Aprovado</Selo>
              ) : (
                <Selo tom="pendente">Em revisão</Selo>
              )
            }
          />
        ))}
      </GradeDeCartoes>

      <Visor peca={aberta} aoFechar={() => setAberta(null)} />
    </>
  );
}

/**
 * Montado sob condição para a imagem trocar de verdade entre uma peça e outra
 * — o `Modal` mantém `children` no DOM enquanto fechado, e reaproveitar a
 * mesma árvore deixaria a imagem anterior aparecendo por um quadro antes da
 * nova decodificar.
 */
function Visor({ peca, aoFechar }: { peca: PecaNaGaleria | null; aoFechar: () => void }) {
  if (peca === null) return null;

  const { criativo, projeto } = peca;

  return (
    <Modal
      aberto
      tamanho="lg"
      titulo={criativo.nome}
      descricao={projeto !== undefined ? `Criado para ${projeto.nome}` : 'Ainda sem projeto'}
      aoFechar={aoFechar}
      acoes={
        <>
          {/*
            Publicar é o que se quer fazer com uma peça pronta, e por isso
            abre a lista — mas o Gerenciagram ainda não existe. O botão leva
            à tela dele, que explica o que vem e oferece pedir para a equipe:
            é o mesmo caminho honesto das outras ferramentas, não um controle
            que finge publicar.
          */}
          <Link
            href="/ferramentas/gerenciagram"
            className={aparenciaDeBotao({ variante: 'primaria' })}
          >
            Publicar no Instagram
          </Link>

          {projeto !== undefined ? (
            <Link
              href={`/projetos/${projeto.id}`}
              className={aparenciaDeBotao({ variante: 'secundaria' })}
            >
              Ver o projeto
            </Link>
          ) : null}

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

      {/* Uma linha, não uma lista de definições: são dois dados curtos, e
          empilhá-los em colunas custaria a altura que a imagem usa melhor. */}
      <div className="mt-4 flex flex-wrap items-center gap-3 text-apoio text-muted">
        {criativo.aprovado ? (
          <Selo tom="aprovado">Aprovado</Selo>
        ) : (
          <Selo tom="pendente">Em revisão</Selo>
        )}
        <span>Formato {criativo.formato}</span>
      </div>
    </Modal>
  );
}
