import type { ReactNode } from 'react';

/**
 * A casca do onboarding — **sem moldura, de propósito**.
 *
 * Quem está respondendo o quiz não tem para onde navegar: não há campanha, não
 * há plano, não há relatório. Uma sidebar ali ofereceria seis caminhos que
 * terminam em tela vazia, e cada um deles é uma chance de abandonar antes de
 * terminar — num fluxo cujo objetivo é exatamente não ser abandonado.
 *
 * É o mesmo raciocínio do grupo `(auth)`, e o oposto do `(app)`: ali a moldura
 * é o produto; aqui ela é distração.
 *
 * **Também sem `ProvedorDeAvisos` nem `ProvedorDeAjuda`.** Não há desfecho a
 * confirmar por toast — o desfecho é a próxima tela — e a pessoa ainda não tem
 * conta para a equipe atender. O botão flutuante de ajuda prometeria um
 * suporte que não existe até o cadastro terminar.
 */
export default function LayoutDoOnboarding({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-paper">{children}</div>;
}
