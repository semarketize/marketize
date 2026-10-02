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
    <ErroDePagina titulo="Gerenciador de anúncios" erro={error} reset={reset}>
      Não consegui buscar os números na plataforma de anúncios. As campanhas continuam rodando — só
      o relatório desta tela está atrasado.
    </ErroDePagina>
  );
}
