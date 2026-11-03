import 'server-only';

import type { EntradaDeAuditoria } from '@marketize/core/dominio';
import {
  atoresNaTrilha,
  nomesDasContas,
  trilhaDeAuditoria,
  type LinhaDaTrilha,
} from '@marketize/db';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * O que os **operadores** fizeram — não os agentes. A trilha de auditoria é a
 * resposta a "quem da Marketize mexeu nisso", e por isso ela nunca é filtrada
 * por quem está olhando: um operador que não visse as próprias ações na
 * trilha teria onde esconder uma.
 *
 * **Era a tela mais irônica do painel.** Seis textos de interface prometiam
 * que abrir a conta de um cliente gravava um registro, a gravação acontecia
 * desde a Fase 0, e justamente a tela que mostra o registro lia
 * `@marketize/fixtures`. Agora lê `audit_log`.
 *
 * O que aparece aqui é tudo que está na tabela: operador, admin, cliente e
 * sistema. Agente não — nenhum agente escreve em `audit_log`, e o que eles
 * fazem mora em `/atividade`. A distinção é a mesma que separa as duas abas
 * dentro de uma conta.
 */

/**
 * Fuso fixado, e não o do servidor.
 *
 * A trilha se lê comparando horários com o que o cliente conta por telefone
 * ("liguei por volta das duas"), e um painel que mostra UTC porque a Hostinger
 * roda em UTC transforma toda investigação numa conta de cabeça.
 */
const FUSO = 'America/Sao_Paulo';

export type PeriodoDaTrilha = 'hoje' | '7d' | '30d' | 'tudo';

export const PERIODOS: readonly PeriodoDaTrilha[] = ['hoje', '7d', '30d', 'tudo'];

export const ROTULO_DO_PERIODO: Record<PeriodoDaTrilha, string> = {
  hoje: 'Hoje',
  '7d': '7 dias',
  '30d': '30 dias',
  tudo: 'Tudo',
};

/**
 * Trinta dias, e não "tudo".
 *
 * `audit_log` é a única tabela do produto que só cresce — nada a apaga, por
 * desenho (ver migration 0001). Uma tela que abre com o histórico inteiro
 * funciona no primeiro mês e expira depois; o recorte padrão é o que a mantém
 * útil, e "Tudo" continua a um clique.
 */
export const PERIODO_PADRAO: PeriodoDaTrilha = '30d';

export function ehPeriodo(valor: unknown): valor is PeriodoDaTrilha {
  return typeof valor === 'string' && (PERIODOS as readonly string[]).includes(valor);
}

const DIAS_DO_PERIODO: Record<Exclude<PeriodoDaTrilha, 'hoje' | 'tudo'>, number> = {
  '7d': 7,
  '30d': 30,
};

/**
 * O começo da janela. `undefined` em "tudo" — o filtro inteiro sai da consulta.
 *
 * "Hoje" é a meia-noite de São Paulo, não "24 horas atrás": quem pergunta
 * "o que aconteceu hoje" quer o dia de calendário, e um corte deslizante faria
 * um evento de ontem à noite aparecer de manhã e desaparecer à tarde.
 */
function inicioDoPeriodo(periodo: PeriodoDaTrilha, agora: Date): Date | undefined {
  if (periodo === 'tudo') return undefined;

  if (periodo === 'hoje') {
    const emSaoPaulo = agora.toLocaleDateString('en-CA', { timeZone: FUSO });
    return new Date(`${emSaoPaulo}T00:00:00-03:00`);
  }

  return new Date(agora.getTime() - DIAS_DO_PERIODO[periodo] * 86_400_000);
}

export type FiltroDaTela = {
  periodo?: PeriodoDaTrilha;
  /** O id de quem agiu. Vem da barra de filtros, que o monta a partir da própria trilha. */
  ator?: string | undefined;
};

export async function auditoria({ periodo = PERIODO_PADRAO, ator }: FiltroDaTela = {}): Promise<
  EntradaDeAuditoria[]
> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];

  const desde = inicioDoPeriodo(periodo, new Date());
  const linhas = await trilhaDeAuditoria(banco(), operador, {
    ...(desde === undefined ? {} : { desde }),
    ...(ator === undefined ? {} : { atorId: ator }),
  });

  return comNomeDaConta(linhas);
}

export async function auditoriaDaConta(contaId: string): Promise<EntradaDeAuditoria[]> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];

  const linhas = await trilhaDeAuditoria(banco(), operador, { accountId: contaId });

  return comNomeDaConta(linhas);
}

