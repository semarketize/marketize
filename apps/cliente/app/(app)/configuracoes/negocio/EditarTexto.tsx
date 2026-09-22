'use client';

import { useRef, useState } from 'react';
import { AreaDeTexto, Botao, Card, Modal, TituloDeCard, useAvisos } from '@marketize/ui';

/**
 * Um bloco de texto do negócio que a pessoa pode reescrever — tom de voz,
 * quem é o cliente.
 *
 * **O texto editado fica na tela.** Os dois botões "Editar" não tinham
 * `onClick`; agora o valor vive em estado e o card mostra o que foi salvo.
 * Sem isso, a pessoa salvaria, veria o texto antigo de volta e concluiria que
 * não funcionou — que é o pior desfecho de um formulário.
 *
 * **Por que modal e não edição no lugar.** O campo aqui é um parágrafo, não
 * uma linha: editar in loco faria o card crescer e empurrar todo o resto da
 * página para baixo no instante do clique, e o §4 é explícito que nada salta
 * de posição. O modal também dá lugar para a explicação de *como* escrever,
 * que é a parte que muda a qualidade da resposta.
 */
export function EditarTexto({
  titulo,
  inicial,
  apoio,
  exemplo,
}: {
  titulo: string;
  inicial: string;
  /** Como escrever bem este campo. É o que separa resposta útil de genérica. */
  apoio: string;
  exemplo: string;
}) {
  const [texto, setTexto] = useState(inicial);
  const [rascunho, setRascunho] = useState(inicial);
  const [aberto, setAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);
  const avisar = useAvisos();

  const abrir = () => {
    // O rascunho parte sempre do que está salvo: reabrir depois de cancelar
    // não pode trazer de volta o que a pessoa descartou.
    setRascunho(texto);
    setAberto(true);
  };

  const salvar = () => {
    setSalvando(true);
    const anterior = texto;
    window.setTimeout(() => {
      setSalvando(false);
      setTexto(rascunho.trim());
      setAberto(false);
      avisar({
        tom: 'sucesso',
        mensagem: `${titulo} atualizado`,
        detalhe: 'Os agentes releem isto antes do próximo plano.',
        acao: {
          rotulo: 'Desfazer',
          aoAcionar: () => {
            setTexto(anterior);
            avisar({ tom: 'informacao', mensagem: `${titulo} voltou ao texto anterior` });
          },
        },
      });
    }, 600);
  };

  return (
    <Card className="flex flex-col gap-3">
      <TituloDeCard>{titulo}</TituloDeCard>
      <p className="text-corpo text-ink">{texto}</p>

      <Botao variante="fantasma" className="w-fit" onClick={abrir} aria-haspopup="dialog">
        Editar
      </Botao>

      {aberto ? (
        <Modal
          aberto
          titulo={`Editar: ${titulo.toLowerCase()}`}
          descricao={apoio}
          aoFechar={() => setAberto(false)}
          fecharNoBackdrop={false}
          focoInicial={campo}
          acoes={
            <>
              <Botao
                variante="primaria"
                carregando={salvando}
                onClick={salvar}
                disabled={rascunho.trim() === ''}
              >
                Salvar
              </Botao>
              <Botao variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Botao>
            </>
          }
        >
          <AreaDeTexto
            ref={campo}
            rotulo={titulo}
            placeholder={exemplo}
            required
            rows={5}
            limite={600}
            escrito={rascunho.length}
            value={rascunho}
            onChange={(e) => setRascunho(e.target.value)}
          />
        </Modal>
      ) : null}
    </Card>
  );
}
