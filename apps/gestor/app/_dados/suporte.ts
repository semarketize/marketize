import 'server-only';

import {
  anotarBloqueioNaMeta,
  assumirAtendimento,
  atendimentoAbertoDoContato,
  bloquearNumeroDaExcecao,
  contatoDaConta,
  conversaDoContato,
  corrigirCadastro,
  destravarEntrada,
  devolverAtendimento,
  estadoDaEntrada,
  registrarFalaDaEquipe,
  type CorrecaoDeCadastro,
  type AtendimentoAberto,
  type EstadoDaEntrada,
  type FalaNaConversa,
} from '@marketize/db';
import {
  FalhaDeEnvio,
  bloquearNoWhatsApp,
  enviarTexto,
  type ConfiguracaoDeEnvio,
} from '@marketize/whatsapp';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * O suporte: ler a conversa, responder, destravar a entrada, corrigir cadastro.
 *
 * As regras moram em `@marketize/db`, cobertas contra Postgres real. Aqui fica
 * o que é da borda: a sessão, as chaves do WhatsApp e a tradução para a tela.
 */

function configuracaoDeEnvio(): ConfiguracaoDeEnvio {
  return {
    phoneNumberId: process.env['WHATSAPP_PHONE_NUMBER_ID'] ?? '',
    token: process.env['WHATSAPP_TOKEN'] ?? '',
    versao: process.env['WHATSAPP_VERSAO'] ?? 'v23.0',
  };
}

export type ConversaDaConta = {
  contatoId: string;
  telefone: string;
  falas: FalaNaConversa[];
  entrada: EstadoDaEntrada;
  /** Quem assumiu a conversa, se alguém assumiu. Enquanto existe, o agente cala. */
  atendimento?: AtendimentoAberto | undefined;
};

/** A conversa de uma conta, com o diagnóstico de entrada ao lado. */
export async function conversaDaConta(accountId: string): Promise<ConversaDaConta | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return undefined;

  const quem = await contatoDaConta(banco(), accountId);
  if (quem === undefined) return undefined;

  const [falas, entrada, atendimento] = await Promise.all([
    conversaDoContato(banco(), operador, { contatoId: quem.contatoId, accountId }),
    estadoDaEntrada(banco(), quem.contatoId),
    // Esta leitura é também o que devolve a conversa quando o prazo de 24
    // horas passa — não há agendador no projeto, então o prazo é avaliado
    // onde alguém olha.
    atendimentoAbertoDoContato(banco(), quem.contatoId),
  ]);

  return {
    contatoId: quem.contatoId,
    telefone: quem.telefone,
    falas,
    entrada,
    ...(atendimento === undefined ? {} : { atendimento }),
  };
}

export type EnvioDaEquipe =
  | { tipo: 'enviado' }
  /** Passou das 24 horas: a Meta não entrega texto livre, e só temos template de código. */
  | { tipo: 'fora_da_janela' }
  /** Defeito nosso: falta chave no ambiente, ou a Meta recusou o nosso token. */
  | { tipo: 'fora_do_ar' }
  | { tipo: 'sem_sessao' };

/**
 * Manda uma mensagem como equipe.
 *
 * **A janela é conferida aqui, antes do envio.** A Cloud API só entrega texto
 * livre dentro de 24 horas da última mensagem da pessoa, e o único template
 * aprovado é o de código de verificação, que não carrega texto. Tentar e
 * falhar deixaria o operador achando que falou; conferir antes deixa a tela
 * dizer o que dá para fazer.
 *
 * **Grava no histórico só depois de a Meta aceitar.** O contrário poria no
 * histórico — que o modelo lê — uma fala que a pessoa nunca recebeu, e o
 * agente seguiria a conversa como se ela tivesse sido dita.
 */
