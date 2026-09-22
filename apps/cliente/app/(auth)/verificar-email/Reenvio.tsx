'use client';

import { useEffect, useState } from 'react';
import { Botao, Icone } from '@marketize/ui';
import { Aprovado } from '@marketize/ui/icones';

/** O §10 pede "reenvio com limite de frequência". Sessenta segundos é o que a tela promete. */
const ESPERA_EM_SEGUNDOS = 60;

/**
 * §10 — o botão que já existia, agora com o limite que o texto ao lado
 * prometia.
 *
 * A tela dizia "o reenvio libera a cada 60 segundos" e o botão não tinha
 * `onClick` nenhum: dava para clicar vinte vezes seguidas. Promessa escrita na
 * interface e não cumprida pelo controle é pior que não prometer — é a tela
 * ensinando a pessoa a não acreditar no que ela lê ali.
 *
 * **A contagem aparece no rótulo do botão**, e não só num texto ao lado. O
 * botão desabilitado precisa dizer por que está desabilitado e por quanto
 * tempo; sem isso, o §2 é violado — o estado estaria sendo comunicado só pela
 * cor mais clara.
 */
export function Reenvio() {
  const [restam, setRestam] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [jaEnviou, setJaEnviou] = useState(false);

  useEffect(() => {
    if (restam <= 0) return;
    const id = window.setTimeout(() => setRestam((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [restam]);

  const reenviar = () => {
    setEnviando(true);
    window.setTimeout(() => {
      setEnviando(false);
      setJaEnviou(true);
      setRestam(ESPERA_EM_SEGUNDOS);
    }, 500);
  };

  const travado = restam > 0;

  return (
    <div className="flex flex-col gap-3">
      <Botao
        variante="primaria"
        tamanho="lg"
        className="self-start"
        carregando={enviando}
        disabled={travado}
        onClick={reenviar}
      >
        {travado ? `Reenviar em ${String(restam)}s` : 'Reenviar o e-mail'}
      </Botao>

      {/*
        `aria-live` porque a confirmação aparece depois de uma ação e fora do
        foco: sem ela, quem usa leitor de tela clica em reenviar e não recebe
        nenhuma notícia de que funcionou.
      */}
      <p aria-live="polite" className="text-apoio text-muted">
        {jaEnviou ? (
          <span className="flex items-start gap-2">
            <Icone de={Aprovado} tamanho="inline" className="mt-0.5 shrink-0 text-aprovado" />
            <span>
              Mandamos de novo. Se não chegar, confira a caixa de spam — é para onde a maioria
              vai.
            </span>
          </span>
        ) : (
          'Não chegou em alguns minutos? Confira a caixa de spam. O reenvio libera a cada 60 segundos.'
        )}
      </p>
    </div>
  );
}
