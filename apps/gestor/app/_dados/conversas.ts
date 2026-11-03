import 'server-only';

import {
  FILTROS_DO_SUPORTE,
  type ConversaAbertaNoSuporte,
  type ConversaNaListaDoSuporte,
  type FiltroDoSuporte,
} from '@marketize/core/dominio';
import {
  anotarBloqueioNaMeta,
  assumirAtendimento,
  atendimentoAbertoDoContato,
  bloquearNumero,
  contarConversas,
  contatoParaAcao,
  conversaDoSuporte,
  desbloquearNumero,
  devolverAtendimento,
  estadoDaEntrada,
  liberarContato,
  listarConversas,
  novidadeDoSuporte,
  registrarFalaDaEquipe,
} from '@marketize/db';
import {
  FalhaDeEnvio,
  bloquearNoWhatsApp,
  desbloquearNoWhatsApp,
  enviarTexto,
} from '@marketize/whatsapp';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';
import { configuracaoDeEnvio } from './whatsapp';

/**
 * A aba Suporte: todo número que falou com o agente, e o que fazer com ele.
 *
 * As regras moram em `@marketize/db/conversas`, cobertas contra Postgres real.
 * Aqui fica o que é da borda: a sessão, as chaves do WhatsApp, a Meta e a
 * tradução para a tela — datas em ISO, no contrato de `@marketize/core/dominio`.
 *
 * **Toda ação devolve o que aconteceu**, e não um booleano: "bloqueado só do
 * nosso lado" e "bloqueado também na Meta" são coisas que o operador precisa
 * saber separadas.
 */

export function filtroDe(valor: string | undefined): FiltroDoSuporte {
  return FILTROS_DO_SUPORTE.find((filtro) => filtro === valor) ?? 'todas';
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Id de contato que vem da URL. Inválido vira "não existe", e não erro de banco. */
export function contatoValido(valor: string): boolean {
  return UUID.test(valor);
}

const iso = (data: Date) => data.toISOString();
const isoOuNulo = (data: Date | null) => (data === null ? null : data.toISOString());

export type ListaDoSuporte = {
  conversas: ConversaNaListaDoSuporte[];
  contagem: Record<FiltroDoSuporte, number>;
};

export async function listaDoSuporte({
  filtro,
  busca,
}: {
  filtro: FiltroDoSuporte;
  busca: string | undefined;
}): Promise<ListaDoSuporte | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return undefined;
  const [conversas, contagem] = await Promise.all([
    listarConversas(banco(), operador, { filtro, busca }),
    contarConversas(banco(), operador),
  ]);
  return {
    conversas: conversas.map((conversa) => ({
      ...conversa,
      ultima:
        conversa.ultima === undefined
          ? undefined
          : { ...conversa.ultima, em: iso(conversa.ultima.em) },
    })),
    contagem,
  };
}

/**
 * A conversa aberta.
 *
 * `atendimentoAbertoDoContato` roda antes, e não por enfeite: é ele que
 * devolve ao agente o atendimento cujo prazo de 24 horas venceu — não há
 * agendador no projeto, então o prazo é avaliado onde alguém olha.
 */
export async function conversaAberta(
  contatoId: string,
): Promise<ConversaAbertaNoSuporte | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined || !contatoValido(contatoId)) return undefined;

  await atendimentoAbertoDoContato(banco(), contatoId);
  const [conversa, entrada] = await Promise.all([
    conversaDoSuporte(banco(), operador, contatoId),
    estadoDaEntrada(banco(), contatoId),
  ]);
  if (conversa === undefined) return undefined;

  return {
    contatoId: conversa.contatoId,
    telefone: conversa.telefone,
    nome: conversa.nome,
    nomeDoPerfil: conversa.nomeDoPerfil,
    cliente: conversa.cliente,
    contas: conversa.contas,
    falas: conversa.falas.map((fala) => ({ ...fala, em: iso(fala.em) })),
    cortada: conversa.cortada,
    eventos: conversa.eventos.map((evento) => ({ ...evento, em: iso(evento.em) })),
    atendimento:
      conversa.atendimento === undefined
        ? undefined
        : {
            quem: conversa.atendimento.quem,
            motivo: conversa.atendimento.motivo,
            desde: iso(conversa.atendimento.desde),
            devolveEm: iso(conversa.atendimento.devolveEm),
          },
    bloqueio:
      conversa.bloqueio === undefined
        ? undefined
        : {
            ...conversa.bloqueio,
            em: iso(conversa.bloqueio.em),
            naMetaEm: isoOuNulo(conversa.bloqueio.naMetaEm),
          },
    silenciadoAte: conversa.silenciadoAte === undefined ? undefined : iso(conversa.silenciadoAte),
    suspeitaAberta: conversa.suspeitaAberta !== undefined,
    janelaAbertaAte:
      entrada.janelaAbertaAte === undefined ? undefined : iso(entrada.janelaAbertaAte),
    primeiroContatoEm: iso(conversa.primeiroContatoEm),
  };
}

