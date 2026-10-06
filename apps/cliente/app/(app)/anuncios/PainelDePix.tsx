'use client';

import { useEffect, useRef, useState } from 'react';
import { Alerta, Botao, Esqueleto, Icone, useAvisos } from '@marketize/ui';
import { Copiar, Aprovado, Pendente } from '@marketize/ui/icones';
import { conferirPagamento } from './acoes';
import type { EstadoDoPagamento } from '../../_dados/pagamento';

/**
 * O PIX dentro do modal — ADR-0018.
 *
 * **A pessoa não sai daqui para pagar.** Era a restrição do Marco, e ela é
 * acertada: mandar quem acabou de decidir para outra página é o lugar clássico
 * de se perder gente. O QR vem do `encodedImage` em base64, então renderiza
 * sem segunda ida à rede.
 *
 * **O modal pergunta, o webhook decide.** Esta consulta só lê. Fechar o modal
 * não perde o pagamento: o webhook confirma de qualquer jeito e o agente avisa
 * na conversa. É por isso que a frase "pode fechar" está na tela — sem ela, a
 * pessoa fica presa olhando um relógio.
 */

/** De três em três segundos. PIX confirma em segundos; mais lento parece travado. */
const INTERVALO_EM_MS = 3000;

export function PainelDePix({
  referencia,
  valor,
  pix,
  venceEm,
  andaime,
  aoPagar,
}: {
  referencia: string;
  /** Em centavos inteiros. */
  valor: number;
  pix: { payload: string; imagemBase64: string; expiraEm: string };
  venceEm: string;
  /** Quando nada está sendo cobrado de verdade. A tela diz isso em voz alta. */
  andaime: boolean;
  aoPagar: (negocio: string) => void;
}) {
  const [estado, setEstado] = useState<EstadoDoPagamento['situacao']>('aberta');
  const avisar = useAvisos();
  const jaAvisou = useRef(false);

  useEffect(() => {
    let vivo = true;
    let timer: number | undefined;

    const perguntar = async () => {
      const resposta = await conferirPagamento(referencia);
      if (!vivo) return;

      setEstado(resposta.situacao);

      if (resposta.situacao === 'paga') {
        if (!jaAvisou.current) {
          jaAvisou.current = true;
          aoPagar(resposta.negocio);
        }
        return; // Para de perguntar. O desfecho chegou.
      }

      if (resposta.situacao === 'vencida' || resposta.situacao === 'indisponivel') return;

      timer = window.setTimeout(() => void perguntar(), INTERVALO_EM_MS);
    };

    timer = window.setTimeout(() => void perguntar(), INTERVALO_EM_MS);

    return () => {
      vivo = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [referencia, aoPagar]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(pix.payload);
      avisar({ tom: 'sucesso', mensagem: 'Código copiado' });
    } catch {
      // `clipboard` falha sem HTTPS e sem gesto do usuário em alguns
      // navegadores. Dizer isso é melhor que um botão que não faz nada.
      avisar({
        tom: 'atencao',
        mensagem: 'Não consegui copiar',
        detalhe: 'Selecione o código e copie manualmente.',
      });
    }
  };

  if (estado === 'vencida' || estado === 'indisponivel') {
    return (
      <div className="flex flex-col gap-5">
        <Alerta tom="atencao">
          <strong className="font-medium">O código expirou.</strong> Um PIX vale 30 minutos. Nada
          foi cobrado — peça um novo ao agente e ele gera na hora.
        </Alerta>
      </div>
    );
  }

  if (estado === 'cancelada') {
    return (
      <Alerta tom="atencao">
        <strong className="font-medium">A cobrança foi cancelada.</strong> Nada foi cobrado. Fale
        com o agente para entender o que aconteceu.
      </Alerta>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {andaime ? (
        <Alerta tom="atencao">
          <strong className="font-medium">Nada está sendo cobrado.</strong> O provedor de pagamento
          ainda não está ligado: este código não é um PIX válido e nenhuma cobrança aparecerá na sua
          fatura. Esta tela existe para revisar o fluxo.
        </Alerta>
      ) : null}

      <div className="flex flex-col items-center gap-4 rounded-campo border border-line bg-paper p-5">
        <p className="text-titulo-de-card font-semibold text-ink tabular-nums">{emReais(valor)}</p>

        {/*
          A miniatura reserva o espaço antes de a imagem chegar, e a superfície
          de espera não recebe texto — invariante de interface do projeto.
        */}
        <div className="relative size-[200px] shrink-0 overflow-hidden rounded-campo bg-mist">
          <Esqueleto className="absolute inset-0 size-full" />
          {/*
            `<img>` e não `next/image`: o QR chega como `data:` em base64 do
            provedor, e não há host remoto para o otimizador do Next buscar.
            Passar um data URI por ele seria trabalho para devolver o mesmo byte.
          */}
          <img
            src={`data:image/png;base64,${pix.imagemBase64}`}
            alt="QR Code do PIX"
            width={200}
            height={200}
            className="relative size-full object-contain"
            /*
              Sem suavização. O provedor entrega o QR pequeno — às vezes menos
              de 200px —, e ampliar com interpolação borra a borda dos módulos.
              Um QR borrado é um QR que a câmera não lê, e o sintoma aparece no
              aparelho de outra pessoa, não aqui.
            */
            style={{ imageRendering: 'pixelated' }}
          />
        </div>

        <p className="text-apoio text-muted">
          Abra o app do banco e aponte a câmera para o código.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-corpo font-medium text-ink">Ou use o código copia-e-cola</p>
        <div className="flex flex-col gap-2 amplo:flex-row amplo:items-start">
          <p className="min-w-0 flex-1 break-all rounded-campo bg-mist p-3 text-micro text-muted">
            {pix.payload}
          </p>
          <Botao variante="secundaria" onClick={() => void copiar()} className="shrink-0">
            <Icone de={Copiar} tamanho="acao" />
            Copiar código
          </Botao>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-campo bg-mist p-4">
        <Icone de={Pendente} tamanho="acao" className="mt-0.5 shrink-0 text-muted" />
        <div>
          <p className="text-corpo text-ink">Esperando a confirmação do banco.</p>
          <p className="mt-1 text-apoio text-muted">
            Costuma levar segundos. <strong className="font-medium">Pode fechar esta janela</strong>{' '}
            — assim que cair, eu te aviso no WhatsApp. O código vale até {hora(venceEm)}.
          </p>
        </div>
      </div>
    </div>
  );
}

/** O desfecho, depois que o webhook confirmou. */
export function PagamentoConfirmado({ negocio, href }: { negocio: string; href?: string }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3 rounded-campo border border-line bg-paper p-4">
        <Icone de={Aprovado} tamanho="acao" className="mt-0.5 shrink-0 text-aprovado" />
        <div>
          {/*
            Nomeia o negócio: o invariante manda nomeá-lo em toda ação com
            dinheiro, e um usuário pode ter vários.
          */}
          <p className="text-corpo font-medium text-ink">Pagamento confirmado para {negocio}</p>
          <p className="mt-1 text-apoio text-muted">
            A taxa de gestão está paga. Agora é o agente que sobe a campanha — ele já tem o seu
            pedido e não vai cobrar de novo.
          </p>
        </div>
      </div>

      {href === undefined ? (
        <Alerta tom="informacao">
          Abra a conversa com o agente no WhatsApp para acompanhar. Ele avisa por lá quando a
          campanha estiver no ar.
        </Alerta>
      ) : (
        <p className="text-apoio text-muted">
          {/*
            "na conversa", e não "aqui": quem lê isto está no portal, e o aviso
            chega no WhatsApp. Um "aqui" que aponta para outro lugar é a frase
            mandando a pessoa esperar na janela errada.
          */}
          Você não precisa fazer mais nada — o agente avisa na conversa do WhatsApp quando a
          campanha estiver no ar.
        </p>
      )}
    </div>
  );
}

const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
