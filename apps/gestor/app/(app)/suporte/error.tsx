'use client';

import { ErroDePagina } from '@/app/_pagina/ErroDePagina';

export default function Erro({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErroDePagina titulo="Suporte" erro={error} reset={reset}>
      Não consegui carregar as conversas. O agente continua respondendo no WhatsApp normalmente — só
      esta tela falhou. Tente de novo; se persistir, a conversa de cada cliente também está na
      página da conta.
    </ErroDePagina>
  );
}
