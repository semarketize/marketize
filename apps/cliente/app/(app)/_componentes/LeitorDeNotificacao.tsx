'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Alerta,
  AreaDeTexto,
  BlocoDaEquipe,
  BlocoDoAgente,
  Botao,
  Modal,
  aparenciaDeBotao,
} from '@marketize/ui';
import type { Notificacao } from '@marketize/core/dominio';

/**
 * A leitura de uma notificação — modal padrão, sobre o painel.
 *
 * Existe porque notificação nem sempre é aviso curto: quando a equipe escreve
 * pelo painel gestor, é uma mensagem de gente para gente, e o painel lateral
 * mostra dela só uma linha. Cortar com reticências o que um operador escreveu
 * é perder justamente o conteúdo que fez valer a pena notificar.
 *
 * `Modal` e não `Popover`: ler uma mensagem inteira é o oposto de consultar de
 * passagem — interrompe de propósito, e o fundo inerte é o que tira o resto da
 * tela da disputa enquanto se lê.
 *
 * **Montado sob condição, não escondido.** O `Modal` mantém `children` no DOM
 * enquanto fechado, para poder animar a saída; aqui isso deixaria o rascunho
 * de uma resposta sobreviver à abertura da notificação seguinte. Montar só
 * quando há o que ler zera o campo a cada leitura, que é o comportamento
 * certo — e o próprio JSDoc do `Modal` aponta esta saída.
 */
export function LeitorDeNotificacao({
  notificacao,
  aoFechar,
}: {
  notificacao: Notificacao | null;
  aoFechar: () => void;
}) {
  if (notificacao === null) return null;

  return <Leitura key={notificacao.id} notificacao={notificacao} aoFechar={aoFechar} />;
}

function Leitura({ notificacao, aoFechar }: { notificacao: Notificacao; aoFechar: () => void }) {
  const { titulo, mensagem, quando, origem, agente, destino } = notificacao;
  const podeResponder = origem === 'equipe';

  const [resposta, setResposta] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function enviar(): void {
    setEnviando(true);
    setErro(null);
    // Falha honesta, como no formulário de solicitação: sem o módulo de
    // mensagens, fingir que a resposta chegou a alguém é pior do que dizer
    // que ainda não chega. Marcar como lida é estado desta tela e pode ser
    // local; entregar um texto a outra pessoa, não.
    window.setTimeout(() => {
      setEnviando(false);
      setErro('O envio ainda não está ligado. Falta o módulo de solicitações, que é a Fase 8.');
    }, 600);
  }

  return (
    <Modal
      aberto
      titulo={titulo}
      descricao={quando}
      aoFechar={aoFechar}
      // Há um rascunho de resposta em jogo: clicar fora por engano não pode
      // descartar o que a pessoa escreveu.
      fecharNoBackdrop={!podeResponder}
      acoes={
        <>
          {podeResponder ? (
            <Botao
              variante="primaria"
              carregando={enviando}
              disabled={resposta.trim() === ''}
              onClick={enviar}
            >
              Enviar resposta
            </Botao>
          ) : null}

          {destino !== undefined ? (
            <Link href={destino.href} className={aparenciaDeBotao({ variante: 'secundaria' })}>
              {destino.rotulo}
            </Link>
          ) : null}

          <Botao variante="fantasma" onClick={aoFechar}>
            Fechar
          </Botao>
        </>
      }
    >
      <Corpo mensagem={mensagem} quando={quando} origem={origem} agente={agente} />

      {podeResponder ? (
        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5">
          {erro !== null ? <Alerta tom="erro">{erro}</Alerta> : null}

          <AreaDeTexto
            rotulo="Responder"
            apoio="A equipe recebe junto com o histórico desta conversa."
            rows={4}
            value={resposta}
            onChange={(evento) => setResposta(evento.target.value)}
          />
        </div>
      ) : null}
    </Modal>
  );
}

/**
 * A mesma mensagem se lê diferente conforme quem a escreveu, e o §4 não deixa
 * isso a gosto: saída de agente carrega os três sinais de atribuição, resposta
 * de pessoa tem bloco próprio e neutro, e aviso de sistema não finge ser
 * nenhum dos dois.
 */
function Corpo({
  mensagem,
  quando,
  origem,
  agente,
}: {
  mensagem: string;
  quando: string;
  origem: Notificacao['origem'];
  agente: Notificacao['agente'];
}) {
  const texto = mensagem.split('\n\n').map((paragrafo) => (
    <p key={paragrafo.slice(0, 40)} className="text-corpo text-ink not-first:mt-3">
      {paragrafo}
    </p>
  ));

  if (origem === 'agente' && agente !== undefined) {
    return (
      <BlocoDoAgente agente={agente} quando={quando} variante="compacto">
        {texto}
      </BlocoDoAgente>
    );
  }

  if (origem === 'equipe') {
    return <BlocoDaEquipe quando={quando}>{texto}</BlocoDaEquipe>;
  }

  return <div className="max-w-[68ch]">{texto}</div>;
}
