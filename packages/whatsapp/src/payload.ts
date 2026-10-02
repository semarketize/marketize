import { paraE164 } from './telefone';

/**
 * Uma mensagem que chegou, já reduzida ao que o produto usa.
 *
 * O payload da Meta é aninhado em `entry[].changes[].value`, carrega eventos
 * que não são mensagem — status de entrega, principalmente — e repete o número
 * em dois lugares. Nada disso interessa fora deste módulo.
 */
export type MensagemRecebida = {
  /** Único por mensagem. É a chave de idempotência: a Meta reentrega. */
  id: string;
  /** Em E.164, com `+`. */
  telefone: string;
  /** O nome do perfil no WhatsApp. Chega de graça, e é o que personaliza a primeira resposta. */
  nome: string | undefined;
  recebidaEm: Date;
} & (
  | { tipo: 'texto'; texto: string }
  | { tipo: 'audio'; midiaId: string }
  | { tipo: 'imagem'; midiaId: string; legenda: string | undefined }
  /** Qualquer outro tipo. O agente responde que ainda não lida com aquilo. */
  | { tipo: 'outro'; tipoOriginal: string }
);

type Json = Record<string, unknown>;

function objeto(valor: unknown): Json | undefined {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? (valor as Json)
    : undefined;
}

function lista(valor: unknown): unknown[] {
  return Array.isArray(valor) ? valor : [];
}

function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

/**
 * Extrai as mensagens de um payload de webhook.
 *
 * **Nunca estoura.** Webhook que derruba o endpoint por payload inesperado
 * faz a Meta reentregar, e reentrega de algo que sempre falha vira fila
 * infinita. O que não dá para entender é ignorado, e quem chama responde 200.
 */
export function mensagensDe(payload: unknown): MensagemRecebida[] {
  const raiz = objeto(payload);
  if (raiz === undefined) return [];

  const recebidas: MensagemRecebida[] = [];

  for (const entrada of lista(raiz['entry'])) {
    for (const mudanca of lista(objeto(entrada)?.['changes'])) {
      const valor = objeto(objeto(mudanca)?.['value']);
      if (valor === undefined) continue;

      // O nome do perfil vem em `contacts`, não na mensagem. Indexado por
      // `wa_id` porque uma entrega pode trazer mais de um contato.
      const nomes = new Map<string, string>();
      for (const contato of lista(valor['contacts'])) {
        const c = objeto(contato);
        const waId = texto(c?.['wa_id']);
        const nome = texto(objeto(c?.['profile'])?.['name']);
        if (waId !== undefined && nome !== undefined) nomes.set(waId, nome);
      }

      for (const bruta of lista(valor['messages'])) {
        const m = objeto(bruta);
        const id = texto(m?.['id']);
        const de = texto(m?.['from']);
        const tipo = texto(m?.['type']);
        if (m === undefined || id === undefined || de === undefined || tipo === undefined) continue;

        let telefone: string;
        try {
          telefone = paraE164(de);
        } catch {
          continue;
        }

        const comum = {
          id,
          telefone,
          nome: nomes.get(de),
          // `timestamp` vem em segundos, como string.
          recebidaEm: new Date(Number(texto(m['timestamp']) ?? '0') * 1000),
        };

        recebidas.push({ ...comum, ...conteudoDe(m, tipo) });
      }
    }
  }

  return recebidas;
}

function conteudoDe(
  m: Json,
  tipo: string,
):
  | { tipo: 'texto'; texto: string }
  | { tipo: 'audio'; midiaId: string }
  | { tipo: 'imagem'; midiaId: string; legenda: string | undefined }
  | { tipo: 'outro'; tipoOriginal: string } {
  if (tipo === 'text') {
    const corpo = texto(objeto(m['text'])?.['body']);
    if (corpo !== undefined) return { tipo: 'texto', texto: corpo };
  }

  if (tipo === 'audio') {
    const midiaId = texto(objeto(m['audio'])?.['id']);
    if (midiaId !== undefined) return { tipo: 'audio', midiaId };
  }

  if (tipo === 'image') {
    const imagem = objeto(m['image']);
    const midiaId = texto(imagem?.['id']);
    if (midiaId !== undefined) {
      return { tipo: 'imagem', midiaId, legenda: texto(imagem?.['caption']) };
    }
  }

  return { tipo: 'outro', tipoOriginal: tipo };
}
