'use client';

import { useEffect, useState } from 'react';
import { Icone, cn } from '@marketize/ui';
import { Atencao } from '@marketize/ui/icones';

/**
 * §10 — offline.
 *
 * **Faixa e não tela inteira.** Perder a rede não invalida o que está na tela:
 * os números continuam legíveis e o texto que a pessoa estava escrevendo
 * continua ali. Trocar tudo por uma tela de erro destruiria exatamente o que
 * o §10 manda preservar — o rascunho local do que estava sendo escrito.
 *
 * Preservar o rascunho, aqui, é **não desmontar nada**: o texto vive no estado
 * do React, e ele sobrevive enquanto a árvore continuar montada. Foi por isso
 * que este aviso nasceu como faixa.
 *
 * **Não diz "verifique sua conexão".** A pessoa sabe que a internet caiu; o
 * que ela não sabe é se perdeu o que escreveu. A frase responde isso.
 *
 * `navigator.onLine` mente para menos — diz "online" com Wi-Fi conectado e
 * sem saída para a internet. Serve para o caso que importa: o aparelho que
 * perdeu a rede por completo, que é a queda comum no celular.
 */
export function AvisoDeOffline() {
  // Começa `true` sempre, e não em `navigator.onLine`: o servidor não tem
  // `navigator`, e supor offline na primeira renderização faria a faixa
  // piscar em toda carga de página antes da hidratação corrigir.
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const ajustar = () => setOnline(navigator.onLine);
    ajustar();

    window.addEventListener('online', ajustar);
    window.addEventListener('offline', ajustar);
    return () => {
      window.removeEventListener('online', ajustar);
      window.removeEventListener('offline', ajustar);
    };
  }, []);

  if (online) return null;

  return (
    <div
      // `status` e não `alert`: perder a rede é mudança de estado, não algo
      // que exige decisão imediata. `alert` interromperia a leitura do que a
      // pessoa estiver ouvindo no momento.
      role="status"
      className={cn(
        'sticky top-0 z-50 flex flex-wrap items-center gap-2.5 border-b border-pendente/30',
        'bg-pendente/10 px-4 py-2.5 text-apoio text-ink',
      )}
    >
      {/* Ícone acompanha o texto; quem carrega o significado é a frase (§1.9). */}
      <Icone de={Atencao} tamanho="acao" className="shrink-0 text-pendente" />
      <span>
        Você está sem internet. O que já está na tela continua aqui, e o que você escrever não se
        perde — só não é enviado até a conexão voltar.
      </span>
    </div>
  );
}
