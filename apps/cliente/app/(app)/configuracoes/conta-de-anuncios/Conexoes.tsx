'use client';

import { useState } from 'react';
import { Botao, Campo, Confirmacao, Modal, useAvisos } from '@marketize/ui';

/**
 * Os dois controles de verdade desta tela — revogar o acesso e mudar o teto.
 *
 * Eram botões sem `onClick`: clicavam e nada acontecia. Os dois mexem em
 * dinheiro de anúncio, e são exatamente os que o §4 manda confirmar nomeando
 * o objeto.
 *
 * Sem backend, o efeito é local e o `Aviso` é quem fecha o ciclo — a
 * continuidade de verbo que o §4 pede ("Revogar" → "Revogando" → "Acesso
 * revogado") só termina com o toast.
 */
export function RevogarAcesso({ plataforma }: { plataforma: string }) {
  const [perguntando, setPerguntando] = useState(false);
  const [revogando, setRevogando] = useState(false);
  const [revogado, setRevogado] = useState(false);
  const avisar = useAvisos();

  const revogar = () => {
    setRevogando(true);
    window.setTimeout(() => {
      setRevogando(false);
      setPerguntando(false);
      setRevogado(true);
      avisar({
        tom: 'atencao',
        mensagem: `Acesso à conta ${plataforma} revogado`,
        detalhe: 'As campanhas foram pausadas. Nada foi apagado — elas continuam na sua conta.',
        acao: {
          rotulo: 'Desfazer',
          aoAcionar: () => {
            setRevogado(false);
            avisar({ tom: 'sucesso', mensagem: `Acesso à conta ${plataforma} restaurado` });
          },
        },
      });
    }, 600);
  };

  if (revogado) {
    return (
      <Botao tamanho="sm" onClick={() => setRevogado(false)}>
        Reconectar
      </Botao>
    );
  }

  return (
    <>
      <Botao tamanho="sm" variante="perigo" onClick={() => setPerguntando(true)}>
        Revogar acesso
      </Botao>

      <Confirmacao
        aberto={perguntando}
        acao="Revogar"
        objeto={`o acesso à conta ${plataforma}`}
        descricao="As campanhas que estão no ar serão pausadas na hora, e os agentes param de trabalhar nesta conta. Nada é apagado: tudo continua na sua conta de anúncios, e dá para reconectar depois."
        aoConfirmar={revogar}
        aoFechar={() => setPerguntando(false)}
        carregando={revogando}
      />
    </>
  );
}

/**
 * O teto que os agentes não ultrapassam.
 *
 * Modal e não confirmação: aqui a pessoa **digita** um valor, e `Confirmacao`
 * existe para perguntas de sim ou não. Fechar no backdrop fica desligado pelo
 * motivo de sempre — há algo digitado a perder.
 */
export function MudarOTeto({ atual }: { atual: string }) {
  const [aberto, setAberto] = useState(false);
  const [teto, setTeto] = useState(atual);
  const [salvo, setSalvo] = useState(atual);
  const [salvando, setSalvando] = useState(false);
  const avisar = useAvisos();

  const salvar = () => {
    setSalvando(true);
    const anterior = salvo;
    window.setTimeout(() => {
      setSalvando(false);
      setSalvo(teto);
      setAberto(false);
      avisar({
        tom: 'sucesso',
        mensagem: `Teto mensal alterado para ${teto}`,
        detalhe: 'Vale a partir de agora, inclusive para as campanhas que o agente cria sozinho.',
        acao: {
          rotulo: 'Voltar ao anterior',
          aoAcionar: () => {
            setSalvo(anterior);
            setTeto(anterior);
            avisar({ tom: 'informacao', mensagem: `Teto mensal de volta para ${anterior}` });
          },
        },
      });
    }, 600);
  };

  return (
    <>
      <div className="flex flex-col items-end gap-1">
        <Botao onClick={() => setAberto(true)} aria-haspopup="dialog">
          Mudar o teto
        </Botao>
        {salvo !== atual ? (
          <p className="text-micro text-muted tabular-nums">Agora: {salvo}</p>
        ) : null}
      </div>

      {aberto ? (
        <Modal
          aberto
          titulo="Mudar o teto de gasto"
          descricao="Nenhuma campanha sobe nem tem verba aumentada se o total do mês passar deste valor — inclusive as que o agente cria sozinho."
          aoFechar={() => setAberto(false)}
          fecharNoBackdrop={false}
          tamanho="sm"
          acoes={
            <>
              <Botao
                variante="primaria"
                carregando={salvando}
                onClick={salvar}
                disabled={teto.trim() === ''}
              >
                Salvar o teto
              </Botao>
              <Botao variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Botao>
            </>
          }
        >
          <Campo
            rotulo="Teto mensal"
            apoio="Vale para a verba de anúncio, que você paga direto à plataforma. O fee da Marketize é calculado sobre ela."
            inputMode="decimal"
            required
            value={teto}
            onChange={(e) => setTeto(e.target.value)}
          />
        </Modal>
      ) : null}
    </>
  );
}