export async function mandarComoEquipe({
  accountId,
  texto,
}: {
  accountId: string;
  texto: string;
}): Promise<EnvioDaEquipe> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };

  const quem = await contatoDaConta(banco(), accountId);
  if (quem === undefined) return { tipo: 'fora_do_ar' };

  const entrada = await estadoDaEntrada(banco(), quem.contatoId);
  if (entrada.janelaAbertaAte === undefined || entrada.janelaAbertaAte.getTime() < Date.now()) {
    return { tipo: 'fora_da_janela' };
  }

  try {
    await enviarTexto(configuracaoDeEnvio(), { para: quem.telefone, texto });
  } catch (erro) {
    console.error(
      `[suporte] a Meta recusou a mensagem da equipe para a conta ${accountId}`,
      erro instanceof FalhaDeEnvio ? erro.message : erro,
    );
    return { tipo: 'fora_do_ar' };
  }

  await registrarFalaDaEquipe(banco(), operador, { contatoId: quem.contatoId, accountId, texto });
  return { tipo: 'enviado' };
}

export async function destravar({
  accountId,
  motivo,
}: {
  accountId: string;
  motivo: string;
}): Promise<number | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return undefined;
  const quem = await contatoDaConta(banco(), accountId);
  if (quem === undefined) return undefined;
  return destravarEntrada(banco(), operador, { contatoId: quem.contatoId, accountId, motivo });
}

export async function corrigir({
  accountId,
  mudanca,
  motivo,
}: {
  accountId: string;
  mudanca: CorrecaoDeCadastro;
  motivo: string;
}): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  const quem = await contatoDaConta(banco(), accountId);
  if (quem === undefined || quem.userId === null) return false;
  return corrigirCadastro(banco(), operador, {
    userId: quem.userId,
    accountId,
    mudanca,
    motivo,
  });
}

/**
 * Assume a conversa: o agente cala para este contato até alguém devolver.
 *
 * `undefined` quando outro operador já assumiu — o índice único parcial
 * recusa o segundo, e dois operadores na mesma conversa é a versão humana do
 * problema que o silêncio do agente resolve.
 */
export async function assumir({
  accountId,
  motivo,
}: {
  accountId: string;
  motivo: string;
}): Promise<AtendimentoAberto | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return undefined;
  const quem = await contatoDaConta(banco(), accountId);
  if (quem === undefined) return undefined;
  return assumirAtendimento(banco(), operador, { contatoId: quem.contatoId, accountId, motivo });
}

export type BloqueioPelaFila =
  /** Na lista. `naMeta` diz se a Meta aceitou já agora — se não, o worker tenta quando o número escrever. */
  | { tipo: 'bloqueado'; naMeta: boolean }
  /** Outro operador fechou primeiro, ou a exceção não era de suspeito de robô. */
  | { tipo: 'ja_fechada' }
  | { tipo: 'sem_sessao' };

/**
 * Bloqueia o número de um suspeito de robô, a partir do cartão da fila.
 *
 * **Tenta a Meta na hora, porque é a hora em que ela aceita.** A suspeita
 * acabou de ser aberta pelo número escrevendo, então ele quase sempre está
 * dentro das 24 horas da Block Users API. Se a Meta recusar, o número já está
 * na nossa lista e o worker tenta de novo quando ele escrever.
 */
export async function bloquearPelaFila({
  excecaoId,
  motivo,
}: {
  excecaoId: string;
  motivo: string;
}): Promise<BloqueioPelaFila> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };

  const bloqueado = await bloquearNumeroDaExcecao(banco(), operador, { excecaoId, motivo });
  if (bloqueado === undefined) return { tipo: 'ja_fechada' };

  try {
    const resultado = await bloquearNoWhatsApp(configuracaoDeEnvio(), bloqueado.telefone);
    await anotarBloqueioNaMeta(banco(), bloqueado.telefone, resultado);
    return { tipo: 'bloqueado', naMeta: resultado.tipo === 'aceito' };
  } catch (erro) {
    console.error(
      `[suporte] não consegui pedir o bloqueio de ${bloqueado.telefone} à Meta`,
      erro instanceof FalhaDeEnvio ? erro.message : erro,
    );
    return { tipo: 'bloqueado', naMeta: false };
  }
}

/** Devolve a conversa ao agente. `false` quando não havia atendimento aberto. */
export async function devolver({ accountId }: { accountId: string }): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  const quem = await contatoDaConta(banco(), accountId);
  if (quem === undefined) return false;
  return devolverAtendimento(banco(), operador, { contatoId: quem.contatoId });
}
