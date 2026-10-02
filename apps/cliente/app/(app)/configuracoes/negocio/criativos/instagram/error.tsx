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
    <ErroDePagina titulo="Posts do Instagram" erro={error} reset={reset}>
      Não consegui buscar seus posts. A conexão com o Instagram pode ter expirado — nada foi
      alterado no seu perfil.
    </ErroDePagina>
  );
}
