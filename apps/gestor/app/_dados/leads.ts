import 'server-only';

import { cache } from 'react';
import {
  anotarLead as anotar,
  criarEtiqueta as criar,
  desetiquetar as tirar,
  etiquetar as por,
  etiquetasDoPainel,
  leadsNoPainel,
  leadsParaExportar,
  origensComLead,
  type EstadoNoFunil,
  type EtiquetaComContagem,
  type FiltroDeLeads,
  type LeadNoPainel,
} from '@marketize/db';
import { SEGMENTOS } from '@marketize/core/lead';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * O CRM — os leads que chegaram pelas páginas de captação.
 *
 * **Tudo aqui é dado real de gente real.** Nenhuma tela do painel mostra
 * exemplo, e esta menos que qualquer outra: a lista existe para alguém ligar
 * para as pessoas que estão nela.
 */

export type { EstadoNoFunil, EtiquetaComContagem, LeadNoPainel };

export type LeadNaTela = {
  id: string;
  nome: string;
  negocio: string;
  telefone: string;
  /** Como se escreve num botão de ligar: `(31) 99999-8888`. */
  telefoneLegivel: string;
  instagram: string | null;
  segmento: string;
  origem: string;
  suspeito: boolean;
  observacao: string | null;
  enviadoVezes: number;
  quando: string;
  estado: EstadoNoFunil;
  etiquetas: Array<{ id: string; nome: string; cor: string }>;
};

export const ESTADOS: EstadoNoFunil[] = ['lead', 'falou', 'cliente'];

/**
 * O funil em palavras de operação — o que cada estado quer dizer para quem vai
 * agir, e não a definição dele.
 */
export const ROTULO_DO_ESTADO: Record<EstadoNoFunil, string> = {
  lead: 'Só se cadastrou',
  falou: 'Já falou com o agente',
  cliente: 'Virou cliente',
};

export const TOM_DO_ESTADO: Record<EstadoNoFunil, 'neutro' | 'pendente' | 'aprovado'> = {
  lead: 'neutro',
  falou: 'pendente',
  cliente: 'aprovado',
};

export function ehEstado(valor: string): valor is EstadoNoFunil {
  return (ESTADOS as string[]).includes(valor);
}

/**
 * A lista, já no formato da tela.
 *
 * Em `cache()` porque a página pede os leads e os números do resumo na mesma
 * renderização — sem ele seriam duas consultas iguais e **duas linhas de
 * "Abriu o CRM"** na auditoria para quem abriu a tela uma vez.
 */
export const leads = cache(async (filtro: FiltroDeLeads = {}): Promise<LeadNaTela[]> => {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];

  const linhas = await leadsNoPainel(banco(), operador, filtro);
  return linhas.map(paraTela);
});

export const etiquetas = cache(async (): Promise<EtiquetaComContagem[]> => {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];
  return etiquetasDoPainel(banco(), operador);
});

export const origens = cache(async (): Promise<string[]> => {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];
  return origensComLead(banco(), operador);
});

/** Um lead só, para a tela de detalhe. Reusa o recorte da lista. */
export async function umLead(id: string): Promise<LeadNaTela | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return undefined;

  const linhas = await leadsNoPainel(banco(), operador, { limite: 1, id });
  return linhas[0] === undefined ? undefined : paraTela(linhas[0]);
}

/**
 * O CSV do recorte que está na tela.
 *
 * **Separador `;` e UTF-8 com marca de ordem.** O Excel em português abre
 * arquivo separado por vírgula numa coluna só, e UTF-8 sem a marca com os
 * acentos quebrados — as duas coisas transformariam "exportei a lista" em um
 * chamado. É detalhe de ferramenta, não de dado, e por isso mora aqui e não
 * no banco.
 */
export async function csvDosLeads(filtro: FiltroDeLeads = {}): Promise<string | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return undefined;

  const linhas = await leadsParaExportar(banco(), operador, filtro);

  const cabecalho = [
    'Nome',
    /*
      **Duas colunas de telefone, e as duas se pagam.**

      A primeira é a que alguém lê para ligar. A segunda é E.164, que é o que
      outra ferramenta quer na importação — e que, começando com `+`, uma
      planilha trataria como fórmula se fosse a coluna principal: a guarda de
      `celula` põe um apóstrofo na frente, e aí o número "lido" vem sujo.
      Separando, cada coluna faz o seu trabalho limpa.
    */
    'WhatsApp',
    'WhatsApp (E.164)',
    'Negócio',
    'Segmento',
    'Instagram',
    'Campanha',
    'Listas',
    'Situação',
    'Entrou em',
    'Observação',
  ];

  const corpo = linhas.map((l) => [
    l.nome,
    legivel(l.telefone),
    l.telefone,
    l.negocio,
    SEGMENTOS[l.segmento as keyof typeof SEGMENTOS] ?? l.segmento,
    l.instagram ?? '',
    l.origem,
    l.etiquetas.map((e) => e.nome).join(', '),
    ROTULO_DO_ESTADO[l.estado],
    emDataEHora(l.criadoEm),
    l.observacao ?? '',
  ]);

  const texto = [cabecalho, ...corpo].map((linha) => linha.map(celula).join(';')).join('\r\n');

  // A marca de ordem de bytes. Sem ela o Excel em português lê o arquivo como
  // latin-1 e "Negócio" vira "NegÃ³cio".
  return '﻿' + texto;
}

/**
 * Uma célula de CSV.
 *
 * Aspas sempre, e não só quando "precisa": o nome de um negócio tem vírgula,
 * ponto e vírgula e quebra de linha com frequência suficiente para a regra
 * condicional ser a que alguém esquece.
 *
 * **O apóstrofo na frente do que começa com `=`, `+`, `-` ou `@`.** Uma
 * planilha trata essas células como fórmula, e um nome digitado como
 * `=cmd|...` vira execução no computador de quem abrir o arquivo. É o ataque
 * de injeção em planilha, e a entrada aqui vem de formulário público.
 */
function celula(valor: string): string {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return `"${seguro.replace(/"/g, '""')}"`;
}

export async function porEtiqueta(leadId: string, etiquetaId: string): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  await por(banco(), operador, { leadId, etiquetaId });
  return true;
}

export async function tiraEtiqueta(leadId: string, etiquetaId: string): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  await tirar(banco(), operador, { leadId, etiquetaId });
  return true;
}

export async function criarLista(nome: string, cor: string): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  await criar(banco(), operador, { nome, cor });
  return true;
}

export async function anotarObservacao(leadId: string, observacao: string): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  await anotar(banco(), operador, { leadId, observacao });
  return true;
}

function paraTela(l: LeadNoPainel): LeadNaTela {
  return {
    id: l.id,
    nome: l.nome,
    negocio: l.negocio,
    telefone: l.telefone,
    telefoneLegivel: legivel(l.telefone),
    instagram: l.instagram,
    segmento: SEGMENTOS[l.segmento as keyof typeof SEGMENTOS] ?? l.segmento,
    origem: l.origem,
    suspeito: l.suspeito,
    observacao: l.observacao,
    enviadoVezes: l.enviadoVezes,
    quando: emDataEHora(l.criadoEm),
    estado: l.estado,
    etiquetas: l.etiquetas,
  };
}

/** `+5531999998888` → `(31) 99999-8888`. Quem vai ligar lê assim. */
function legivel(e164: string): string {
  const digitos = e164.replace(/\D/g, '').replace(/^55/, '');
  if (digitos.length === 11) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
  }
  if (digitos.length === 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return e164;
}

function emDataEHora(quando: Date): string {
  return quando.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
}
