import 'server-only';

import type { ExcecaoNoHistorico } from '@marketize/core/dominio';
import {
  contarExcecoesAbertas,
  historicoDeExcecoes,
  type ExcecaoNoHistorico as ExcecaoNoBanco,
} from '@marketize/db';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * O histórico de uma conta: tudo que chegou à equipe sobre ela, aberto e
 * fechado, com a devolutiva ao lado.
 *
 * **Era fixture, e era uma `Solicitacao`.** Nem uma coisa nem outra se
 * sustenta: a `Solicitacao` nasceu como o pedido que o cliente escreve, e o
 * que chega à equipe desde o ADR-0010 §7 é **exceção** — o que sobra depois de
 * os níveis 1 e 2 fazerem o trabalho. A maioria não tem autor humano nenhum
 * (campanha que não subiu, token vencido), e forçá-la no formato de pedido
 * faria a tela chamar "aprovada" uma falha de plataforma que alguém resolveu.
 *
 * `excecoes.ts` é a caixa de entrada — só as abertas, de toda a carteira.
 * Aqui é o oposto em ambos os eixos: uma conta só, abertas e fechadas.
 */

/** Tudo que já aconteceu com esta conta, da mais recente para a mais antiga. */
export async function solicitacoesDaConta(contaId: string): Promise<ExcecaoNoHistorico[]> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];

  const itens = await historicoDeExcecoes(banco(), operador, { accountId: contaId });
  const agora = Date.now();
  return itens.map((item) => paraTela(item, agora));
}

/**
 * Quantas estão abertas nesta conta, para o número da visão geral.
 *
 * Separado da lista pelo mesmo motivo de `quantasAbertas`: **não audita**. Um
 * número não nomeia ninguém, e a visão geral o desenha em toda abertura;
 * trazer o histórico inteiro só para medir o comprimento dele gravaria uma
 * leitura de conteúdo de cliente para quem só olhou um cartão.
 */
export async function abertasDaConta(contaId: string): Promise<number> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return 0;
  return contarExcecoesAbertas(banco(), operador, { accountId: contaId });
}

function paraTela(item: ExcecaoNoBanco, agora: number): ExcecaoNoHistorico {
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
    // A idade em horas, calculada aqui e não no banco: manter a conta num
    // lugar só impede que duas telas discordem sobre o que é "há um dia".
    idadeEmHoras: Math.max(0, Math.floor((agora - item.abertaEm.getTime()) / 3_600_000)),
    estado: item.estado,
    ...(item.devolutiva === null ? {} : { devolutiva: item.devolutiva }),
    ...(item.resolvidaEm === null ? {} : { fechadaEm: item.resolvidaEm.toISOString() }),
    ...(item.fechadaPorNome === null ? {} : { fechadaPor: item.fechadaPorNome }),
  };
}
