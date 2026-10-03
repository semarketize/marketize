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
    <ErroDePagina titulo="Seu cadastro" erro={error} reset={reset}>
      Não consegui abrir o cadastro agora. Seu link continua valendo — tente de novo em um minuto.
    </ErroDePagina>
  );
}
