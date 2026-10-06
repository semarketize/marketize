'use client';

import { useState } from 'react';
import { Alerta, Botao, Modal, useAvisos } from '@marketize/ui';

/**
 * Os dois caminhos de pagamento do fee.
 *
 * **Nenhum deles finge cobrar.** Aqui a falha honesta é obrigatória, e é a
 * única tela do app onde eu não troquei erro por confirmação local: dinheiro
 * é o caso em que "parece que funcionou" custa mais caro que "não funcionou".
 * Uma tela que dissesse "pagamento aprovado" sem provedor ligado faria a
 * pessoa esperar campanhas que nunca sobem — e, pior, faria quem testa achar
 * que a integração existe.
 *
 * O modal mostra o que **vai** acontecer, que é a parte revisável agora: a
 * espera do webhook, o que ela promete e quanto tempo demora. O invariante do
 * projeto é que campanha só vira `ativa` por webhook server-side; nenhum
 * caminho vindo do cliente muda esse estado, e esta tela não é exceção.
 */
export function MetodoDePagamento({ metodo }: { metodo: 'pix' | 'cartao' }) {
  const [aberto, setAberto] = useState(false);
  const [gerando, setGerando] = useState(false);
  const avisar = useAvisos();

  const rotulo = metodo === 'pix' ? 'Gerar código PIX' : 'Pagar com cartão';

  const abrir = () => {
    setGerando(true);
    window.setTimeout(() => {
      setGerando(false);
      setAberto(true);
    }, 500);
  };

  return (
    <>
      <Botao
        variante={metodo === 'pix' ? 'primaria' : 'secundaria'}
        carregando={gerando}
        onClick={abrir}
        aria-haspopup="dialog"
      >
        {rotulo}
      </Botao>

      {aberto ? (
        <Modal
          aberto
          titulo={metodo === 'pix' ? 'Pagar por PIX' : 'Pagar com cartão'}
          aoFechar={() => setAberto(false)}
          tamanho="sm"
          acoes={
            <>
              <Botao variante="fantasma" onClick={() => setAberto(false)}>
                Fechar
              </Botao>
              <Botao
                variante="secundaria"
                onClick={() => {
                  setAberto(false);
                  avisar({
                    tom: 'informacao',
                    mensagem: 'Nada foi cobrado',
                    detalhe: 'O provedor de pagamento ainda não está ligado nesta tela.',
                  });
                }}
              >
                Entendi
              </Botao>
            </>
          }
        >
          <div className="flex flex-col gap-5">
            <Alerta tom="atencao">
              O provedor de pagamento ainda não está ligado — nada foi cobrado e nenhuma cobrança
              aparecerá na sua fatura. Esta tela existe para revisar o fluxo.
            </Alerta>

            <div className="flex flex-col gap-2">
              <p className="text-corpo text-ink">Quando estiver ligado, aqui acontece:</p>
              <ul className="flex flex-col gap-2 text-corpo text-muted">
                {(metodo === 'pix'
                  ? [
                      'Aparece o código copia-e-cola e o QR, válidos por 30 minutos.',
                      'A confirmação chega em segundos, direto do banco.',
                    ]
                  : [
                      'Ainda não há cartão: o ADR-0018 deixou o enquadramento em aberto.',
                      'Quando houver, os dados não serão digitados numa tela nossa.',
                    ]
                ).map((passo) => (
                  <li key={passo} className="flex gap-2.5">
                    <span
                      aria-hidden
                      className="mt-[0.6em] size-1 shrink-0 rounded-full bg-line-strong"
                    />
                    <span>{passo}</span>
                  </li>
                ))}
                <li className="flex gap-2.5">
                  <span
                    aria-hidden
                    className="mt-[0.6em] size-1 shrink-0 rounded-full bg-line-strong"
                  />
                  <span>
                    As campanhas sobem sozinhas quando o pagamento é confirmado — nunca por um
                    clique daqui. É o que garante que nada vá ao ar sem a taxa de gestão paga.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
