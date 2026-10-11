import 'server-only';

import { PLANO_DE_MIDIA, PLANO_ESTRATEGICO } from '@marketize/fixtures';
import type { PlanoDeMidia } from '@marketize/core/dominio';
import { decidirPlano, nomeDoNegocio, planoMaisRecente } from '@marketize/db';
import type { Sessao } from '@marketize/auth';
import { banco } from './banco';

/**
 * O plano estratégico como a tela o desenha — resumo e seções, assinados pelo
 * Estrategista.
 */
export type PlanoParaMostrar = {
  id: string;
  agente: 'Estrategista';
  /** Relativo, já formatado — "há 3 dias". */
  quando: string;
  resumo: string;
  secoes: { titulo: string; corpo: string }[];
};

/** O que a tela encontra, em cada estado do plano da conta. */
export type PlanoEstrategicoDaConta =
  | { estado: 'nenhum' | 'escrevendo' | 'falhou'; negocio: string }
  | { estado: 'pronto' | 'aprovado'; negocio: string; plano: PlanoParaMostrar };

/**
 * O plano mais recente do negócio da sessão (Fase 3).
 *
 * Lido como **cliente**: a RLS é quem garante que a sessão de um negócio não
 * lê o plano de outro (`packages/db/test/agente.test.ts`). Rejeitado conta
 * como "nenhum" — o próximo pedido na conversa escreve outro.
 */
export async function planoEstrategicoDaConta(sessao: Sessao): Promise<PlanoEstrategicoDaConta> {
  const acesso = { accountId: sessao.accountId, userId: sessao.userId };
  const [negocio, plano] = await Promise.all([
    nomeDoNegocio(banco(), acesso),
    planoMaisRecente(banco(), acesso),
  ]);
  const nome = negocio ?? 'seu negócio';

  if (plano === undefined || plano.estado === 'rejeitado') {
    return { estado: 'nenhum', negocio: nome };
  }
  if (plano.estado === 'escrevendo' || plano.estado === 'falhou') {
    return { estado: plano.estado, negocio: nome };
  }

  return {
    estado: plano.estado,
    negocio: nome,
    plano: {
      id: plano.id,
      agente: 'Estrategista',
      quando: haQuanto(plano.prontoEm ?? new Date()),
      resumo: plano.resumo ?? '',
      secoes: plano.secoes,
    },
  };
}

/**
 * O cliente aprova o plano (RF-21). O banco recusa o resto — plano de outro
 * negócio, ainda escrevendo, já decidido — e aí a função devolve `false`.
 */
export async function aprovarPlanoDaConta(sessao: Sessao, planoId: string): Promise<boolean> {
  return decidirPlano(
    banco(),
    { accountId: sessao.accountId, userId: sessao.userId },
    { planoId, decisao: 'aprovado' },
  );
}

/**
 * O plano de demonstração, para a pré-visualização de estados em
 * desenvolvimento (`?geracao=` em `/plano/estrategico`). Nunca em produção:
 * quem chama confere `geracaoForcada`, que só existe com o andaime ligado.
 */
export async function planoEstrategicoDeDemonstracao(): Promise<PlanoParaMostrar> {
  return { id: 'demonstracao', ...PLANO_ESTRATEGICO };
}

/** O que o Gestor de Mídia escreveu a partir do plano aprovado. Fase 4. */
export async function planoDeMidia(): Promise<PlanoDeMidia> {
  return PLANO_DE_MIDIA;
}

const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

/** "agora há pouco", "há 3 horas", "ontem", "há 5 dias". */
function haQuanto(quando: Date, agora: Date = new Date()): string {
  const minutos = Math.round((agora.getTime() - quando.getTime()) / 60_000);
  if (minutos < 2) return 'agora há pouco';
  if (minutos < 60) return relativo.format(-minutos, 'minute');
  const horas = Math.round(minutos / 60);
  if (horas < 24) return relativo.format(-horas, 'hour');
  return relativo.format(-Math.round(horas / 24), 'day');
}
