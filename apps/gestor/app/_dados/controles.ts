import 'server-only';

import { controlesGlobaisAtuais, definirPausaGlobal, type ControlesGlobais } from '@marketize/db';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * O interruptor geral de escrita em Ads.
 *
 * **Era `useState` no `Menu.tsx`.** O botão mostrava "Interrompida" até a
 * primeira recarga da página e não escrevia em lugar nenhum — enquanto a pausa
 * de verdade era `ESCRITA_EM_ADS=desligada`, lida no boot do worker, que só
 * muda com variável trocada na Hostinger e processo reiniciado. Isso é um
 * deploy, não um controle de emergência.
 */

export async function interruptorGeral(): Promise<ControlesGlobais> {
  return controlesGlobaisAtuais(banco());
}

export async function alternarInterruptor({
  pausada,
  motivo,
}: {
  pausada: boolean;
  motivo: string;
}): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  await definirPausaGlobal(banco(), operador, { pausada, motivo });
  return true;
}