/** O carimbo que diz se algo mudou. Vazio sem sessão — a tela para de perguntar. */
export async function novidade(): Promise<string> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return '';
  return novidadeDoSuporte(banco(), operador);
}

// ---------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------

export type EnvioPeloSuporte =
  | { tipo: 'enviado' }
  | { tipo: 'fora_da_janela' }
  | { tipo: 'bloqueado' }
  | { tipo: 'fora_do_ar' }
  | { tipo: 'nao_achei' }
  | { tipo: 'sem_sessao' };

/**
 * Manda uma mensagem como equipe, pelo contato.
 *
 * As mesmas duas regras de `mandarComoEquipe`: **a janela é conferida antes do
 * envio** — a Meta só entrega texto livre até 24 horas da última mensagem da
 * pessoa —, e **o histórico só grava depois de a Meta aceitar**, porque o
 * modelo lê o histórico e seguiria a conversa como se a fala tivesse chegado.
 */
export async function mandarPeloSuporte({
  contatoId,
  texto,
}: {
  contatoId: string;
  texto: string;
}): Promise<EnvioPeloSuporte> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };
  if (!contatoValido(contatoId)) return { tipo: 'nao_achei' };

  const [contato, entrada] = await Promise.all([
    contatoParaAcao(banco(), operador, contatoId),
    estadoDaEntrada(banco(), contatoId),
  ]);
  if (contato === undefined) return { tipo: 'nao_achei' };
  // Bloqueado na Meta, ela recusa; só do nosso lado, falar com quem a gente
  // decidiu ignorar desfaria a decisão sem registrá-la.
  if (contato.bloqueado) return { tipo: 'bloqueado' };
  if (entrada.janelaAbertaAte === undefined || entrada.janelaAbertaAte.getTime() < Date.now()) {
    return { tipo: 'fora_da_janela' };
  }

  let mensagemId: string;
  try {
    mensagemId = await enviarTexto(configuracaoDeEnvio(), { para: contato.telefone, texto });
  } catch (erro) {
    console.error(
      `[suporte] a Meta recusou a mensagem da equipe para o contato ${contatoId}`,
      erro instanceof FalhaDeEnvio ? erro.message : erro,
    );
    return { tipo: 'fora_do_ar' };
  }

  await registrarFalaDaEquipe(banco(), operador, {
    contatoId,
    accountId: contato.contaUnica,
    texto,
    mensagemId,
  });
  return { tipo: 'enviado' };
}

export type AtendimentoPeloSuporte =
  | { tipo: 'assumido' }
  | { tipo: 'devolvido' }
  | { tipo: 'ja_atendido' }
  | { tipo: 'nada_a_devolver' }
  | { tipo: 'nao_achei' }
  | { tipo: 'sem_sessao' };

export async function assumirPeloSuporte({
  contatoId,
  motivo,
}: {
  contatoId: string;
  motivo: string;
}): Promise<AtendimentoPeloSuporte> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };
  if (!contatoValido(contatoId)) return { tipo: 'nao_achei' };
  const contato = await contatoParaAcao(banco(), operador, contatoId);
  if (contato === undefined) return { tipo: 'nao_achei' };

  const aberto = await assumirAtendimento(banco(), operador, {
    contatoId,
    accountId: contato.contaUnica,
    motivo,
  });
  return aberto === undefined ? { tipo: 'ja_atendido' } : { tipo: 'assumido' };
}