/**
 * Põe o nome da conta nas linhas, **sem auditar de novo**.
 *
 * Nomeia só as contas que a leitura auditada já trouxe, e por isso não usa a
 * carteira: `carteira()` passa por `listarContas`, que grava
 * `operador.listou_contas`. Com ela, abrir a auditoria deixaria na trilha uma
 * linha dizendo que o operador abriu a carteira — um acesso que não houve.
 */
async function comNomeDaConta(linhas: LinhaDaTrilha[]): Promise<EntradaDeAuditoria[]> {
  const ids = [...new Set(linhas.flatMap((l) => (l.accountId === null ? [] : [l.accountId])))];
  const nomes = await nomesDasContas(banco(), ids);
  return linhas.map((linha) => paraTela(linha, nomes));
}

/**
 * Um autor na barra de filtros.
 *
 * Tipo próprio, e não o do `@marketize/db`: a regra de lint impede a barra de
 * alcançar o pacote de banco, e ela está certa — o componente desenha gente,
 * não linha de tabela. Fica sem o e-mail de propósito: a barra mostra nome, e
 * um e-mail de operador a mais na tela é dado pessoal sem uso.
 */
export type AutorDaTrilha = {
  id: string;
  nome: string;
  papel: 'cliente' | 'operador' | 'admin';
  /** Quantos eventos no período. Vai ao lado do nome, no chip. */
  eventos: number;
};

/**
 * Quem aparece na trilha no período, para a barra de filtros.
 *
 * Sai da trilha e não da lista de operadores: o filtro só oferece quem tem o
 * que mostrar, e quem já não tem linha em `users` continua aparecendo — que é
 * exatamente quem alguém poderia querer esconder.
 */
export async function atoresDaTrilha(
  periodo: PeriodoDaTrilha = PERIODO_PADRAO,
): Promise<AutorDaTrilha[]> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];

  const desde = inicioDoPeriodo(periodo, new Date());
  const atores = await atoresNaTrilha(banco(), operador, desde === undefined ? {} : { desde });

  return atores.map((ator) => ({
    id: ator.id,
    nome: ator.nome,
    papel: ator.papel,
    eventos: ator.eventos,
  }));
}

// ---------------------------------------------------------------------------
// Do banco para a tela
// ---------------------------------------------------------------------------

