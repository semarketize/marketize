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
    <ErroDePagina titulo="Conta de anúncios" erro={error} reset={reset}>
      Não consegui verificar a conexão. Ela não foi desfeita — isto afeta só a leitura desta tela.
    </ErroDePagina>
  );
}
