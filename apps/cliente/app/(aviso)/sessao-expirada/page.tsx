import { Suspense } from 'react';
import { RetornoAoLogin } from './RetornoAoLogin';

export const metadata = { title: 'Sessão expirada · Marketize' };

/**
 * §10 — sessão expirada, preservando a rota pretendida.
 *
 * `Suspense` porque a tela lê `useSearchParams` para saber para onde a pessoa
 * estava indo: sem a fronteira, o Next tiraria a rota do estático.
 */
export default function SessaoExpirada() {
  return (
    <Suspense fallback={null}>
      <RetornoAoLogin />
    </Suspense>
  );
}
