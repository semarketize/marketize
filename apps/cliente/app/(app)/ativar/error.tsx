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
    <ErroDePagina titulo="Ativar" erro={error} reset={reset}>
      Não consegui verificar o que falta. Nada do que você já fez foi desfeito.
    </ErroDePagina>
  );
}
