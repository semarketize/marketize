/**
 * Hora, dia e telefone do jeito que o WhatsApp mostra.
 *
 * **Módulo sem `'use client'` e sem `server-only`**, pela mesma razão de
 * `idade.ts`: a lista é de servidor e a conversa é de cliente, e as duas
 * precisam dizer "Ontem" do mesmo jeito.
 *
 * O fuso é o de Brasília, fixo — não o do navegador. Um operador viajando
 * leria "14:02" num horário e o cliente teria escrito em outro, e a conversa
 * com a fila ao lado pararia de bater.
 */

const FUSO = 'America/Sao_Paulo';

const DIA = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const HORA = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  hour: '2-digit',
  minute: '2-digit',
});
const DIA_E_MES = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
});
const DATA_CURTA = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
});
const POR_EXTENSO = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: 'numeric',
  month: 'long',
});
const POR_EXTENSO_COM_ANO = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** O dia em Brasília, como `2026-11-03` — é o que decide "hoje" e "ontem". */
export function diaDe(quando: Date): string {
  return DIA.format(quando);
}

function ontemDe(agora: Date): string {
  return diaDe(new Date(agora.getTime() - 24 * 60 * 60 * 1000));
}

export function horaDe(iso: string): string {
  return HORA.format(new Date(iso));
}

/** Ao lado do nome, na lista: "14:02", "Ontem", "28/10" ou "28/10/25". */
export function quandoNaLista(iso: string, agora: Date = new Date()): string {
  const quando = new Date(iso);
  const dia = diaDe(quando);
  if (dia === diaDe(agora)) return HORA.format(quando);
  if (dia === ontemDe(agora)) return 'Ontem';
  if (dia.slice(0, 4) === diaDe(agora).slice(0, 4)) return DIA_E_MES.format(quando);
  return DATA_CURTA.format(quando);
}

/** A faixa que separa os dias no meio da conversa: "Hoje", "Ontem", "28 de outubro". */
export function rotuloDoDia(iso: string, agora: Date = new Date()): string {
  const quando = new Date(iso);
  const dia = diaDe(quando);
  if (dia === diaDe(agora)) return 'Hoje';
  if (dia === ontemDe(agora)) return 'Ontem';
  return dia.slice(0, 4) === diaDe(agora).slice(0, 4)
    ? POR_EXTENSO.format(quando)
    : POR_EXTENSO_COM_ANO.format(quando);
}

/** "Hoje, 14:02" ou "28/10, 14:02" — para prazos ("calado até…"). */
export function diaEHora(iso: string, agora: Date = new Date()): string {
  const quando = new Date(iso);
  const dia = diaDe(quando) === diaDe(agora) ? 'hoje' : DIA_E_MES.format(quando);
  return `${dia}, ${HORA.format(quando)}`;
}

/**
 * `+557140205353` → `+55 71 4020-5353`. Número de fora do Brasil fica como
 * veio: errar a máscara de um país que a gente não conhece é pior que não ter.
 */
export function telefoneLegivel(e164: string): string {
  const brasil = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(e164);
  if (brasil === null) return e164;
  const [, ddd, comeco, fim] = brasil;
  return `+55 ${ddd ?? ''} ${comeco ?? ''}-${fim ?? ''}`;
}

/** O que o agente gravou como `[sistema: …]` — o link que foi, o PIX que saiu. */
export function marcadorDoSistema(texto: string): string | undefined {
  const marcador = /^\[sistema: (.*)\]$/s.exec(texto.trim());
  return marcador?.[1];
}
