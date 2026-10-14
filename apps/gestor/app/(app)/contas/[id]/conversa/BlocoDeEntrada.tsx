'use client';

import { useState } from 'react';
import { Alerta, AreaDeTexto, Botao, Card, Selo, useAvisos } from '@marketize/ui';
import { destravarEntradaDaConta } from './acoes';

/**
 * Por que a pessoa não consegue entrar — e o botão que destrava.
 *
 * **O operador destrava o caminho; ele não entrega a chave.** Zerar as
 * tentativas faria das cinco do ADR-0015 §3 um limite de brinquedo: bastaria
 * pedir ao operador para reabrir. O botão queima os pedidos vivos, e a pessoa
 * pede um código novo — que chega no WhatsApp dela, que é a prova de
 * identidade. É por isso que o rótulo diz "destravar" e não "liberar entrada".
 */
export function BlocoDeEntrada({
  accountId,
  nomeDaConta,
  pedido,
}: {
  accountId: string;
  nomeDaConta: string;
  pedido?:
    | {
        finalidade: string;
        criadoEm: string;
        expiraEm: string;
        usado: boolean;
        tentativas: number;
        esgotado: boolean;
      }
    | undefined;
}) {
  const [motivo, setMotivo] = useState('');
  const [trabalhando, setTrabalhando] = useState(false);
  const avisar = useAvisos();

  const vencido = pedido !== undefined && new Date(pedido.expiraEm).getTime() < Date.now();
  const travado = pedido !== undefined && pedido.esgotado && !pedido.usado;

  async function destravar() {
    if (motivo.trim() === '' || trabalhando) return;
    setTrabalhando(true);
    try {
      const resultado = await destravarEntradaDaConta({ accountId, motivo });
      if (resultado.tipo === 'destravado') {
        setMotivo('');
        avisar({
          tom: 'sucesso',
          mensagem: resultado.queimados > 0 ? 'Destravado' : 'Não havia nada travado',
          detalhe:
            resultado.queimados > 0
              ? `Peça a ${nomeDaConta} para digitar o número de novo em /entrar — vai chegar um código novo.`
              : 'Nenhum pedido vivo para queimar. A pessoa já pode pedir um código.',
        });
        return;
      }
      avisar({ tom: 'atencao', mensagem: 'Não deu', detalhe: resultado.porque });
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      {pedido === undefined ? (
        <p className="text-corpo text-ink">
          Nenhum pedido de entrada recente. Se {nomeDaConta} não consegue entrar, peça para digitar
          o número em <span className="font-medium">/entrar</span> e acompanhe aqui.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Selo tom={travado ? 'rejeitado' : pedido.usado ? 'aprovado' : 'pendente'}>
              {travado ? 'Travado' : pedido.usado ? 'Usado' : vencido ? 'Vencido' : 'Esperando'}
            </Selo>
            <span className="text-apoio text-muted tabular-nums">
              {/*
                Tentativas em número e não em barra de progresso: cinco é um
                número que se lê de relance, e "4 de 5" diz mais do que uma
                barra quase cheia.
              */}
              {pedido.tentativas} de 5 tentativas · pedido {rotuloDaFinalidade(pedido.finalidade)}
            </span>
          </div>

          {travado ? (
            <Alerta tom="atencao">
              <strong>Esgotou as cinco tentativas.</strong> A linha morreu — nem o código certo
              entra mais. É o caso de destravar.
            </Alerta>
          ) : null}
        </div>
      )}

      <AreaDeTexto
        rotulo="Por que você está destravando"
        apoio="Fica na auditoria, com a sua identificação."
        required
        rows={2}
        value={motivo}
        onChange={(evento) => {
          setMotivo(evento.target.value);
        }}
        placeholder="Ligou dizendo que errou o código cinco vezes e não recebe mais."
      />

      <div>
        <Botao
          variante="primaria"
          carregando={trabalhando}
          disabled={motivo.trim() === ''}
          onClick={() => void destravar()}
        >
          Destravar a entrada
        </Botao>
      </div>
    </Card>
  );
}

function rotuloDaFinalidade(finalidade: string): string {
  if (finalidade === 'entrar') return 'de entrada';
  if (finalidade === 'cadastro') return 'de cadastro';
  return `(${finalidade})`;
}
