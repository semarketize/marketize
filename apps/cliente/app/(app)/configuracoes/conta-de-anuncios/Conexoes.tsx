'use client';

import { useState, useTransition } from 'react';
import { Botao, Campo, Confirmacao, Modal, useAvisos } from '@marketize/ui';
import { desconectarDaMeta } from '../../ativar/conectar/acoes';

/**
 * Revogar o acesso à Meta — o mesmo gesto de `/ativar/conectar`, aqui.
 *
 * **Era um `setTimeout`.** O botão clicava, o toast dizia "acesso revogado",
 * e nada acontecia: nem na Meta, nem no banco. Quem usava voltava para
 * `/ativar/conectar` e lia "Conta conectada" — com razão de não acreditar em
 * nenhuma das duas telas.
 *
 * Agora chama a mesma ação da outra tela, que pausa o que está no ar, devolve
 * as permissões na Meta e apaga a conexão. Ela termina em `/ativar/conectar`,
 * de propósito: é lá que fica o botão de conectar de novo, e quem acabou de
 * desconectar é exatamente quem pode querer reconectar em seguida.
 */
export function RevogarAcesso({ conta }: { conta: string }) {
  const [perguntando, setPerguntando] = useState(false);
  const [revogando, iniciar] = useTransition();

  return (
    <>
      <Botao tamanho="sm" variante="perigo" onClick={() => setPerguntando(true)}>
        Revogar acesso
      </Botao>

      <Confirmacao
        aberto={perguntando}
        acao="Revogar"
        objeto={`o acesso à conta ${conta}`}
        descricao="As campanhas no ar são pausadas antes, para não gastarem sem ninguém acompanhando, e a autorização é devolvida na Meta. Nada é apagado: tudo continua na sua conta de anúncios, e dá para conectar de novo quando quiser."
        aoConfirmar={() => {
          iniciar(async () => {
            await desconectarDaMeta();
          });
        }}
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
