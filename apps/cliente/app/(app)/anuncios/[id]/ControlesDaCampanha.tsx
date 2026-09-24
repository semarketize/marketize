'use client';

import { useState } from 'react';
import {
  Botao,
  CartaoDeMidia,
  GradeDeCartoes,
  Interruptor,
  Modal,
  Selo,
  useAvisos,
} from '@marketize/ui';
import type { Criativo, EstadoDaCampanha } from '@marketize/fixtures';

/**
 * Pausar e retomar — o **mesmo** gesto da lista, de propósito.
 *
 * Antes esta tela pedia `Confirmacao` para pausar e a lista não pedia. Duas
 * telas com comportamentos diferentes para a mesma ação obrigam a pessoa a
 * descobrir, por tentativa, qual das duas vai perguntar algo — e o argumento
 * da lista é o que vence: pausar é reversível, é o gesto mais repetido do
 * produto, e confirmar o que é reversível é como se ensina alguém a clicar em
 * "sim" sem ler, o que estraga a confirmação nas telas onde ela importa
 * (apagar, despublicar). A rede é o desfazer no aviso, que é o padrão do
 * próprio Gerenciador da Meta.
 *
 * Interruptor e não um par de botões porque aqui ele também **mostra** o
 * estado: com dois botões, "Pausar campanha" precisa ser lido ao contrário
 * para se concluir que a campanha está no ar.
 */
export function InterruptorDaCampanha({
  nome,
  estadoInicial,
}: {
  nome: string;
  estadoInicial: EstadoDaCampanha;
}) {
  const [estado, setEstado] = useState(estadoInicial);
  const avisar = useAvisos();

  // Campanha em revisão não tem o que pausar: nada subiu ainda. Um
  // interruptor desabilitado aqui sugeriria que há algo rodando.
  if (estado === 'em_revisao') return null;

  const alternar = (ligar: boolean) => {
    const anterior = estado;
    setEstado(ligar ? 'ativa' : 'pausada');

    avisar({
      tom: ligar ? 'sucesso' : 'atencao',
      mensagem: ligar ? `“${nome}” ativada` : `“${nome}” pausada`,
      detalhe: ligar
        ? 'Ela volta a gastar verba a partir de agora.'
        : 'Ela para de gastar agora. O que já foi investido continua contando nos resultados.',
      acao: { rotulo: 'Desfazer', aoAcionar: () => setEstado(anterior) },
    });
  };

  return (
    <Interruptor
      rotulo="Status da campanha"
      ligado={estado === 'ativa'}
      aoAlternar={alternar}
      textoLigado="Ativo"
      textoDesligado="Pausada"
    />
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