function paraTela(linha: LinhaDaTrilha, nomes: ReadonlyMap<string, string>): EntradaDeAuditoria {
  return {
    id: linha.id,
    operador: quemAgiu(linha),
    ...(linha.atorPapel === null ? {} : { papel: linha.atorPapel }),
    acao: ROTULO_DA_ACAO[linha.acao] ?? linha.acao,
    alvo: alvoLegivel(linha, nomes),
    quando: linha.ocorridoEm.toLocaleString('pt-BR', {
      timeZone: FUSO,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    ...(linha.accountId === null ? {} : { contaId: linha.accountId }),
  };
}

/**
 * Quem agiu, por extenso.
 *
 * Sem ator é "Sistema", e não um espaço em branco: a exceção que o worker abre
 * e a conversa que volta pelo prazo acontecem **sem ninguém**, e isso é a
 * informação — não a falta dela.
 */
function quemAgiu(linha: LinhaDaTrilha): string {
  if (linha.atorNome !== null) return linha.atorNome;
  if (linha.atorId === null) return 'Sistema';
  // Ator sem linha em `users`: excluído por direito do titular. A ação fica.
  return `Usuário ${linha.atorId.slice(0, 8)}`;
}

/**
 * O alvo em linguagem de quem lê, com o nome da conta na frente.
 *
 * O banco guarda `account:uuid`, que é o formato estável de busca e não serve
 * para ler. A conta vem primeiro porque é ela que responde "isto é meu
 * problema?" — e o operador salta de conta em conta o dia inteiro.
 */
function alvoLegivel(linha: LinhaDaTrilha, nomes: ReadonlyMap<string, string>): string {
  const [tipo = '', id = ''] = linha.alvo.split(':');
  const coisa = ROTULO_DO_ALVO[tipo] ?? tipo;

  if (tipo === 'plataforma') return 'Toda a plataforma';
  if (tipo === 'account' && id === 'todas') return 'Todas as contas';

  const nomeDaConta = linha.accountId === null ? undefined : nomes.get(linha.accountId);

  if (nomeDaConta === undefined) {
    // Conta que não está na carteira: anonimizada, excluída, ou id que nunca
    // existiu — que é o que uma enumeração pareceria aqui. Dizer isso é melhor
    // que mostrar um uuid cru ou, pior, nada.
    if (linha.accountId !== null) return `Conta fora da carteira · ${coisa}`;
    return coisa;
  }

  // "Padaria Souza" basta quando o alvo **é** a conta; "Padaria Souza · Conta"
  // repetiria a palavra sem dizer nada novo.
  if (tipo === 'account' && id === linha.accountId) return nomeDaConta;
  return `${nomeDaConta} · ${coisa}`;
}

const ROTULO_DO_ALVO: Record<string, string> = {
  account: 'Conta',
  user: 'Usuário',
  sessao: 'Sessão',
  excecao: 'Exceção',
  contato: 'Conversa',
  campanha: 'Campanha',
  cobranca: 'Cobrança',
  credito: 'Crédito',
  plataforma: 'Plataforma',
};

/**
 * A ação em português, não o nome do evento.
 *
 * **Lista aberta de propósito**, como `ROTULO_DO_TIPO` da fila: ação nova cai
 * no `??` e aparece com o nome técnico — feio, e visível. Mapa fechado faria a
 * ação **sumir** da trilha no dia em que alguém acrescentasse um evento e
 * esquecesse daqui, e sumir da auditoria é o único desfecho que ela não pode
 * ter.
 */
const ROTULO_DA_ACAO: Record<string, string> = {
  'operador.leu_conta': 'Leu os dados da conta',
  'operador.listou_contas': 'Abriu a carteira',
  'operador.leu_usuarios_da_conta': 'Leu os usuários da conta',
  'operador.leu_conversa': 'Leu a conversa',
  'operador.leu_trilha': 'Abriu a auditoria',
  'operador.leu_atividade_dos_agentes': 'Abriu a atividade dos agentes',
  'operador.leu_equipe': 'Abriu a lista de acessos',
  'operador.leu_contexto_do_negocio': 'Leu o contexto do negócio',
  'operador.leu_excecoes_da_conta': 'Leu o histórico da conta',
  'lead.capturado': 'Lead capturado na página',
  'operador.leu_leads': 'Abriu o CRM',
  'operador.etiquetou_lead': 'Mexeu nas listas de um lead',
  'operador.anotou_lead': 'Anotou um lead',
  'operador.exportou_leads': 'Exportou leads em CSV',
  'operador.listou_fila': 'Abriu a fila',
  'operador.provisionado': 'Operador provisionado',
  'operador.senha_trocada': 'Trocou a senha',
  'usuario.bloqueado': 'Bloqueou o usuário',
  'usuario.desbloqueado': 'Desbloqueou o usuário',
  'sessao.iniciada': 'Entrou no painel',
  'sessao.recusada': 'Entrada recusada',
  'controles_da_conta.alterados': 'Alterou os controles da conta',
  'excecao.aberta': 'Exceção aberta',
  'operador.resolveu_excecao': 'Resolveu a exceção',
  'operador.dispensou_excecao': 'Dispensou a exceção',
  'operador.assumiu_conversa': 'Assumiu a conversa',
  'operador.devolveu_conversa': 'Devolveu a conversa ao agente',
  'atendimento.devolvido_por_prazo': 'Conversa devolvida pelo prazo',
  'operador.mandou_mensagem': 'Mandou mensagem no WhatsApp',
  'operador.bloqueou_numero': 'Bloqueou um número no WhatsApp',
  'operador.desbloqueou_numero': 'Desbloqueou um número no WhatsApp',
  'operador.liberou_contato': 'Disse que não era robô e devolveu a conversa',
  'operador.listou_conversas': 'Abriu a lista de conversas do suporte',
  'operador.pausou_escrita_global': 'Pausou a escrita em todas as contas',
  'operador.retomou_escrita_global': 'Retomou a escrita em todas as contas',
  'operador.reenviou_codigo': 'Reenviou o código de entrada',
  'operador.destravou_entrada': 'Destravou a entrada no portal',
  'operador.corrigiu_cadastro': 'Corrigiu o cadastro',
  'operador.pausou_campanha': 'Pausou a campanha',
  'operador.retomou_campanha': 'Retomou a campanha',
  'operador.cancelou_proposta': 'Cancelou a proposta',
  'operador.estornou_taxa': 'Estornou a taxa',
  'operador.lancou_credito': 'Lançou crédito',
  'operador.confirmou_pagamento': 'Confirmou o pagamento à mão',
  'operador.anonimizou_conta': 'Anonimizou a conta',
};
