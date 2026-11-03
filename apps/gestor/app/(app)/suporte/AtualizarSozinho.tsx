'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { novidadeNoSuporte } from './acoes';

/** Quanto a tela espera entre uma pergunta e outra. Uma conversa de gente não anda mais rápido que isso. */
const INTERVALO_EM_MS = 8_000;

/**
 * Mantém a aba viva, como o WhatsApp Web: mensagem nova aparece sem recarregar.
 *
 * **Pergunta só o carimbo, e relê só quando ele muda.** Reler a lista e a
 * conversa a cada poucos segundos gravaria uma linha de auditoria a cada vez
 * — a leitura de conversa é dado de cliente e audita. O carimbo não nomeia
 * ninguém e não audita; a releitura acontece quando de fato há o que ler.
 *
 * Aba escondida não pergunta: ninguém está olhando, e a volta para a aba
 * pergunta na hora.
 *
 * O `router.refresh()` preserva o estado dos componentes de cliente — o texto
 * que o operador está escrevendo não some quando chega mensagem.
 */
export function AtualizarSozinho({ carimbo }: { carimbo: string }) {
  const router = useRouter();
  const ultimo = useRef(carimbo);

  useEffect(() => {
    ultimo.current = carimbo;
  }, [carimbo]);

  useEffect(() => {
    let vivo = true;

    async function conferir() {
      if (document.visibilityState !== 'visible') return;
      try {
        const agora = await novidadeNoSuporte();
        if (vivo && agora !== '' && agora !== ultimo.current) {
          ultimo.current = agora;
          router.refresh();
        }
      } catch {
        // Rede caiu ou o servidor reiniciou no deploy: a próxima volta tenta de
        // novo. Avisar a cada oito segundos seria barulho sobre algo que se
        // resolve sozinho.
      }
    }

    const intervalo = window.setInterval(() => void conferir(), INTERVALO_EM_MS);
    const aoVoltar = () => void conferir();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      vivo = false;
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [router]);

  return null;
}
