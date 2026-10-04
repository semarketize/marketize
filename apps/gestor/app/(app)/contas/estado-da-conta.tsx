import { Selo } from '@marketize/ui';
import type { EstadoDaConta } from '@marketize/core/dominio';

/**
 * O estado de uma conta em palavra e em selo.
 *
 * **Extraído da lista para ser compartilhado.** A casca do contexto de conta
 * também precisa mostrar o estado — uma conta que ainda não pagou muda o que
 * faz sentido fazer nas sete telas de dentro dela —, e um segundo mapa de
 * rótulos escrito à mão é como duas telas passam a chamar o mesmo estado por
 * nomes diferentes.
 *
 * Os rótulos são frases, não identificadores: `aguardando_pagamento_fee` é o
 * que o banco guarda, "Aguardando pagamento da taxa" é o que alguém lê.
 */
export const ROTULO_DO_ESTADO: Record<EstadoDaConta, string> = {
  cadastrada: 'Cadastrada',
  verificada: 'E-mail verificado',
  contexto_parcial: 'Contexto incompleto',
  contexto_completo: 'Contexto completo',
  plano_estrategico_pronto: 'Plano estratégico pronto',
  plano_midia_pronto: 'Plano de mídia pronto',
  ativando: 'Ativando',
  aguardando_pagamento_fee: 'Aguardando pagamento da taxa',
  ativa: 'Ativa',
};

export function SeloDaConta({ estado }: { estado: EstadoDaConta }) {
  if (estado === 'ativa') return <Selo tom="aprovado">{ROTULO_DO_ESTADO[estado]}</Selo>;
  if (estado === 'aguardando_pagamento_fee' || estado === 'ativando')
    return <Selo tom="pendente">{ROTULO_DO_ESTADO[estado]}</Selo>;
  return <Selo tom="neutro">{ROTULO_DO_ESTADO[estado]}</Selo>;
}
