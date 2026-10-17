import 'server-only';

import type { Excecao } from '@marketize/core/dominio';
import {
  atendimentosAbertos,
  contarExcecoesAbertas,
  fecharExcecao,
  filaDeExcecoes,
  type AtendimentoNaFila,
  type ItemDaFila,
  type Operador,
} from '@marketize/db';
import { banco } from './banco';
import { abrirSessao, sessaoBloqueada } from './sessao';

/**
 * A caixa de entrada da operação — a `/` do gestor.
 *
 * **Este é o primeiro módulo do painel que lê dado de cliente do banco.** Até
 * aqui os sete módulos de negócio liam `@marketize/fixtures`, e seis textos de
 * tela afirmavam que abrir uma conta gravava na auditoria sem nada ser
 * gravado. `filaDeExcecoes` grava — leitura e `audit_log` na mesma transação,
 * como `acesso-operador.ts` impõe desde a Fase 0.
 *
 * Quem decide *se* o operador pode agir é `@marketize/core/autonomia`; quem
 * executa é `@marketize/db`. Aqui só se busca a sessão e se traduz para a
 * tela.
 */

/**
 * A sessão como o banco a entende. `undefined` quando ela caiu — ou quando
 * quem a abriu perdeu o acesso desde então.
 *
 * **O bloqueio é conferido aqui, e não só no layout.** O layout roda ao
 * desenhar uma página; **server action não passa por ele**. Enquanto a
 * conferência vivia só lá, um operador desligado continuava podendo chamar
 * qualquer ação do painel direto pelo tempo de vida do selo — um dia —,
 * inclusive estornar taxa e anonimizar conta. Este é o único caminho pelo qual
 * toda ação e toda leitura do gestor resolvem quem está agindo, então é o
 * lugar onde a guarda não tem como ser esquecida pelo próximo chamador.
 *
 * O custo é uma consulta por chamada, e o `cache()` de `sessaoBloqueada` a
 * reduz a uma por requisição.
 */
export async function operadorDaSessao(): Promise<Operador | undefined> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return undefined;
  if (await sessaoBloqueada(sessao.userId)) return undefined;
  return { id: sessao.userId, papel: sessao.papel === 'admin' ? 'admin' : 'operador' };
}

/**
 * A fila, da mais antiga para a mais nova.
 *
 * Sem operador na sessão devolve vazio em vez de estourar: o portão do layout
 * já mandou quem não tem sessão para `/entrar`, e uma exceção aqui trocaria
 * esse redirecionamento por uma tela de erro.
 */
export async function excecoes(): Promise<Excecao[]> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];
  const itens = await filaDeExcecoes(banco(), operador);
  const agora = Date.now();
  return itens.map((item) => paraTela(item, agora));
}

/**
 * Só o número, para o contador do menu.
 *
 * O menu aparece em toda rota do painel, então esta é a consulta mais
 * frequente do gestor. Ela **não** audita: um número não nomeia conta nenhuma,
 * e registrar cada desenho de menu afogaria a trilha no ruído, deixando de
 * responder quem olhou o dado de quem.
 */
export async function quantasAbertas(): Promise<number> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return 0;
  return contarExcecoesAbertas(banco(), operador);
}

/** Fecha uma exceção. `false` quando outro operador fechou primeiro. */
export async function fechar({
  excecaoId,
  como,
  devolutiva,
}: {
  excecaoId: string;
  como: 'resolvida' | 'dispensada';
  devolutiva: string;
}): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  return fecharExcecao(banco(), operador, { excecaoId, como, devolutiva });
}

/**
 * A idade em horas, calculada aqui e não no banco.
 *
 * A tela mostra "há 5h" e o componente recebe número, não data: manter a conta
 * num lugar só impede que duas telas discordem sobre o que é "há um dia".
 */
function paraTela(item: ItemDaFila, agora: number): Excecao {
  return {
    id: item.id,
    tipo: item.tipo,
    severidade: item.severidade,
    resumo: item.resumo,
    detalhe: item.detalhe,
    contaId: item.accountId,
    contatoId: item.contatoId,
    vezes: item.vezes,
    abertaEm: item.abertaEm.toISOString(),
    idadeEmHoras: Math.max(0, Math.floor((agora - item.abertaEm.getTime()) / 3_600_000)),
  };
}

/**
 * As conversas que alguém da equipe assumiu e ainda não devolveu.
 *
 * **Fica na `/` porque esquecer de devolver é o modo de falha esperado.** O
 * agente está calado para aquele contato enquanto isto existe — ou seja, o
 * cliente está sem ninguém: nem a máquina, nem a pessoa que assumiu. Até aqui
 * só dava para ver entrando na conta daquele cliente, e quem não soubesse em
 * qual conta procurar não tinha como descobrir.
 */
export async function atendimentos(): Promise<AtendimentoNaFila[]> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];
  return atendimentosAbertos(banco(), operador);
}
