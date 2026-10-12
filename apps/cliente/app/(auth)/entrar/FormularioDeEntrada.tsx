'use client';

import { useActionState, useState } from 'react';
import { Alerta, Botao, Campo, Icone } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';
import { entrarComCodigo, pedirCodigo, type EstadoDoCodigo, type EstadoDoPedido } from './acoes';

const INICIAL: EstadoDoPedido = { estado: 'parado' };
const SEM_ERRO: EstadoDoCodigo = {};

/**
 * Dois passos: o telefone, e o código que chega no WhatsApp (ADR-0015).
 *
 * Sem senha (ADR-0014 §4). Senha nesse público produz senha repetida, senha
 * fraca e recuperação por e-mail — que é um código com passos a mais,
 * justamente no pior momento, quando a pessoa está travada.
 *
 * O código existe para quem está no computador com o WhatsApp no celular:
 * tocar num link no celular abre o portal no celular, não no navegador onde a
 * pessoa estava. O caminho comum nem passa por aqui — o agente manda o link
 * na conversa.
 */
export function FormularioDeEntrada() {
  const [pedido, pedir, pedindo] = useActionState(pedirCodigo, INICIAL);

  if (pedido.estado === 'enviado') {
    return <PassoDoCodigo telefone={pedido.telefone} pedirDeNovo={pedir} pedindo={pedindo} />;
  }

  return (
    <form action={pedir} className="flex flex-col gap-4">
      <Campo
        rotulo="Seu telefone"
        name="telefone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="(31) 99999-8888"
        apoio="É o mesmo número da sua conversa com o agente. Mando o código por lá."
        required
        autoFocus
      />

      <div className="mt-2">
        <Botao type="submit" variante="primaria" tamanho="lg" carregando={pedindo}>
          Mandar o código
          <Icone de={Seguir} tamanho="acao" />
        </Botao>
      </div>
    </form>
  );
}

function PassoDoCodigo({
  telefone,
  pedirDeNovo,
  pedindo,
}: {
  telefone: string;
  pedirDeNovo: (dados: FormData) => void;
  pedindo: boolean;
}) {
  const [estado, entrar, entrando] = useActionState(entrarComCodigo, SEM_ERRO);
  const [codigo, setCodigo] = useState('');

  return (
    <div className="flex flex-col gap-5">
      {/*
        "Se houver uma conta": a frase é a mesma para quem tem e para quem não
        tem. Dizer "enviamos" só para quem tem conta é o conferidor de clientes
        que a tela inteira existe para não ser.
      */}
      <Alerta tom="informacao">
        <span>
          Se houver uma conta com esse número,{' '}
          <strong className="font-medium">o código já está no seu WhatsApp</strong>. Ele vale por 15
          minutos.
        </span>
      </Alerta>

      <form action={entrar} className="flex flex-col gap-4">
        <Campo
          rotulo="Código de 6 números"
          name="codigo"
          value={codigo}
          // Aceita colar "123 456" ou "123-456": fica só com os números.
          onChange={(evento) => setCodigo(evento.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          className="tabular-nums tracking-widest"
          erro={estado.erro}
          required
          autoFocus
        />

        <div className="mt-2">
          <Botao
            type="submit"
            variante="primaria"
            tamanho="lg"
            carregando={entrando}
            disabled={codigo.length !== 6}
          >
            Entrar
            <Icone de={Seguir} tamanho="acao" />
          </Botao>
        </div>
      </form>

      <form action={pedirDeNovo} className="text-apoio text-muted">
        <input type="hidden" name="telefone" value={telefone} />
        Não chegou?{' '}
        <button
          type="submit"
          disabled={pedindo}
          className="font-medium text-signal-600 foco-visivel disabled:text-muted"
        >
          Mandar outro código
        </button>
        . Procure pela conversa com a Marketize no WhatsApp.
      </form>
    </div>
  );
}
