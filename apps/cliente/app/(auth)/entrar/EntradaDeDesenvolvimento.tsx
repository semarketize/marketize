'use client';

import { useTransition } from 'react';
import { Botao } from '@marketize/ui';
import { entrarSemLink } from './acoes';

/**
 * O atalho de quem está construindo o produto, e ele parece o que é.
 *
 * Tracejado, em `mist`, com o aviso escrito: mesma linguagem da
 * `BarraDeDesenvolvimento` que aparece no topo de toda tela. Andaime que se
 * disfarça de produto é o que acaba indo para produção sem ninguém notar — e
 * aqui o andaime **cria uma sessão**, então parecer andaime é parte da
 * segurança, não enfeite.
 *
 * A tela só renderiza isto fora de produção, e a ação recusa de novo do lado
 * do servidor. Esconder um botão não fecha um endpoint.
 *
 * **O componente continua no bundle de produção, e isso é o esperado.** O Next
 * não remove import estático por condição de runtime — medido: o texto deste
 * botão aparece em `.next/static` depois de `next build`. O que não acontece é
 * ele renderizar, porque a tela avalia `entradaDeDesenvolvimentoLiberada()` no
 * servidor. A superfície que sobra é a server action, e ela é fechada pelas
 * trancas do próprio módulo — não por este arquivo.
 */
export function EntradaDeDesenvolvimento() {
  const [enviando, iniciar] = useTransition();

  return (
    <div className="mt-8 rounded-container border border-dashed border-line-strong bg-mist p-5">
      <p className="text-apoio font-medium text-ink">Só em desenvolvimento</p>
      <p className="mt-1 max-w-[46ch] text-apoio text-muted">
        Entra direto como o cliente semeado, sem link. Em produção este botão não aparece, e a ação
        por trás dele recusa.
      </p>

      <div className="mt-4">
        <Botao
          variante="secundaria"
          carregando={enviando}
          onClick={() => {
            iniciar(() => {
              void entrarSemLink();
            });
          }}
        >
          Entrar como Marcos Souza
        </Botao>
      </div>
    </div>
  );
}
