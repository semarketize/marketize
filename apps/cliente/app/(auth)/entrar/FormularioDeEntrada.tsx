'use client';

import { useActionState } from 'react';
import { Alerta, Botao, Campo, Icone } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';
import { pedirLink, type EstadoDoPedido } from './acoes';

const INICIAL: EstadoDoPedido = { estado: 'parado' };

/**
 * Um campo: o telefone.
 *
 * Sem senha (ADR-0014 §4). Senha nesse público produz senha repetida, senha
 * fraca e recuperação por e-mail — que é um link mágico com passos a mais,
 * justamente no pior momento, quando a pessoa está travada. O link pelo
 * WhatsApp é o mesmo mecanismo, num canal mais confiável.
 *
 * O caminho comum nem passa por aqui: o agente manda o link na conversa. Esta
 * tela existe para quem abre o site direto.
 */
export function FormularioDeEntrada() {
  const [estado, agir, enviando] = useActionState(pedirLink, INICIAL);

  if (estado.estado === 'enviado') {
    return (
      <div className="flex flex-col gap-4">
        <Alerta tom="informacao">
          <span>
            Se houver uma conta com esse número,{' '}
            <strong className="font-medium">o link já está no seu WhatsApp</strong>. Ele vale por 15
            minutos e funciona uma vez só.
          </span>
        </Alerta>

        {/*
          Dito antes de a pessoa clicar, não depois. A entrada pelo portal
          depende do port de auth (T0.11); prometer "você volta para onde
          parou" e entregar uma tela de aviso seria o tipo de surpresa que faz
          alguém desconfiar do resto do produto.
        */}
        <p className="max-w-[46ch] text-apoio text-muted">
          A entrada pelo portal ainda está sendo ligada. Hoje o caminho que funciona é a conversa —
          é por lá que o agente resolve tudo.
        </p>
      </div>
    );
  }

  return (
    <form action={agir} className="flex flex-col gap-4">
      <Campo
        rotulo="Seu telefone"
        name="telefone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="(31) 99999-8888"
        apoio="É o mesmo número da sua conversa com o agente. Mando o link por lá."
        required
        autoFocus
      />

      <div className="mt-2">
        <Botao type="submit" variante="primaria" tamanho="lg" carregando={enviando}>
          Mandar o link
          <Icone de={Seguir} tamanho="acao" />
        </Botao>
      </div>
    </form>
  );
}
