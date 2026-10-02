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
    <ErroDePagina titulo="Cursos" erro={error} reset={reset}>
      Não consegui carregar o catálogo. Nenhum curso foi alterado — o que está publicado continua
      publicado no painel do cliente.
    </ErroDePagina>
  );
}