export async function devolverPeloSuporte({
  contatoId,
}: {
  contatoId: string;
}): Promise<AtendimentoPeloSuporte> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };
  if (!contatoValido(contatoId)) return { tipo: 'nao_achei' };
  const devolvido = await devolverAtendimento(banco(), operador, { contatoId });
  return devolvido ? { tipo: 'devolvido' } : { tipo: 'nada_a_devolver' };
}

export type BloqueioPeloSuporte =
  /** `naMeta`: a Meta aceitou já agora. Falso quer dizer que vale só do nosso lado, por enquanto. */
  | { tipo: 'bloqueado'; naMeta: boolean; recusa?: string | undefined }
  | { tipo: 'nao_achei' }
  | { tipo: 'sem_sessao' };

/**
 * Bloqueia o número. A Meta é tentada na hora: se a pessoa escreveu nas
 * últimas 24 horas, ela aceita; se não, o worker tenta quando o número
 * escrever de novo — e enquanto isso o agente já o ignora.
 */
export async function bloquearPeloSuporte({
  contatoId,
  motivo,
}: {
  contatoId: string;
  motivo: string;
}): Promise<BloqueioPeloSuporte> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };
  if (!contatoValido(contatoId)) return { tipo: 'nao_achei' };

  const bloqueado = await bloquearNumero(banco(), operador, { contatoId, motivo });
  if (bloqueado === undefined) return { tipo: 'nao_achei' };

  try {
    const resultado = await bloquearNoWhatsApp(configuracaoDeEnvio(), bloqueado.telefone);
    await anotarBloqueioNaMeta(banco(), bloqueado.telefone, resultado);
    return resultado.tipo === 'aceito'
      ? { tipo: 'bloqueado', naMeta: true }
      : { tipo: 'bloqueado', naMeta: false, recusa: resultado.motivo };
  } catch (erro) {
    console.error(
      `[suporte] não consegui pedir o bloqueio de ${bloqueado.telefone} à Meta`,
      erro instanceof FalhaDeEnvio ? erro.message : erro,
    );
    return { tipo: 'bloqueado', naMeta: false };
  }
}

export type DesbloqueioPeloSuporte =
  | {
      tipo: 'desbloqueado';
      /** O que aconteceu na Meta. `nao_estava` quando o bloqueio era só nosso. */
      naMeta: 'desbloqueado' | 'nao_estava' | 'recusou' | 'falhou';
      recusa?: string | undefined;
    }
  | { tipo: 'nao_estava_bloqueado' }
  | { tipo: 'sem_sessao' };

export async function desbloquearPeloSuporte({
  contatoId,
  motivo,
}: {
  contatoId: string;
  motivo: string;
}): Promise<DesbloqueioPeloSuporte> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };
  if (!contatoValido(contatoId)) return { tipo: 'nao_estava_bloqueado' };

  const desbloqueado = await desbloquearNumero(banco(), operador, { contatoId, motivo });
  if (desbloqueado === undefined) return { tipo: 'nao_estava_bloqueado' };
  if (!desbloqueado.estavaNaMeta) return { tipo: 'desbloqueado', naMeta: 'nao_estava' };

  try {
    const resultado = await desbloquearNoWhatsApp(configuracaoDeEnvio(), desbloqueado.telefone);
    return resultado.tipo === 'aceito'
      ? { tipo: 'desbloqueado', naMeta: 'desbloqueado' }
      : { tipo: 'desbloqueado', naMeta: 'recusou', recusa: resultado.motivo };
  } catch (erro) {
    console.error(
      `[suporte] não consegui pedir o desbloqueio de ${desbloqueado.telefone} à Meta`,
      erro instanceof FalhaDeEnvio ? erro.message : erro,
    );
    return { tipo: 'desbloqueado', naMeta: 'falhou' };
  }
}

export type LiberacaoPeloSuporte =
  { tipo: 'liberado' } | { tipo: 'nao_achei' } | { tipo: 'sem_sessao' };

export async function liberarPeloSuporte({
  contatoId,
  motivo,
}: {
  contatoId: string;
  motivo: string;
}): Promise<LiberacaoPeloSuporte> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };
  if (!contatoValido(contatoId)) return { tipo: 'nao_achei' };
  return (await liberarContato(banco(), operador, { contatoId, motivo }))
    ? { tipo: 'liberado' }
    : { tipo: 'nao_achei' };
}
