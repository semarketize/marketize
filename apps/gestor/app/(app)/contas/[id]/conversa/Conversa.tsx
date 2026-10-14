'use client';

import { useState } from 'react';
import { Alerta, AreaDeTexto, Botao, Card, Selo, cn, useAvisos } from '@marketize/ui';
import {
  assumirConversa,
  devolverConversa,
  mandarMensagem,
  type ResultadoDoAtendimento,
} from './acoes';

export type FalaNaTela = {
  id: string;
  papel: 'pessoa' | 'agente';
  texto: string;
  quando: string;
};

/**
 * A conversa do cliente, lida e respondida pelo painel.
 *
 * **Dois botões, e a diferença entre eles é a decisão do produto.** "Mandar
 * mensagem" fala uma vez e o agente segue respondendo. "Assumir a conversa"
 * **cala o agente** para aquele contato até alguém devolver — e é o que evita
 * o pior cenário do suporte: o cliente recebendo duas respostas contraditórias
 * sobre o mesmo problema, uma do operador e uma da máquina, com a da máquina
 * chegando depois.
 *
 * A janela de 24 horas é mostrada **antes** de a pessoa escrever. A Cloud API
 * só entrega texto livre dentro dela, e o único template aprovado é o de
 * código de verificação, que não carrega texto — deixar escrever para falhar
 * no envio seria deixar o operador achar que falou.
 */
