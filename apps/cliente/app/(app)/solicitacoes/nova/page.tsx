import Link from 'next/link';
import { CabecalhoDePagina, Icone, elo } from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { Formulario } from './Formulario';

export const metadata = { title: 'Nova solicitação · Marketize' };

export default function NovaSolicitacao() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <Link
        href="/solicitacoes"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600"
      >
        <Icone de={Voltar} tamanho="acao" />
        Minhas solicitações
      </Link>

      <CabecalhoDePagina
        titulo="Nova solicitação"
        descricao="Peça uma mudança com suas palavras. Alguém lê, responde por escrito, e a resposta fica guardada junto do pedido."
      />

      <Formulario />

      <p className="border-t border-line pt-6 text-apoio text-muted">
        Algumas mudanças o agente resolve sozinho em minutos, dentro dos limites que você definiu —{' '}
        <Link href="/solicitacoes" className={elo}>
          as respondidas ficam no histórico
        </Link>
        .
      </p>
    </div>
  );
}
