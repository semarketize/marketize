import type { Metadata } from 'next';
import { Quiz } from './Quiz';

export const metadata: Metadata = {
  title: 'Bem-vindo · Marketize',
  description: 'Oito perguntas sobre o seu negócio. Leva uns três minutos.',
};

/**
 * `/bem-vindo` — a primeira tela depois do cadastro.
 *
 * Fora do grupo `(app)` de propósito (ver o layout do grupo): quem responde
 * ainda não tem campanha, plano nem relatório, e uma sidebar ofereceria seis
 * caminhos que terminam em tela vazia.
 *
 * Quando a autenticação existir, é para cá que o cadastro leva, e `/comecar`
 * passa a ser só o lugar de corrigir o que foi respondido aqui.
 */
export default function BemVindo() {
  return <Quiz />;
}
