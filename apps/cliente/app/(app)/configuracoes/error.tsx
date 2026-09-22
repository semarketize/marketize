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
    <ErroDePagina titulo="Configurações" erro={error} reset={reset}>
      Não consegui carregar esta tela. Seu acesso continua valendo.
    </ErroDePagina>
  );
}
