'use client';

import { useState } from 'react';
import {
  Botao,
  CartaoDeMidia,
  Confirmacao,
  GradeDeCartoes,
  Icone,
  Modal,
  Selo,
  useAvisos,
} from '@marketize/ui';
import { Pausar, Retomar } from '@marketize/ui/icones';
import type { Criativo } from '@marketize/fixtures';

/**
 * Pausar e retomar uma campanha.
 *
 * Pausar passa por `Confirmacao` nomeando o objeto (§4): é dinheiro parando
 * de ser investido, e a pessoa precisa ler o nome da campanha antes de
 * confirmar. Retomar **não** passa — voltar a gastar dentro de um teto que a
 * própria pessoa definiu é a operação reversível das duas, e confirmar tudo é
 * como se ensina alguém a clicar em "sim" sem ler.
 *
 * O `Aviso` com "Desfazer" fecha o ciclo do §4: "Pausar" → "Pausando" →
 * "Campanha pausada", com a saída de volta enquanto o toast estiver na tela.
 */
export function PausarCampanha({ nome }: { nome: string }) {
  const [pausada, setPausada] = useState(false);
  const [perguntando, setPerguntando] = useState(false);
  const [mudando, setMudando] = useState(false);
  const avisar = useAvisos();

  const pausar = () => {
    setMudando(true);
    window.setTimeout(() => {
      setMudando(false);
      setPerguntando(false);
      setPausada(true);
      avisar({
        tom: 'atencao',
        mensagem: 'Campanha pausada',
        detalhe: 'Ela para de gastar agora. O que já foi investido continua contando nos resultados.',
        acao: { rotulo: 'Retomar', aoAcionar: retomar },
      });
    }, 600);
  };

  const retomar = () => {
    setPausada(false);
    avisar({ tom: 'sucesso', mensagem: 'Campanha no ar de novo' });
  };

  if (pausada) {
    return (
      <Botao onClick={retomar}>
        <Icone de={Retomar} tamanho="acao" />
        Retomar campanha
      </Botao>
    );
  }

  return (
    <>
      <Botao onClick={() => setPerguntando(true)}>
        <Icone de={Pausar} tamanho="acao" />
        Pausar campanha
      </Botao>

      <Confirmacao
        aberto={perguntando}
        acao="Pausar"
        objeto={`a campanha “${nome}”`}
        descricao="Ela para de gastar imediatamente e some dos leilões. Nada é apagado: os resultados que já vieram continuam contando, e dá para retomar quando quiser."
        confirmar="Pausar"
        aoConfirmar={pausar}
        aoFechar={() => setPerguntando(false)}
        carregando={mudando}
      />
    </>
  );
}

/**
 * Trocar o criativo de um anúncio — a ação que o MVP **nunca** automatiza,
 * nem com política adulterada.
 *
 * Por isso ela é uma escolha visual e não uma confirmação: a pessoa precisa
 * ver o que está escolhendo. Só criativos aprovados entram na grade — oferecer
 * um não aprovado seria oferecer algo que a plataforma pode recusar depois,
 * e a recusa chegaria como erro sem causa aparente.
 */
export function TrocarCriativo({ aprovados }: { aprovados: Criativo[] }) {
  const [aberto, setAberto] = useState(false);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [trocando, setTrocando] = useState(false);
  const avisar = useAvisos();

  const trocar = () => {
    const alvo = aprovados.find((c) => c.id === escolhido);
    if (alvo === undefined) return;

    setTrocando(true);
    window.setTimeout(() => {
      setTrocando(false);
      setAberto(false);
      setEscolhido(null);
      avisar({
        tom: 'sucesso',
        mensagem: `Pedido de troca enviado: ${alvo.nome}`,
        detalhe: 'A equipe aplica e avisa aqui. O anúncio atual continua no ar até lá.',
      });
    }, 700);
  };

  return (
    <>
      <Botao onClick={() => setAberto(true)} aria-haspopup="dialog">
        Escolher outro
      </Botao>

      {aberto ? (
        <Modal
          aberto
          titulo="Escolher outro criativo"
          descricao="Só aparecem os que já foram aprovados para uso em anúncio. O atual continua no ar até a troca ser aplicada."
          aoFechar={() => setAberto(false)}
          tamanho="lg"
          acoes={
            <>
              <Botao
                variante="primaria"
                carregando={trocando}
                onClick={trocar}
                disabled={escolhido === null}
              >
                Pedir a troca
              </Botao>
              <Botao variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Botao>
            </>
          }
        >
          <GradeDeCartoes>
            {aprovados.map((criativo) => {
              const selecionado = criativo.id === escolhido;

              return (
                <CartaoDeMidia
                  key={criativo.id}
                  titulo={criativo.nome}
                  descricao={criativo.formato}
                  imagem={criativo.imagem}
                  alt={criativo.nome}
                  proporcao="quadrado"
                  aoAbrir={() => setEscolhido(selecionado ? null : criativo.id)}
                  // Spread condicional, e não `undefined` explícito:
                  // `exactOptionalPropertyTypes` recusa passar a prop vazia.
                  //
                  // Selo e borda juntos: cor nunca transmite estado sozinha
                  // (§2), e numa grade de miniaturas parecidas a borda azul
                  // sem rótulo seria a única pista de qual está escolhido.
                  {...(selecionado
                    ? {
                        selo: <Selo tom="aprovado">Escolhido</Selo>,
                        className: 'border-signal-600',
                      }
                    : {})}
                />
              );
            })}
          </GradeDeCartoes>
        </Modal>
      ) : null}
    </>
  );
}
