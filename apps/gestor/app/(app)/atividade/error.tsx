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
    <ErroDePagina titulo="Atividade dos agentes" erro={error} reset={reset}>
      Não consegui carregar o histórico. Os agentes continuam operando sob a política vigente — use
      o KillSwitch da moldura se precisar interromper.
    </ErroDePagina>
  );
}
