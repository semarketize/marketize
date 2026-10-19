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
    <ErroDePagina titulo="Auditoria" erro={error} reset={reset}>
      Não consegui carregar o registro. A gravação continua acontecendo no banco — o que falhou é a
      leitura, e nada foi perdido.
    </ErroDePagina>
  );
}
