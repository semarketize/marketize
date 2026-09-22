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
    <ErroDePagina titulo="Início" erro={error} reset={reset}>
      Não consegui montar seu painel. O que está no ar continua rodando — isto afeta só esta tela.
    </ErroDePagina>
  );
}
