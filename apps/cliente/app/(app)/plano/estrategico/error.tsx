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
    <ErroDePagina titulo="Plano estratégico" erro={error} reset={reset}>
      Não consegui carregar o plano. Ele continua guardado do jeito que estava — nada foi aprovado
      nem descartado.
    </ErroDePagina>
  );
}