export function Conversa({
  accountId,
  nomeDaConta,
  falas,
  janelaAbertaAte,
  atendimento,
}: {
  accountId: string;
  nomeDaConta: string;
  falas: FalaNaTela[];
  /** ISO, ou indefinido quando a pessoa nunca escreveu. */
  janelaAbertaAte?: string | undefined;
  atendimento?: { desde: string; motivo: string; devolveEm: string } | undefined;
}) {
  const [texto, setTexto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [trabalhando, setTrabalhando] = useState(false);
  const avisar = useAvisos();

  const janelaAberta =
    janelaAbertaAte !== undefined && new Date(janelaAbertaAte).getTime() > Date.now();
  const atendendo = atendimento !== undefined;

  async function mandar() {
    if (texto.trim() === '' || trabalhando) return;
    setTrabalhando(true);
    try {
      const resultado = await mandarMensagem({ accountId, texto });
      if (resultado.tipo === 'enviado') {
        setTexto('');
        avisar({
          tom: 'sucesso',
          mensagem: 'Mandado',
          detalhe: `Chegou no WhatsApp de ${nomeDaConta}.`,
        });
        return;
      }
      const explicacao = EXPLICACAO[resultado.tipo];
      avisar({
        tom: 'atencao',
        mensagem: 'Não foi',
        ...(explicacao === undefined ? {} : { detalhe: explicacao }),
      });
    } finally {
      setTrabalhando(false);
    }
  }

  async function alternarAtendimento() {
    if (trabalhando) return;
    setTrabalhando(true);
    try {
      const resultado: ResultadoDoAtendimento = atendendo
        ? await devolverConversa({ accountId })
        : await assumirConversa({ accountId, motivo });
      if (resultado.tipo === 'assumido') {
        setMotivo('');
        avisar({
          tom: 'informacao',
          mensagem: 'Conversa assumida',
          detalhe: 'O agente não responde este contato até você devolver — ou por 24 horas.',
        });
        return;
      }
      if (resultado.tipo === 'devolvido') {
        avisar({ tom: 'sucesso', mensagem: 'Devolvida ao agente' });
        return;
      }
      avisar({
        tom: 'atencao',
        mensagem: 'Não deu',
        detalhe:
          resultado.tipo === 'recusada'
            ? resultado.porque
            : resultado.tipo === 'ja_atendido'
              ? 'Outra pessoa da equipe já está atendendo este contato.'
              : 'Não havia atendimento aberto.',
      });
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {atendendo ? (
        <Alerta tom="informacao">
          <strong>Você está atendendo esta conversa.</strong> O agente não responde este contato
          enquanto isto estiver aqui, e volta sozinho em 24 horas se ninguém devolver antes. Motivo:{' '}
          {atendimento.motivo}
        </Alerta>
      ) : null}

      <Card className="flex flex-col gap-4">
        {/*
          Da mais antiga para a mais nova, como uma conversa se lê. A rolagem
          natural leva ao fim, que é onde está o que importa.
        */}
        <div className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto">
          {falas.length === 0 ? (
            <p className="text-corpo text-muted">Nenhuma mensagem ainda.</p>
          ) : (
            falas.map((fala) => (
              <div
                key={fala.id}
                className={cn(
                  'max-w-[52ch] rounded-container px-4 py-3',
                  fala.papel === 'pessoa' ? 'bg-mist' : 'ml-auto bg-signal-50',
                )}
              >
                <p className="text-micro font-medium text-muted">
                  {fala.papel === 'pessoa' ? nomeDaConta : 'Marketize'} · {fala.quando}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-corpo text-ink">{fala.texto}</p>
              </div>
            ))
          )}
        </div>
      </Card>

      {/*
        **A janela fechada é dita antes, não depois.** Sem isto o operador
        escreve, manda, e a mensagem simplesmente não chega — e ele segue
        achando que falou.
      */}
      {janelaAberta ? null : (
        <Alerta tom="atencao">
          <strong>A janela de 24 horas fechou.</strong>{' '}
          {janelaAbertaAte === undefined
            ? 'Esta pessoa nunca escreveu para o agente, então o WhatsApp não aceita mensagem nossa.'
            : 'A Meta só entrega mensagem escrita por nós até 24 horas depois da última mensagem da pessoa.'}{' '}
          Para falar agora é preciso que ela escreva primeiro, ou um modelo de mensagem aprovado na
          Meta — que ainda não existe fora do código de verificação.
        </Alerta>
      )}

      <div className="flex flex-col gap-3">
        <AreaDeTexto
          rotulo="Responder como equipe"
          apoio="Diga que é a equipe falando. A mensagem fica no histórico que o agente lê depois."
          rows={3}
          value={texto}
          disabled={!janelaAberta}
          onChange={(evento) => {
            setTexto(evento.target.value);
          }}
          placeholder="Aqui é a Ana, da Marketize. Vi que a sua conexão caiu e já reconectei."
        />
        <div className="flex flex-wrap items-center gap-3">
          <Botao
            variante="primaria"
            carregando={trabalhando}
            disabled={!janelaAberta || texto.trim() === ''}
            onClick={() => void mandar()}
          >
            Mandar mensagem
          </Botao>
          <Selo tom={atendendo ? 'pendente' : 'aprovado'}>
            {atendendo ? 'Atendimento humano' : 'O agente está respondendo'}
          </Selo>
        </div>
      </div>

      <Card className="flex flex-col gap-3">
        <p className="text-corpo font-medium text-ink">
          {atendendo ? 'Devolver a conversa ao agente' : 'Assumir a conversa'}
        </p>
        <p className="max-w-[60ch] text-apoio text-muted">
          {atendendo
            ? 'O agente volta a responder este contato na próxima mensagem.'
            : 'O agente para de responder este contato até você devolver. Use quando a máquina estiver atrapalhando mais que ajudando.'}
        </p>
        {atendendo ? null : (
          <AreaDeTexto
            rotulo="Por quê"
            apoio="Fica na auditoria."
            required
            rows={2}
            value={motivo}
            onChange={(evento) => {
              setMotivo(evento.target.value);
            }}
            placeholder="O agente está sem crédito e respondendo com frases fixas."
          />
        )}
        <div>
          <Botao
            variante={atendendo ? 'secundaria' : 'perigo'}
            carregando={trabalhando}
            disabled={!atendendo && motivo.trim() === ''}
            onClick={() => void alternarAtendimento()}
          >
            {atendendo ? 'Devolver ao agente' : 'Assumir a conversa'}
          </Botao>
        </div>
      </Card>
    </div>
  );
}

const EXPLICACAO: Record<string, string> = {
  fora_da_janela: 'Passou das 24 horas desde a última mensagem dela. A Meta não entrega.',
  fora_do_ar: 'A Meta recusou o envio, ou falta chave no ambiente. Veja o log.',
  sem_sessao: 'Sua sessão expirou. Entre de novo.',
  recusada: 'O motor recusou a ação.',
};
