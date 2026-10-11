'use server';

import { redirect } from 'next/navigation';
import { abrirSessao } from '../../../_dados/sessao';
import { aprovarPlanoDaConta } from '../../../_dados/planos';

/**
 * Aprovar o plano (RF-21).
 *
 * O id vem do formulário, e por isso não é confiável: quem decide se a sessão
 * pode aprovar aquele plano é o banco, rodando como cliente. Se ele recusar —
 * plano de outro negócio, ainda escrevendo, já decidido —, a tela recarrega e
 * mostra o estado verdadeiro.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function aprovarPlano(dados: FormData): Promise<void> {
  const sessao = await abrirSessao();
  if (sessao === undefined) redirect('/entrar');

  // O plano de demonstração (`?geracao=pronto`, só em desenvolvimento) não tem
  // id de banco; sem esta conferência, aprovar a demonstração virava erro de
  // uuid inválido em vez de só recarregar a tela.
  const planoId = String(dados.get('plano') ?? '');
  if (UUID.test(planoId)) await aprovarPlanoDaConta(sessao, planoId);

  redirect('/plano/estrategico');
}
